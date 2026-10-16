import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { UsuarioActual } from '../../common/decorators';
import { EstadoEvaluacion } from '../../common/enums';
import { MailService } from '../../common/mail/mail.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Certificado } from '../evaluaciones/certificado.entity';
import { FiltroEvaluaciones } from '../evaluaciones/evaluacion.dto';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { EvaluacionesService } from '../evaluaciones/evaluaciones.service';
import { Finca } from '../fincas/finca.entity';
import { RecomendacionesService } from '../recomendaciones/recomendaciones.service';
import { PdfService } from './pdf.service';

const CON_RESULTADO = [EstadoEvaluacion.FINALIZADA, EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA];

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
  ) {}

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
    const celda = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return '﻿' + [encabezado, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
  }

  /** RF31 - Reporte PDF con resumen, diagnóstico, recomendaciones y plan de mejora. */
  async reportePdf(id: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.obtener(id, user);
    if (!ev.diagnostico) throw new BadRequestException('La evaluación aún no tiene resultados');
    const [recs, acciones] = await Promise.all([
      this.recomendaciones.listar(id),
      this.recomendaciones.listarAcciones(id),
    ]);
    return this.pdf.reporteEvaluacion(ev, recs, acciones);
  }

  /** RF38 - Certificación cuando la finca cumple a satisfacción; se envía por correo. */
  async certificar(id: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.obtener(id, user);
    if (![EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA].includes(ev.estado)) {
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
    const pdf = await this.pdf.certificado(ev, certificado.codigo);
    if (ev.finca.email) {
      await this.mail.enviar(
        ev.finca.email,
        `Certificado de bienestar animal - ${ev.finca.nombre}`,
        `<p>Cordial saludo, ${ev.finca.propietario}.</p><p>Adjuntamos el certificado de bienestar animal de la finca <b>${ev.finca.nombre}</b> (código ${certificado.codigo}).</p>`,
        [{ filename: `certificado-${certificado.codigo}.pdf`, content: pdf }],
      );
    }
    return { pdf, codigo: certificado.codigo, enviadoA: ev.finca.email };
  }
}
