import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { Evidencia } from '../evaluaciones/evidencia.entity';
import { AccionMejora } from '../recomendaciones/accion-mejora.entity';
import { Recomendacion } from '../recomendaciones/recomendacion.entity';
import type { ReportesService } from './reportes.service';

type Tablero = Awaited<ReturnType<ReportesService['tablero']>>;

const VERDE = '#1b5e20';
const GRIS = '#555555';

const ESTADO_REVISION: Record<string, string> = {
  PENDIENTE: 'pendiente',
  ACEPTADA: 'aceptada por el evaluador',
  EDITADA: 'editada por el evaluador',
  DESCARTADA: 'descartada',
  NO_RESPALDADA: 'descartada por el sistema (sin respaldo en la norma)',
};
const ESTADO_FOTO: Record<string, string> = { PENDIENTE: 'pendiente', APLICADA: 'aplicada', DESCARTADA: 'descartada' };

/** RF31 / RF38 - Generación de documentos PDF. */
@Injectable()
export class PdfService {
  reporteEvaluacion(ev: Evaluacion, recomendaciones: Recomendacion[], acciones: AccionMejora[], fotos: Evidencia[] = []): Promise<Buffer> {
    return this.construir((doc) => {
      this.encabezado(doc, 'Reporte de evaluación de bienestar animal');
      const d = ev.diagnostico!;
      doc.fontSize(10).fillColor('black');
      this.campo(doc, 'Finca', `${ev.finca.nombre} (${ev.finca.registroIca ?? 'sin registro ICA'})`);
      this.campo(doc, 'Propietario', ev.finca.propietario);
      this.campo(doc, 'Ubicación', [ev.finca.vereda, ev.finca.municipio?.nombre, ev.finca.departamento?.nombre].filter(Boolean).join(', '));
      this.campo(doc, 'Especie', ev.especie.nombre);
      this.campo(doc, 'Fecha de visita', new Date(ev.fechaVisita).toLocaleDateString('es-CO'));
      this.campo(doc, 'Evaluador', ev.evaluador.nombre);
      this.campo(doc, 'Estado', ev.estado);
      doc.moveDown();

      doc.fontSize(16).fillColor(VERDE).text(`Puntaje global: ${ev.puntajeTotal}/100 — ${ev.nivel}`);
      doc.fontSize(9).fillColor(GRIS).text(d.resumen).moveDown();

      this.titulo(doc, 'Resultado por dimensión');
      for (const dim of d.dimensiones) {
        const y = doc.y;
        doc.fontSize(9).fillColor('black').text(dim.nombre, 50, y, { width: 220 });
        doc.rect(280, y + 1, 200, 8).fill('#e0e0e0');
        doc.rect(280, y + 1, 2 * dim.puntaje, 8).fill(dim.puntaje >= 75 ? '#2e7d32' : dim.puntaje >= 50 ? '#f9a825' : '#c62828');
        doc.fillColor('black').text(`${dim.puntaje}%`, 490, y);
        doc.moveDown(0.4);
      }
      doc.x = 50;
      doc.moveDown();

      const numeral = (h: { numeral?: string | null }) => (h.numeral ? ` [num. ${h.numeral}]` : '');
      this.lista(doc, 'Alertas críticas', d.alertasCriticas.map((h) => `${h.codigo} ${h.enunciado}${numeral(h)}`), '#c62828');
      this.lista(
        doc,
        'Incumplimientos',
        d.incumplimientos.filter((h) => !h.critica).map((h) => `${h.codigo} ${h.enunciado} (${h.puntaje}%)${numeral(h)}`),
      );
      if (d.referenciasTecnicas?.length) {
        this.lista(
          doc,
          'Referencias técnicas fuera de rango (no afectan el puntaje; la norma no fija el valor)',
          d.referenciasTecnicas.map((h) => `${h.codigo} ${h.enunciado}`),
        );
      }
      this.lista(doc, 'Fortalezas', d.fortalezas);
      this.lista(doc, 'Oportunidades de mejora', d.oportunidadesMejora);

      this.titulo(doc, 'Recomendaciones');
      const deIa = recomendaciones.filter((r) => r.origen === 'IA');
      doc
        .fontSize(8)
        .fillColor(GRIS)
        .text(
          `${recomendaciones.length} recomendaciones, ${deIa.length} generadas con IA (Gemini) y ancladas a la Resolución 205 de 2022. ` +
            'Son apoyo a la decisión: el evaluador las acepta, edita o descarta.',
        );
      for (const r of recomendaciones) {
        doc.moveDown(0.3).fontSize(10).fillColor('black').text(`[${r.prioridad}] ${r.titulo}`, { continued: false });
        doc.fontSize(9).fillColor(GRIS).text(r.texto);
        const origen = r.origen === 'IA' ? `IA (${r.modelo ?? 'Gemini'})` : r.origen === 'REGLAS' ? 'Reglas del sistema' : 'Manual';
        const detalle = [`Origen: ${origen}`, r.numeral ? `Norma: num. ${r.numeral}` : null, `Revisión: ${ESTADO_REVISION[r.estadoRevision] ?? r.estadoRevision}`];
        doc.fontSize(8).fillColor(r.origen === 'IA' ? VERDE : GRIS).text(detalle.filter(Boolean).join(' · '));
      }
      doc.moveDown();

      const analizadas = fotos.filter((f) => f.analisisIa);
      if (analizadas.length) {
        this.titulo(doc, 'Fotos de evidencia analizadas con IA');
        for (const f of analizadas) {
          const a = f.analisisIa!;
          const indicador = f.pregunta ? `${f.pregunta.codigo ?? ''} ${f.pregunta.enunciado}`.trim() : 'Foto general de la visita';
          doc.moveDown(0.3).fontSize(9).fillColor('black').text(`${f.nombreOriginal} — ${indicador}`);
          doc.fontSize(8).fillColor(GRIS).text(a.descripcion);
          if (a.sugerencia) doc.text(`Respuesta sugerida: ${a.sugerencia.etiqueta} (confianza ${a.confianza.toLowerCase()})${a.numeral ? ` · num. ${a.numeral}` : ''}`);
          if (a.hallazgos.length) doc.text(`Indicadores observados: ${a.hallazgos.map((h) => `${h.codigo} ${h.observacion}`).join('; ')}`);
          if (a.fotoDeCampo === false) doc.text('No es una foto tomada en la granja: no se usó como evidencia.');
          doc.text(`Decisión del evaluador: ${ESTADO_FOTO[f.analisisEstado ?? ''] ?? 'pendiente'} · Modelo: ${f.analisisModelo ?? 'sin dato'}`);
        }
        doc.moveDown();
      }

      if (acciones.length) {
        this.titulo(doc, 'Plan de mejora');
        for (const a of acciones) {
          doc.fontSize(9).fillColor('black').text(
            `• ${a.descripcion}\n   Responsable: ${a.responsable} · Prioridad: ${a.prioridad} · Plazo: ${new Date(a.plazo).toLocaleDateString('es-CO')} · ${a.estado}`,
          );
        }
      }
      if (ev.observacionGeneral) {
        doc.moveDown();
        this.titulo(doc, 'Observación general');
        doc.fontSize(9).fillColor('black').text(ev.observacionGeneral);
      }
    });
  }

