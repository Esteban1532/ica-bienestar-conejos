import { Component, computed, input } from '@angular/core';
import { EstadoEvaluacion } from '../core/models';

const ESTADOS: Record<EstadoEvaluacion, { texto: string; clase: string }> = {
  BORRADOR: { texto: 'Borrador', clase: '' },
  EN_PROCESO: { texto: 'En proceso', clase: 'badge-info' },
  FINALIZADA: { texto: 'Finalizada', clase: 'badge-warn' },
  VALIDADA: { texto: 'Validada', clase: 'badge-ok' },
  CERRADA: { texto: 'Cerrada', clase: 'badge-primary' },
  CERTIFICADA: { texto: 'Certificada', clase: 'badge-ok' },
};

/** RF36 - Etiqueta visual del estado de una evaluación. */
@Component({
  selector: 'app-estado-badge',
  template: `<span class="badge" [class]="'badge ' + info().clase">{{ info().texto }}</span>`,
})
export class EstadoBadgeComponent {
  readonly estado = input.required<EstadoEvaluacion>();
  protected readonly info = computed(() => ESTADOS[this.estado()]);
}

/** RF21 - Etiqueta del nivel de bienestar obtenido. */
@Component({
  selector: 'app-nivel-badge',
  template: `@if (nivel()) {<span [class]="'badge ' + clase()">{{ nivel() }}</span>} @else {<span class="muted">—</span>}`,
})
export class NivelBadgeComponent {
  readonly nivel = input<string | null>();
  protected readonly clase = computed(
    () =>
      ({ Excelente: 'badge-ok', Bueno: 'badge-primary', Aceptable: 'badge-warn', Deficiente: 'badge-danger', Crítico: 'badge-danger' })[
        this.nivel() ?? ''
      ] ?? '',
  );
}
