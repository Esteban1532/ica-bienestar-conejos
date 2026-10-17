import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

export interface DatoBarra {
  nombre: string;
  valor: number;
  extra?: string;
}

/**
 * Gráfico de barras horizontales accesible (sin librerías externas).
 * Reutilizable en tablero, resultados y comparación (RNF16).
 */
@Component({
  selector: 'app-barras',
  imports: [DecimalPipe],
  template: `
    <ul class="barras" role="list">
      @for (d of datos(); track d.nombre) {
        <li>
          <span class="nombre" [title]="d.nombre">{{ d.nombre }}</span>
          <span class="pista" role="img" [attr.aria-label]="d.nombre + ': ' + d.valor + (unidad() ?? '')">
            <span class="relleno" [style.width.%]="(d.valor / max()) * 100" [style.background]="color(d.valor)"></span>
          </span>
          <span class="valor">{{ d.valor | number: '1.0-1' }}{{ unidad() }}@if (d.extra) {<small class="muted"> · {{ d.extra }}</small>}</span>
        </li>
      } @empty {
        <li class="muted small">Sin datos para mostrar.</li>
      }
    </ul>
  `,
  styles: `
    .barras { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .55rem; }
    li { display: grid; grid-template-columns: minmax(110px, 38%) 1fr auto; gap: .6rem; align-items: center; font-size: .88rem; }
    .nombre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pista { height: 12px; background: #e9eee9; border-radius: 999px; overflow: hidden; }
    .relleno { display: block; height: 100%; border-radius: 999px; transition: width .4s; }
    .valor { font-weight: 700; min-width: 3.2rem; text-align: right; }
  `,
})
export class BarrasComponent {
  readonly datos = input.required<DatoBarra[]>();
  readonly unidad = input<string>('');
  /** Si se indica, colorea por umbral de puntaje (0-100); si no, usa el color primario. */
  readonly semaforo = input(true);
  readonly maximo = input<number | null>(100);
  protected readonly max = computed(() => this.maximo() ?? Math.max(1, ...this.datos().map((d) => d.valor)));

  protected color(v: number) {
    if (!this.semaforo()) return 'var(--primary)';
    return v >= 75 ? 'var(--ok)' : v >= 50 ? 'var(--accent)' : 'var(--danger)';
  }
}
