import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Pregunta } from '../core/models';

/**
 * RF12 / RNF16 - Control de respuesta genérico: se renderiza según el tipo de pregunta
 * parametrizado, por lo que sirve para cualquier especie sin cambiar código.
 * El tipo EVIDENCIA se gestiona en el formulario (carga de archivos).
 */
@Component({
  selector: 'app-pregunta-input',
  imports: [FormsModule],
  template: `
    @let p = pregunta();
    @switch (p.tipo) {
      @case ('SI_NO') {
        <div class="opciones" role="radiogroup" [attr.aria-label]="p.enunciado">
          @for (o of siNo; track o.valor) {
            <label class="opcion" [class.sel]="valor() === o.valor">
              <input type="radio" [name]="'p' + p.id" [value]="o.valor" [checked]="valor() === o.valor" (change)="valor.set(o.valor)" [disabled]="soloLectura()" />
              {{ o.etiqueta }}
            </label>
          }
        </div>
      }
      @case ('UNICA') {
        <div class="opciones" role="radiogroup" [attr.aria-label]="p.enunciado">
          @for (o of p.opciones ?? []; track o.valor) {
            <label class="opcion" [class.sel]="valor() === o.valor">
              <input type="radio" [name]="'p' + p.id" [value]="o.valor" [checked]="valor() === o.valor" (change)="valor.set(o.valor)" [disabled]="soloLectura()" />
              {{ o.etiqueta }}
            </label>
          }
        </div>
      }
      @case ('MULTIPLE') {
        <div class="opciones" role="group" [attr.aria-label]="p.enunciado">
          @for (o of p.opciones ?? []; track o.valor) {
            <label class="opcion" [class.sel]="seleccionados().includes(o.valor)">
              <input type="checkbox" [checked]="seleccionados().includes(o.valor)" (change)="alternar(o.valor)" [disabled]="soloLectura()" />
              {{ o.etiqueta }}
            </label>
          }
        </div>
      }
      @case ('ESCALA') {
        <div class="escala" role="radiogroup" [attr.aria-label]="p.enunciado">
          @for (n of escala(); track n) {
            <label class="opcion num" [class.sel]="valor() == n">
              <input type="radio" [name]="'p' + p.id" [value]="n" [checked]="valor() == n" (change)="valor.set(n)" [disabled]="soloLectura()" />
              {{ n }}
            </label>
          }
        </div>
      }
      @case ('NUMERICA') {
        <div class="row">
          <input type="number" step="any" class="numero" [ngModel]="valor()" (ngModelChange)="valor.set($event)" [attr.aria-label]="p.enunciado" [disabled]="soloLectura()" />
          <span class="muted">{{ p.config?.unidad }}</span>
          @if (rangoOptimo()) {<span class="badge">Óptimo: {{ rangoOptimo() }}</span>}
        </div>
      }
      @case ('TEXTO') {
        <textarea [ngModel]="valor()" (ngModelChange)="valor.set($event)" [attr.aria-label]="p.enunciado" [disabled]="soloLectura()"></textarea>
      }
    }
  `,
  styles: `
    .opciones, .escala { display: flex; flex-wrap: wrap; gap: .4rem; }
    .opcion { display: inline-flex; align-items: center; gap: .4rem; border: 1px solid var(--border); border-radius: 8px; padding: .4rem .7rem; cursor: pointer; background: #fff; font-size: .92rem; }
    .opcion.sel { border-color: var(--primary); background: var(--primary-soft); font-weight: 600; }
    .opcion.num { min-width: 52px; justify-content: center; }
    .numero { max-width: 160px; }
  `,
})
export class PreguntaInputComponent {
  readonly pregunta = input.required<Pregunta>();
  readonly valor = model<unknown>(null);
  readonly soloLectura = input(false);

  protected readonly siNo = [
    { valor: 'SI', etiqueta: 'Sí' },
    { valor: 'NO', etiqueta: 'No' },
    { valor: 'NA', etiqueta: 'No aplica' },
  ];

  protected readonly seleccionados = computed(() => (Array.isArray(this.valor()) ? (this.valor() as string[]) : []));
  protected readonly escala = computed(() => {
    const { min = 1, max = 5 } = this.pregunta().config ?? {};
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  });
  protected readonly rangoOptimo = computed(() => {
    const c = this.pregunta().config;
    if (c?.optimoMin === undefined && c?.optimoMax === undefined) return '';
    if (c.optimoMax === undefined) return `≥ ${c.optimoMin}`;
    if (!c.optimoMin) return `≤ ${c.optimoMax}`;
    return `${c.optimoMin} – ${c.optimoMax}`;
  });

  protected alternar(v: string) {
    const actual = this.seleccionados();
    this.valor.set(actual.includes(v) ? actual.filter((x) => x !== v) : [...actual, v]);
  }
}