  certificado(ev: Evaluacion, codigo: string): Promise<Buffer> {
    return this.construir((doc) => {
      doc.rect(30, 30, doc.page.width - 60, doc.page.height - 60).lineWidth(3).stroke(VERDE);
      doc.moveDown(4);
      doc.fontSize(14).fillColor(GRIS).text('INSTITUTO COLOMBIANO AGROPECUARIO — PROYECTO ACADÉMICO', { align: 'center' });
      doc.moveDown(2);
      doc.fontSize(28).fillColor(VERDE).text('CERTIFICADO DE BIENESTAR ANIMAL', { align: 'center' });
      doc.moveDown(2);
      doc.fontSize(13).fillColor('black').text('Se certifica que la finca', { align: 'center' });
      doc.moveDown(0.5).fontSize(22).text(ev.finca.nombre, { align: 'center' });
      doc.moveDown(0.5).fontSize(12).text(
        `propiedad de ${ev.finca.propietario}, ubicada en ${[ev.finca.vereda, ev.finca.municipio?.nombre, ev.finca.departamento?.nombre].filter(Boolean).join(', ')},`,
        { align: 'center' },
      );
      doc.moveDown(0.5).text(
        `cumple a satisfacción los criterios de bienestar animal para la especie ${ev.especie.nombre.toLowerCase()},`,
        { align: 'center' },
      );
      doc.text(`con un puntaje de ${ev.puntajeTotal}/100 (nivel ${ev.nivel}).`, { align: 'center' });
      doc.moveDown(3).fontSize(10).fillColor(GRIS);
      doc.text(`Código de verificación: ${codigo}`, { align: 'center' });
      doc.text(`Fecha de emisión: ${new Date().toLocaleDateString('es-CO')} · Evaluación #${ev.id} · Evaluador: ${ev.evaluador.nombre}`, { align: 'center' });
    }, { layout: 'landscape' });
  }

