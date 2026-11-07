import { Injectable } from '@nestjs/common';
import { TipoRespuesta } from '../../common/enums';
import { Checklist } from '../checklists/checklist.entity';
import { Pregunta } from '../checklists/pregunta.entity';
import { Diagnostico, HallazgoDiagnostico, ResultadoDimension } from './evaluacion.entity';

/** Valor que indica "No aplica": la pregunta se excluye del cálculo. */
export const NO_APLICA = 'NA';

const OPCIONES_SI_NO = [
  { valor: 'SI', etiqueta: 'Sí', puntaje: 1 },
  { valor: 'NO', etiqueta: 'No', puntaje: 0 },
];

/** Umbrales de clasificación (RF21). Ordenados de mayor a menor. */
export const NIVELES = [
  { minimo: 90, nombre: 'Excelente' },
  { minimo: 75, nombre: 'Bueno' },
  { minimo: 60, nombre: 'Aceptable' },
  { minimo: 40, nombre: 'Deficiente' },
  { minimo: 0, nombre: 'Crítico' },
];

const UMBRAL_INCUMPLIMIENTO = 0.5;
const UMBRAL_FORTALEZA = 0.85;

export interface ResultadoCalculo {
  puntajeTotal: number;
  nivel: string;
  diagnostico: Diagnostico;
}

/**
 * RF20-RF23 - Motor de cálculo de puntajes, clasificación y diagnóstico.
 * Es independiente de la base de datos para poder probarse de forma aislada.
 */
@Injectable()
export class MotorPuntajeService {
  /** Puntaje normalizado 0-1 de una respuesta; null si no se responde, no aplica o no puntúa. */
  puntuar(pregunta: Pregunta, valor: unknown): number | null {
    if (valor === null || valor === undefined || valor === '' || valor === NO_APLICA) return null;
    const cfg = pregunta.config ?? {};
    switch (pregunta.tipo) {
      case TipoRespuesta.SI_NO:
      case TipoRespuesta.UNICA: {
        const opciones = pregunta.opciones?.length ? pregunta.opciones : OPCIONES_SI_NO;
        return opciones.find((o) => o.valor === valor)?.puntaje ?? null;
      }
      case TipoRespuesta.MULTIPLE: {
        if (!Array.isArray(valor) || !valor.length) return null;
        const suma = (pregunta.opciones ?? [])
          .filter((o) => valor.includes(o.valor))
          .reduce((acc, o) => acc + o.puntaje, 0);
        return Math.min(1, suma);
      }
      case TipoRespuesta.ESCALA: {
        const min = cfg.min ?? 1;
        const max = cfg.max ?? 5;
        const v = Number(valor);
        if (Number.isNaN(v) || max === min) return null;
        return Math.max(0, Math.min(1, (v - min) / (max - min)));
      }
      case TipoRespuesta.NUMERICA: {
        const v = Number(valor);
        if (Number.isNaN(v)) return null;
        const okMin = cfg.optimoMin ?? -Infinity;
        const okMax = cfg.optimoMax ?? Infinity;
        if (v >= okMin && v <= okMax) return 1;
        // Valor normativo (p. ej., jaulas a mínimo 60 cm, numeral 8 f): fuera del rango no cumple.
        if (cfg.estricto) return 0;
        // Fuera del rango óptimo: penalización proporcional a la desviación.
        const referencia = Math.abs(v < okMin ? okMin : okMax) || 1;
        const desviacion = v < okMin ? okMin - v : v - okMax;
        return Math.max(0, 1 - desviacion / referencia);
      }
      case TipoRespuesta.EVIDENCIA:
        return Number(valor) > 0 ? 1 : 0;
      default:
        return null; // TEXTO: no puntúa
    }
  }

  clasificar(puntaje: number, hayAlertasCriticas: boolean): string {
    const nivel = NIVELES.find((n) => puntaje >= n.minimo)!.nombre;
    // Una alerta crítica impide clasificar por encima de "Aceptable".
    if (hayAlertasCriticas && puntaje >= 75) return 'Aceptable';
    return nivel;
  }

