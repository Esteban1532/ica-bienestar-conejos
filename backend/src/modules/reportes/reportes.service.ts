import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { In, Repository } from 'typeorm';
import { UsuarioActual } from '../../common/decorators';
import { EstadoEvaluacion } from '../../common/enums';
import { escaparHtml } from '../../common/html';
import { MailService } from '../../common/mail/mail.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Certificado } from '../evaluaciones/certificado.entity';
import { Evidencia } from '../evaluaciones/evidencia.entity';
import { FiltroEvaluaciones } from '../evaluaciones/evaluacion.dto';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { EvaluacionesService } from '../evaluaciones/evaluaciones.service';
import { Respuesta } from '../evaluaciones/respuesta.entity';
import { Recomendacion } from '../recomendaciones/recomendacion.entity';
import { Finca } from '../fincas/finca.entity';
import { RecomendacionesService } from '../recomendaciones/recomendaciones.service';
import { aCsv } from './csv';
import { fuerzaCorrelacion, histograma, metricasFotos, metricasIa, pearson, porcentaje, redondear, resumen } from './estadistica';
import { PdfService } from './pdf.service';

const CON_RESULTADO = [EstadoEvaluacion.FINALIZADA, EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA, EstadoEvaluacion.CERTIFICADA];

/** Puntaje normalizado desde el cual un indicador se considera cumplido (igual al umbral de incumplimiento del motor). */
const UMBRAL_CUMPLE = 0.5;

/**
 * Relación entre las dimensiones del checklist y las cinco libertades del Manual MN-IDP-05 (numeral 6).
 * Se usa para resumir el cumplimiento por libertad.
 */
export const LIBERTADES: { numero: number; nombre: string; dimensiones: string[] }[] = [
  { numero: 1, nombre: 'Libre de hambre, sed y desnutrición', dimensiones: ['Alimentación y agua'] },
  { numero: 2, nombre: 'Libre de temor y angustia', dimensiones: ['Comportamiento', 'Manejo, transporte y sacrificio'] },
  { numero: 3, nombre: 'Libre de molestias físicas y térmicas', dimensiones: ['Instalaciones y ambiente'] },
  { numero: 4, nombre: 'Libre de dolor, lesión y enfermedad', dimensiones: ['Sanidad', 'Manejo, transporte y sacrificio'] },
  { numero: 5, nombre: 'Libre para manifestar su comportamiento natural', dimensiones: ['Comportamiento'] },
];

@Injectable()
export class ReportesService {
  constructor(
    private readonly evaluaciones: EvaluacionesService,
    private readonly recomendaciones: RecomendacionesService,
    private readonly pdf: PdfService,
    private readonly mail: MailService,
    private readonly auditoria: AuditoriaService,
    @InjectRepository(Certificado) private readonly certificados: Repository<Certificado>,
    @InjectRepository(Finca) private readonly fincas: Repository<Finca>,
    @InjectRepository(Respuesta) private readonly respuestas: Repository<Respuesta>,
    @InjectRepository(Recomendacion) private readonly recsRepo: Repository<Recomendacion>,
    @InjectRepository(Evidencia) private readonly evidenciasRepo: Repository<Evidencia>,
  ) {}