  /** RF30 / RF31 - Informe general del tablero: indicadores agregados y uso de la IA. */
  informeTablero(t: Tablero, filtros: string): Promise<Buffer> {
    return this.construir((doc) => {
      this.encabezado(doc, 'Informe general de bienestar animal');
      doc.fontSize(9).fillColor(GRIS).text(`Generado: ${new Date().toLocaleString('es-CO')} · Filtros: ${filtros || 'ninguno'}`).moveDown();

      this.titulo(doc, 'Indicadores principales');
      doc.fontSize(10).fillColor('black');
      this.campo(doc, 'Fincas registradas', String(t.totales.fincas));
      this.campo(doc, 'Evaluaciones', `${t.totales.evaluaciones} (${t.totales.conResultado} con resultado, ${t.totales.enProceso} en proceso)`);
      this.campo(doc, 'Pendientes de validación', String(t.totales.pendientesValidacion));
      this.campo(doc, 'Puntaje promedio', `${t.totales.promedioGeneral}/100`);
      this.campo(doc, 'Evaluaciones con alertas críticas', String(t.totales.conAlertasCriticas));
      doc.moveDown();

      this.barras(doc, 'Puntaje promedio por dimensión', t.porDimension.map((d) => ({ nombre: d.nombre, valor: d.promedio, texto: `${d.promedio}%` })));
      this.barras(doc, 'Evaluaciones por nivel de bienestar', t.porNivel.map((n) => ({ nombre: n.nombre, valor: (100 * n.cantidad) / Math.max(1, t.totales.conResultado), texto: String(n.cantidad) })));
      this.barras(doc, 'Puntaje promedio por municipio', t.porMunicipio.map((m) => ({ nombre: `${m.nombre} (${m.cantidad})`, valor: m.promedio, texto: String(m.promedio) })));
      this.lista(doc, 'Hallazgos más frecuentes', t.hallazgosFrecuentes.map((h) => `${h.codigo} ${h.enunciado}: ${h.veces} evaluación(es)${h.critica ? ' · crítico' : ''}`));

      doc.moveDown();
      this.titulo(doc, 'Uso de la inteligencia artificial (Gemini)');
      const r = t.ia.recomendaciones;
      const f = t.ia.fotos;
      const pct = (v: number, base: number) => (base ? `${v}%` : 'sin revisiones aún');
      doc.fontSize(9).fillColor('black');
      doc.text(`Recomendaciones generadas con IA: ${r.ia.generadas} (aceptadas ${r.ia.aceptadas}, editadas ${r.ia.editadas}, descartadas ${r.ia.descartadas}, pendientes ${r.ia.pendientes}).`);
      doc.text(`Tasa de utilidad de la IA (aceptadas + editadas sobre revisadas): ${pct(r.ia.tasaUtilidad, r.ia.revisadas)}. Reglas: ${pct(r.reglas.tasaUtilidad, r.reglas.revisadas)}.`);
      doc.text(`Recomendaciones de IA que citan un numeral de la Res. 205 de 2022: ${r.ia.conNumeral}%.`);
      doc.text(`Control de anclaje: de ${r.control.propuestasIa} propuestas, ${r.control.noRespaldadas} se descartaron por citar un numeral que no corresponde (respaldo ${r.control.tasaRespaldo}%).`);
      doc.text(`Fotos de evidencia analizadas: ${f.analizadas} (con respuesta sugerida ${f.conSugerencia}, aplicadas ${f.aplicadas}, descartadas ${f.descartadas}); tasa de aplicación ${pct(f.tasaAplicacion, f.aplicadas + f.descartadas)}.`);
      const modelos = Object.entries(r.modelos).map(([m, n]) => `${m}: ${n}`).join(', ');
      if (modelos) doc.text(`Modelos que respondieron: ${modelos}.`);
      doc.moveDown(0.5).fontSize(8).fillColor(GRIS).text('La IA es apoyo a la decisión: cada recomendación y cada sugerencia sobre una foto la acepta, edita o descarta el evaluador.');
    });
  }

