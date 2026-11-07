import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { AccionMejora } from '../recomendaciones/accion-mejora.entity';
import { Recomendacion } from '../recomendaciones/recomendacion.entity';

const VERDE = '#1b5e20';
const GRIS = '#555555';

/** RF31 / RF38 - Generación de documentos PDF. */
@Injectable()
export class PdfService {
  reporteEvaluacion(ev: Evaluacion, recomendaciones: Recomendacion[], acciones: AccionMejora[]): Promise<Buffer> {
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
      doc.fontSize(8).fillColor(GRIS).text('Las recomendaciones generadas automáticamente son apoyo a la decisión y fueron revisadas por el evaluador.');
      for (const r of recomendaciones) {
        doc.moveDown(0.3).fontSize(10).fillColor('black').text(`[${r.prioridad}] ${r.titulo}`, { continued: false });
        doc.fontSize(9).fillColor(GRIS).text(`${r.texto} (origen: ${r.origen})`);
      }
      doc.moveDown();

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

  // ---------------------------------------------------------------- helpers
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