  /**
   * HU-25 - Resultados estadísticos de las evaluaciones con resultado:
   * estadística descriptiva del puntaje total y por dimensión, distribución por nivel, histograma,
   * cumplimiento por indicador y por libertad, comparación por tipo de productor y sistema productivo,
   * y correlación entre el tamaño del inventario y el puntaje.
   */
  async estadisticas(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const todas = await this.evaluaciones.listar(filtro, user);
    const lista = todas.filter((e) => CON_RESULTADO.includes(e.estado) && e.puntajeTotal !== null);
    const totales = lista.map((e) => e.puntajeTotal!);
    // La consulta del listado no trae las relaciones de la finca (tipo de productor, sistema e inventario).
    const fincasCompletas = new Map<number, Finca>();
    if (lista.length) {
      const fincas = await this.fincas.find({ where: { id: In([...new Set(lista.map((e) => e.finca.id))]) } });
      fincas.forEach((f: Finca) => fincasCompletas.set(f.id, f));
    }
    const fincaDe = (e: Evaluacion) => fincasCompletas.get(e.finca.id) ?? e.finca;

    // Puntaje por dimensión
    const porDimension = new Map<string, number[]>();
    lista.forEach((e) =>
      e.diagnostico?.dimensiones.forEach((d) => porDimension.set(d.nombre, [...(porDimension.get(d.nombre) ?? []), d.puntaje])),
    );
    const dimensiones = [...porDimension.entries()].map(([nombre, v]) => ({ nombre, ...resumen(v) }));

    // Distribución por nivel
    const ordenNiveles = ['Excelente', 'Bueno', 'Aceptable', 'Deficiente', 'Crítico'];
    const niveles = ordenNiveles.map((nivel) => {
      const cantidad = lista.filter((e) => e.nivel === nivel).length;
      return { nivel, cantidad, porcentaje: porcentaje(cantidad, lista.length) };
    });

    // Cumplimiento por indicador (a partir de las respuestas puntuadas)
    const respuestas = lista.length
      ? await this.respuestas.find({ where: { evaluacion: { id: In(lista.map((e) => e.id)) } } })
      : [];
    const indicadores = new Map<
      string,
      { codigo: string; enunciado: string; numeral: string | null; critica: boolean; referenciaTecnica: boolean; evaluadas: number; cumplen: number; preguntaId: number }
    >();
    for (const r of respuestas) {
      if (r.puntaje === null || r.puntaje === undefined) continue;
      const p = r.pregunta;
      const clave = p.codigo ?? String(p.id);
      const it = indicadores.get(clave) ?? {
        codigo: clave,
        enunciado: p.enunciado,
        numeral: p.numeralNorma ?? null,
        critica: p.critica,
        referenciaTecnica: p.referenciaTecnica,
        evaluadas: 0,
        cumplen: 0,
        preguntaId: p.id,
      };
      // Si el mismo código existe en varias versiones del checklist, se muestra el texto de la más reciente.
      if (p.id > it.preguntaId) {
        Object.assign(it, { enunciado: p.enunciado, numeral: p.numeralNorma ?? null, critica: p.critica, referenciaTecnica: p.referenciaTecnica, preguntaId: p.id });
      }
      it.evaluadas++;
      if (r.puntaje >= UMBRAL_CUMPLE) it.cumplen++;
      indicadores.set(clave, it);
    }
    const cumplimiento = [...indicadores.values()]
      .map(({ preguntaId: _id, ...i }) => ({ ...i, porcentaje: porcentaje(i.cumplen, i.evaluadas) }))
      .sort((a, b) => a.porcentaje - b.porcentaje || a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
    const normativos = cumplimiento.filter((i) => !i.referenciaTecnica);

    // Cumplimiento por libertad (promedio de los puntajes de las dimensiones relacionadas)
    const libertades = LIBERTADES.map((l) => {
      const valores = l.dimensiones.flatMap((d) => porDimension.get(d) ?? []);
      return { numero: l.numero, nombre: l.nombre, dimensiones: l.dimensiones, ...resumen(valores) };
    });

    // Comparación por grupos
    const agrupar = (clave: (e: (typeof lista)[number]) => string | undefined) => {
      const grupos = new Map<string, number[]>();
      lista.forEach((e) => {
        const k = clave(e) ?? 'Sin dato';
        grupos.set(k, [...(grupos.get(k) ?? []), e.puntajeTotal!]);
      });
      return [...grupos.entries()].map(([nombre, v]) => ({ nombre, ...resumen(v) })).sort((a, b) => (b.media ?? 0) - (a.media ?? 0));
    };

    // Correlación: tamaño del inventario vs. puntaje
    const tamano = lista.map((e) => (fincaDe(e).inventario ?? []).reduce((a, i) => a + i.cantidad, 0));
    const r = pearson(tamano, totales);

    // Alertas críticas
    const alertas = new Map<string, { codigo: string; enunciado: string; numeral: string | null; veces: number }>();
    lista.forEach((e) =>
      e.diagnostico?.alertasCriticas.forEach((a) => {
        const k = a.codigo ?? a.enunciado;
        const it = alertas.get(k) ?? { codigo: k, enunciado: a.enunciado, numeral: a.numeral ?? null, veces: 0 };
        it.veces++;
        alertas.set(k, it);
      }),
    );
    const conAlertas = lista.filter((e) => e.diagnostico?.alertasCriticas.length).length;

    // Paso 3 - Utilidad de la IA: qué hizo el evaluador con las recomendaciones de IA frente a las de reglas.
    const recs = lista.length
      ? await this.recsRepo.find({ where: { evaluacion: { id: In(lista.map((e) => e.id)) } } })
      : [];
    // Paso 4 - Fotos de evidencia analizadas con IA y la decisión del evaluador.
    const fotos = lista.length
      ? (await this.evidenciasRepo.find({ where: { evaluacion: { id: In(lista.map((e) => e.id)) } } })).filter((x) => x.analisisIa)
      : [];

    return {
      generado: new Date().toISOString(),
      muestra: {
        evaluaciones: lista.length,
        fincas: new Set(lista.map((e) => e.finca.id)).size,
        desde: lista.length ? new Date(Math.min(...lista.map((e) => +new Date(e.fechaVisita)))).toISOString().slice(0, 10) : null,
        hasta: lista.length ? new Date(Math.max(...lista.map((e) => +new Date(e.fechaVisita)))).toISOString().slice(0, 10) : null,
      },
      puntajeTotal: resumen(totales),
      histograma: histograma(totales),
      niveles,
      dimensiones,
      libertades,
      indicadores: {
        evaluados: normativos.length,
        cumplimientoPromedio: normativos.length ? redondear(normativos.reduce((a, i) => a + i.porcentaje, 0) / normativos.length) : 0,
        menorCumplimiento: normativos.slice(0, 10),
        mayorCumplimiento: [...normativos].reverse().slice(0, 5),
        referenciasTecnicas: cumplimiento.filter((i) => i.referenciaTecnica),
        todos: cumplimiento,
      },
      alertasCriticas: {
        evaluacionesConAlertas: conAlertas,
        porcentaje: porcentaje(conAlertas, lista.length),
        frecuentes: [...alertas.values()].sort((a, b) => b.veces - a.veces),
      },
      porTipoProductor: agrupar((e) => fincaDe(e).tipoProductor?.nombre),
      porSistemaProductivo: agrupar((e) => fincaDe(e).sistemaProductivo?.nombre),
      porMunicipio: agrupar((e) => e.finca.municipio?.nombre),
      correlacionInventario: { r, interpretacion: fuerzaCorrelacion(r), pares: tamano.length },
      ia: metricasIa(recs.map((x: Recomendacion) => ({ origen: x.origen, estado: x.estadoRevision, numeral: x.numeral, modelo: x.modelo }))),
      fotos: metricasFotos(
        fotos.map((x) => ({ estado: x.analisisEstado, conSugerencia: !!x.analisisIa?.sugerencia, modelo: x.analisisModelo })),
      ),
    };
  }

  /** RF30 - Indicadores agregados por finca, especie, zona y periodo. */
  async tablero(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const todas = await this.evaluaciones.listar(filtro, user);
    const conResultado = todas.filter((e) => CON_RESULTADO.includes(e.estado) && e.puntajeTotal !== null);
    const promedio = (lista: Evaluacion[]) =>
      lista.length ? Math.round((lista.reduce((a, e) => a + (e.puntajeTotal ?? 0), 0) / lista.length) * 10) / 10 : 0;
    const agrupar = (clave: (e: Evaluacion) => string) => {
      const grupos = new Map<string, Evaluacion[]>();
      conResultado.forEach((e) => grupos.set(clave(e), [...(grupos.get(clave(e)) ?? []), e]));
      return [...grupos.entries()].map(([nombre, lista]) => ({ nombre, cantidad: lista.length, promedio: promedio(lista) }));
    };

    const porDimension = new Map<string, number[]>();
    const hallazgos = new Map<string, { enunciado: string; veces: number; critica: boolean }>();
    for (const e of conResultado) {
      e.diagnostico?.dimensiones.forEach((d) => porDimension.set(d.nombre, [...(porDimension.get(d.nombre) ?? []), d.puntaje]));
      e.diagnostico?.incumplimientos.forEach((h) => {
        const actual = hallazgos.get(h.codigo ?? h.enunciado) ?? { enunciado: h.enunciado, veces: 0, critica: h.critica };
        actual.veces++;
        hallazgos.set(h.codigo ?? h.enunciado, actual);
      });
    }

    return {
      totales: {
        fincas: await this.fincas.count(),
        evaluaciones: todas.length,
        conResultado: conResultado.length,
        enProceso: todas.filter((e) => [EstadoEvaluacion.BORRADOR, EstadoEvaluacion.EN_PROCESO].includes(e.estado)).length,
        pendientesValidacion: todas.filter((e) => e.estado === EstadoEvaluacion.FINALIZADA).length,
        promedioGeneral: promedio(conResultado),
        conAlertasCriticas: conResultado.filter((e) => e.diagnostico?.alertasCriticas.length).length,
      },
      porNivel: agrupar((e) => e.nivel ?? 'Sin nivel'),
      porEspecie: agrupar((e) => e.especie.nombre),
      porMunicipio: agrupar((e) => e.finca.municipio?.nombre ?? 'Sin municipio'),
      porFinca: agrupar((e) => e.finca.nombre),
      porPeriodo: agrupar((e) => new Date(e.fechaVisita).toISOString().slice(0, 7)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
      porDimension: [...porDimension.entries()].map(([nombre, v]) => ({
        nombre,
        promedio: Math.round((v.reduce((a, x) => a + x, 0) / v.length) * 10) / 10,
      })),
      hallazgosFrecuentes: [...hallazgos.entries()]
        .map(([codigo, h]) => ({ codigo, ...h }))
        .sort((a, b) => b.veces - a.veces)
        .slice(0, 10),
      // Uso de la IA (Gemini) en las evaluaciones filtradas: recomendaciones y fotos, con la decisión del evaluador.
      ia: await this.usoIa(conResultado.map((e) => e.id)),
    };
  }

  /** Resumen del uso de la IA en un conjunto de evaluaciones (tablero y estadísticas). */
  private async usoIa(ids: number[]) {
    const recs = ids.length ? await this.recsRepo.find({ where: { evaluacion: { id: In(ids) } } }) : [];
    const fotos = ids.length
      ? (await this.evidenciasRepo.find({ where: { evaluacion: { id: In(ids) } } })).filter((x) => x.analisisIa)
      : [];
    return {
      recomendaciones: metricasIa(recs.map((x) => ({ origen: x.origen, estado: x.estadoRevision, numeral: x.numeral, modelo: x.modelo }))),
      fotos: metricasFotos(fotos.map((x) => ({ estado: x.analisisEstado, conSugerencia: !!x.analisisIa?.sugerencia, modelo: x.analisisModelo }))),
    };
  }

  /** RF32 - Exportación a CSV (compatible con Excel: UTF-8 con BOM y separador ';'). */
  async exportarCsv(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const lista = await this.evaluaciones.listar(filtro, user);
    const dimensiones = [...new Set(lista.flatMap((e) => e.diagnostico?.dimensiones.map((d) => d.nombre) ?? []))];
    const encabezado = [
      'ID', 'Finca', 'Registro ICA', 'Propietario', 'Municipio', 'Vereda', 'Especie', 'Fecha visita',
      'Evaluador', 'Estado', 'Puntaje total', 'Nivel', 'Alertas críticas', 'Incumplimientos', ...dimensiones,
    ];
    const filas = lista.map((e) => [
      e.id, e.finca.nombre, e.finca.registroIca, e.finca.propietario, e.finca.municipio?.nombre, e.finca.vereda,
      e.especie.nombre, new Date(e.fechaVisita).toISOString().slice(0, 10), e.evaluador.nombre, e.estado,
      e.puntajeTotal, e.nivel, e.diagnostico?.alertasCriticas.length, e.diagnostico?.incumplimientos.length,
      ...dimensiones.map((d) => e.diagnostico?.dimensiones.find((x) => x.nombre === d)?.puntaje),
    ]);
    return aCsv(encabezado, filas);
  }

  /** Exporta todas las recomendaciones de las evaluaciones filtradas, con su origen (IA o reglas) y su revisión. */
  async exportarRecomendacionesCsv(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const lista = await this.evaluaciones.listar(filtro, user);
    const porId = new Map<number, Evaluacion>(lista.map((e) => [e.id, e]));
    const recs = lista.length
      ? await this.recsRepo.find({ where: { evaluacion: { id: In([...porId.keys()]) } }, relations: { evaluacion: true }, order: { id: 'ASC' } })
      : [];
    const encabezado = [
      'Evaluación', 'Finca', 'Fecha visita', 'Origen', 'Modelo de IA', 'Numeral de la norma', 'Prioridad', 'Dimensión',
      'Título', 'Recomendación', 'Revisión del evaluador', 'Texto original (si se editó)',
    ];
    const filas = recs.map((r) => {
      const e = porId.get(r.evaluacion.id)!;
      return [
        e.id, e.finca.nombre, new Date(e.fechaVisita).toISOString().slice(0, 10), r.origen, r.modelo, r.numeral, r.prioridad,
        r.dimension, r.titulo, r.texto, r.estadoRevision, r.textoOriginal,
      ];
    });
    return aCsv(encabezado, filas);
  }

  /** RF30 / RF31 - Informe PDF del tablero con los mismos filtros. */
  async informeTableroPdf(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const t = await this.tablero(filtro, user);
    const filtros = [
      filtro.desde && `desde ${filtro.desde}`,
      filtro.hasta && `hasta ${filtro.hasta}`,
      filtro.especieId && `especie #${filtro.especieId}`,
      filtro.municipioId && `municipio #${filtro.municipioId}`,
    ].filter(Boolean).join(', ');
    return this.pdf.informeTablero(t, filtros);
  }

  /** RF31 - Reporte PDF con resumen, diagnóstico, recomendaciones y plan de mejora. */
  async reportePdf(id: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.obtener(id, user);
    if (!ev.diagnostico) throw new BadRequestException('La evaluación aún no tiene resultados');
    const [recs, acciones, fotos] = await Promise.all([
      this.recomendaciones.listar(id, user),
      this.recomendaciones.listarAcciones(id, user),
      this.evidenciasRepo.find({ where: { evaluacion: { id } } }),
    ]);
    return this.pdf.reporteEvaluacion(ev, recs, acciones, fotos);
  }

  /** RF38 - Certificación cuando la finca cumple a satisfacción; se envía por correo. */
  async certificar(id: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.obtener(id, user);
    if (![EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA, EstadoEvaluacion.CERTIFICADA].includes(ev.estado)) {
      throw new BadRequestException('Solo se certifican evaluaciones validadas');
    }
    const umbral = ev.checklist.umbralCertificacion;
    if ((ev.puntajeTotal ?? 0) < umbral) {
      throw new BadRequestException(`La finca no cumple: requiere puntaje ≥ ${umbral} y obtuvo ${ev.puntajeTotal}.`);
    }
    if (ev.diagnostico?.alertasCriticas.length) {
      throw new BadRequestException(
        `La finca no cumple: tiene ${ev.diagnostico.alertasCriticas.length} alerta(s) crítica(s) sin resolver.`,
      );
    }
    let certificado = await this.certificados.findOne({ where: { evaluacion: { id } } });
    const nuevo = !certificado;
    if (!certificado) {
      certificado = await this.certificados.save(
        this.certificados.create({
          evaluacion: { id },
          codigo: `ICA-BA-${new Date().getFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`,
          puntaje: ev.puntajeTotal!,
          enviadoA: ev.finca.email ?? null,
        }),
      );
      await this.auditoria.registrar(user.id, 'CERTIFICAR', 'Evaluacion', id, { codigo: certificado.codigo });
    }
    // La evaluación queda en estado Certificada (antes seguía en Validada y terminaba como Cerrada).
    if (ev.estado !== EstadoEvaluacion.CERTIFICADA) {
      await this.evaluaciones.marcarCertificada(id, certificado.codigo, user);
    }
    const pdf = await this.pdf.certificado(ev, certificado.codigo);
    // El correo se envía solo al emitirlo; volver a descargarlo no lo reenvía.
    if (nuevo && ev.finca.email) {
      await this.mail.enviar(
        ev.finca.email,
        `Certificado de bienestar animal - ${ev.finca.nombre}`,
        `<p>Cordial saludo, ${escaparHtml(ev.finca.propietario)}.</p><p>Adjuntamos el certificado de bienestar animal de la finca <b>${escaparHtml(ev.finca.nombre)}</b> (código ${escaparHtml(certificado.codigo)}).</p>`,
        [{ filename: `certificado-${certificado.codigo}.pdf`, content: pdf }],
      );
    }
    return { pdf, codigo: certificado.codigo, enviadoA: nuevo ? ev.finca.email : null };
  }
}