  /** Calcula puntajes por criterio, dimensión y total, y genera el diagnóstico. */
  calcular(checklist: Checklist, puntajes: Map<number, number | null>): ResultadoCalculo {
    const dimensiones: ResultadoDimension[] = [];
    const puntajesDimension: { valor: number | null; peso: number }[] = [];
    const incumplimientos: HallazgoDiagnostico[] = [];
    const referenciasTecnicas: HallazgoDiagnostico[] = [];
    const fortalezas: string[] = [];
    const oportunidades: string[] = [];

    for (const dim of checklist.dimensiones) {
      const criterios = dim.criterios.map((crit) => {
        const items = crit.preguntas.map((p) => ({ valor: puntajes.get(p.id) ?? null, peso: p.peso }));
        for (const p of crit.preguntas) {
          const pts = puntajes.get(p.id);
          if (pts === null || pts === undefined || pts >= UMBRAL_INCUMPLIMIENTO) continue;
          const hallazgo: HallazgoDiagnostico = {
            preguntaId: p.id,
            codigo: p.codigo,
            enunciado: p.enunciado,
            dimension: dim.nombre,
            puntaje: round(pts * 100),
            // HU-03 - Un valor sin respaldo normativo nunca genera alerta crítica.
            critica: p.critica && !p.referenciaTecnica,
            recomendacionBase: p.recomendacion,
            numeral: p.numeralNorma ?? null,
          };
          // HU-03 - Los valores de referencia técnica se informan aparte y no cuentan como incumplimiento.
          (p.referenciaTecnica ? referenciasTecnicas : incumplimientos).push(hallazgo);
        }
        return { criterioId: crit.id, nombre: crit.nombre, puntaje: promedioPonderado(items), peso: crit.peso };
      });

      const puntajeDim = promedioPonderado(criterios.map((c) => ({ valor: c.puntaje, peso: c.peso })));
      puntajesDimension.push({ valor: puntajeDim, peso: dim.peso });
      dimensiones.push({
        dimensionId: dim.id,
        nombre: dim.nombre,
        puntaje: round((puntajeDim ?? 0) * 100),
        criterios: criterios.map((c) => ({ criterioId: c.criterioId, nombre: c.nombre, puntaje: round((c.puntaje ?? 0) * 100) })),
      });

      for (const c of criterios) {
        if (c.puntaje === null) continue;
        if (c.puntaje >= UMBRAL_FORTALEZA) fortalezas.push(`${dim.nombre}: ${c.nombre}`);
        else if (c.puntaje >= UMBRAL_INCUMPLIMIENTO) oportunidades.push(`${dim.nombre}: ${c.nombre} (${round(c.puntaje * 100)}%)`);
      }
    }

    const total = round((promedioPonderado(puntajesDimension) ?? 0) * 100);
    const alertasCriticas = incumplimientos.filter((h) => h.critica);
    // RF23 - Los hallazgos se ordenan por riesgo: críticos primero, luego menor puntaje.
    incumplimientos.sort((a, b) => Number(b.critica) - Number(a.critica) || a.puntaje - b.puntaje);
    const nivel = this.clasificar(total, alertasCriticas.length > 0);

    return {
      puntajeTotal: total,
      nivel,
      diagnostico: {
        dimensiones,
        fortalezas,
        incumplimientos,
        alertasCriticas,
        oportunidadesMejora: oportunidades,
        referenciasTecnicas,
        resumen:
          `Puntaje global ${total}/100 (${nivel}). ` +
          `${fortalezas.length} fortalezas, ${incumplimientos.length} incumplimientos` +
          (alertasCriticas.length ? ` y ${alertasCriticas.length} alertas críticas.` : ' y ninguna alerta crítica.'),
      },
    };
  }
}

function promedioPonderado(items: { valor: number | null; peso: number }[]): number | null {
  const validos = items.filter((i) => i.valor !== null && i.peso > 0) as { valor: number; peso: number }[];
  const pesoTotal = validos.reduce((a, i) => a + i.peso, 0);
  if (!pesoTotal) return null;
  return validos.reduce((a, i) => a + i.valor * i.peso, 0) / pesoTotal;
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}
