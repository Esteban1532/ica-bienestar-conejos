import { Component, computed, input, output } from '@angular/core';
import { EstadoAnalisis, Evidencia } from '../../core/models';

/**
 * Paso 4 - Muestra el análisis de una foto de evidencia hecho por la IA y las acciones del evaluador.
 * En una foto asociada a un indicador propone la respuesta; en una foto general señala los indicadores que se ven.
 */
@Component({
  selector: 'app-analisis-foto',
  standalone: true,
  template: `
    @if (evidencia().analisisIa; as a) {
      <div class="analisis" [class.decidido]="evidencia().analisisEstado !== 'PENDIENTE'">
        <div class="cab">
          <span class="badge badge-primary">IA · foto</span>
          <span class="small muted">{{ evidencia().nombreOriginal }}@if (evidencia().analisisModelo) { · {{ evidencia().analisisModelo }} }</span>
          @if (evidencia().analisisEstado === 'APLICADA') {
            <span class="badge badge-ok">{{ general() || !a.sugerencia ? 'Útil' : 'Aplicada' }}</span>
          } @else if (evidencia().analisisEstado === 'DESCARTADA') {
            <span class="badge">Descartada</span>
          }
        </div>
        @if (a.descripcion) {<p class="desc">{{ a.descripcion }}</p>}

        @if (a.fotoDeCampo === false) {
          <p class="small aviso-campo">
            Parece una imagen de catálogo o un objeto aislado, no una foto tomada en la granja: no sirve como evidencia del estado
            de las instalaciones. Tome la foto en la jaula o el galpón.
          </p>
        } @else if (general()) {
          @if (a.hallazgos.length) {
            <ul class="hallazgos">
              @for (h of a.hallazgos; track h.codigo) {
                <li><a href="" (click)="$event.preventDefault(); irA.emit(h.codigo)">{{ h.codigo }}</a> {{ h.observacion }}</li>
              }
            </ul>
          } @else {
            <p class="small muted">La IA no identificó indicadores del checklist en esta foto.</p>
          }
        } @else if (a.sugerencia) {
          <p class="sugerencia">
            Respuesta sugerida: <strong>{{ a.sugerencia.etiqueta }}</strong>
            <span class="small muted"> · confianza {{ confianza() }}</span>
            @if (a.numeral) {<span class="badge badge-info">Num. {{ a.numeral }}</span>}
          </p>
          @if (a.justificacion) {<p class="small">{{ a.justificacion }}</p>}
        } @else {
          <p class="small muted">
            {{ a.pertinente ? 'La foto no permite decidir la respuesta.' : 'La foto no muestra lo que evalúa este indicador.' }}
            La respuesta queda a criterio del evaluador.
          </p>
        }

        @if (editable() && evidencia().analisisEstado === 'PENDIENTE') {
          <div class="acciones">
            @if (!general() && a.sugerencia) {
              <button type="button" class="btn btn-sm btn-accent" (click)="decidir.emit('APLICADA')">Aplicar respuesta</button>
            } @else {
              <button type="button" class="btn btn-sm btn-primary" (click)="decidir.emit('APLICADA')">Me sirvió</button>
            }
            <button type="button" class="btn btn-sm btn-ghost" (click)="decidir.emit('DESCARTADA')">Descartar</button>
          </div>
        }
        <p class="aviso small muted">Sugerencia de IA: el evaluador decide si la aplica.</p>
      </div>
    }
  `,
  styles: `
    .analisis { margin-top: .5rem; padding: .7rem .8rem; border: 1px solid var(--border); border-left: 4px solid var(--primary); border-radius: 8px; background: var(--primary-soft); }
    .analisis.decidido { background: var(--surface); border-left-color: var(--muted); }
    .cab { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
    .desc { margin: .45rem 0 .3rem; }
    .sugerencia { margin: .3rem 0; display: flex; gap: .4rem; align-items: baseline; flex-wrap: wrap; }
    .hallazgos { margin: .3rem 0; padding-left: 1.1rem; }
    .hallazgos a { font-weight: 600; margin-right: .3rem; }
    .acciones { display: flex; gap: .5rem; margin-top: .5rem; }
    .aviso { margin: .4rem 0 0; }
    .aviso-campo { margin: .3rem 0; color: var(--text); background: var(--accent-soft); padding: .4rem .6rem; border-radius: 6px; }
  `,
})
export class AnalisisFotoComponent {
  readonly evidencia = input.required<Evidencia>();
  readonly editable = input(false);
  readonly decidir = output<EstadoAnalisis>();
  readonly irA = output<string>();

  /** Foto general de la visita (sin indicador asociado). */
  protected readonly general = computed(() => !this.evidencia().pregunta);
  protected readonly confianza = computed(() => (this.evidencia().analisisIa?.confianza ?? 'BAJA').toLowerCase());
}