  // ---------------------------------------------------------------- helpers
  /** Gráfico de barras horizontales simple (valor de 0 a 100). */
  private barras(doc: PDFKit.PDFDocument, titulo: string, filas: { nombre: string; valor: number; texto: string }[]) {
    if (!filas.length) return;
    this.titulo(doc, titulo);
    for (const fila of filas) {
      if (doc.y > doc.page.height - 80) doc.addPage();
      const y = doc.y;
      const ancho = Math.max(0, Math.min(100, fila.valor)) * 2;
      doc.fontSize(9).fillColor('black').text(fila.nombre, 50, y, { width: 220 });
      doc.rect(280, y + 1, 200, 8).fill('#e0e0e0');
      doc.rect(280, y + 1, ancho, 8).fill(fila.valor >= 75 ? '#2e7d32' : fila.valor >= 50 ? '#f9a825' : '#c62828');
      doc.fillColor('black').text(fila.texto, 490, y);
      doc.moveDown(0.4);
    }
    doc.x = 50;
    doc.moveDown();
  }

  private construir(dibujar: (doc: PDFKit.PDFDocument) => void, opciones: PDFKit.PDFDocumentOptions = {}) {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 50, ...opciones });
      const partes: Buffer[] = [];
      doc.on('data', (p: Buffer) => partes.push(p));
      doc.on('end', () => resolve(Buffer.concat(partes)));
      doc.on('error', reject);
      dibujar(doc);
      doc.end();
    });
  }

  private encabezado(doc: PDFKit.PDFDocument, titulo: string) {
    doc.fontSize(9).fillColor(GRIS).text('ICA · Aplicación de Bienestar Animal', { align: 'right' });
    doc.fontSize(18).fillColor(VERDE).text(titulo).moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).stroke(VERDE).moveDown();
  }

  private titulo(doc: PDFKit.PDFDocument, texto: string) {
    doc.fontSize(12).fillColor(VERDE).text(texto).moveDown(0.3);
  }

  private campo(doc: PDFKit.PDFDocument, etiqueta: string, valor: string) {
    doc.font('Helvetica-Bold').text(`${etiqueta}: `, { continued: true }).font('Helvetica').text(valor || '—');
  }

  private lista(doc: PDFKit.PDFDocument, titulo: string, items: string[], color = 'black') {
    if (!items.length) return;
    this.titulo(doc, titulo);
    doc.fontSize(9).fillColor(color);
    items.forEach((i) => doc.text(`• ${i}`));
    doc.moveDown();
  }
}
