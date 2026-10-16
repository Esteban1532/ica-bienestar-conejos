import { DatePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Finca } from '../../core/models';
import { NivelBadgeComponent } from '../../shared/badges.component';

interface Comparacion {
  finca: Finca;
  evaluaciones: { id: number; fechaVisita: string; puntajeTotal: number | null; nivel: string | null; alertasCriticas: number }[];
  dimensiones: { nombre: string; puntajes: (number | null)[] }[];
}

/** RF29 - Comparación de resultados de distintas evaluaciones de una misma finca. */
@Component({
  selector: 'app-comparar',
  imports: [RouterLink, DatePipe, NivelBadgeComponent],
  template: `
    @if (datos(); as d) {
      <div class="page-header">
        <div>
          <h1>Comparación de evaluaciones</h1>
          <p><a [routerLink]="['/fincas', d.finca.id]">{{ d.finca.nombre }}</a> · {{ d.evaluaciones.length }} evaluaciones</p>
        </div>
      </div>
      <div class="card table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Dimensión</th>
              @for (e of d.evaluaciones; track e.id) {<th>#{{ e.id }} · {{ e.fechaVisita | date: 'mediumDate' }}</th>}
              <th>Variación</th>
            </tr>
          </thead>
          <tbody>
            @for (dim of d.dimensiones; track dim.nombre) {
              <tr>
                <td>{{ dim.nombre }}</td>
                @for (p of dim.puntajes; track $index) {
                  <td>
                    <div class="celda"><span class="barra" [style.width.%]="p ?? 0" [style.background]="color(p)"></span><span>{{ p ?? '—' }}%</span></div>
                  </td>
                }
                <td><strong [class]="clase(variacion(dim.puntajes))">{{ formato(variacion(dim.puntajes)) }}</strong></td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <th>Total</th>
              @for (e of d.evaluaciones; track e.id) {
                <th>{{ e.puntajeTotal }} <app-nivel-badge [nivel]="e.nivel" /> @if (e.alertasCriticas) {<span class="badge badge-danger">{{ e.alertasCriticas }} alertas</span>}</th>
              }
              <th><strong [class]="clase(variacion(totales(d)))">{{ formato(variacion(totales(d))) }}</strong></th>
            </tr>
          </tfoot>
        </table>
      </div>
    } @else if (error()) {
      <div class="alert alert-danger">{{ error() }}</div>
    } @else {
      <p class="empty">Cargando comparación…</p>
    }
  `,
  styles: `
    .celda { display: flex; align-items: center; gap: .5rem; min-width: 140px; }
    .barra { height: 10px; border-radius: 99px; display: inline-block; max-width: 90px; }
    .sube { color: var(--ok); } .baja { color: var(--danger); }
  `,
})
export class CompararComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly ids = input<string>('');
  protected readonly datos = signal<Comparacion | null>(null);
  protected readonly error = signal('');

  async ngOnInit() {
    try {
      this.datos.set(await this.api.get<Comparacion>('/evaluaciones/comparar', { ids: this.ids() }));
    } catch (e) {
      this.error.set(ApiService.mensaje(e));
    }
  }

  protected totales(d: Comparacion) {
    return d.evaluaciones.map((e) => e.puntajeTotal);
  }

  protected variacion(valores: (number | null)[]) {
    const v = valores.filter((x): x is number => x !== null);
    return v.length >= 2 ? Math.round((v[v.length - 1] - v[0]) * 10) / 10 : null;
  }

  protected formato(v: number | null) {
    return v === null ? '—' : `${v > 0 ? '▲ +' : v < 0 ? '▼ ' : ''}${v}`;
  }

  protected clase(v: number | null) {
    return v === null || v === 0 ? '' : v > 0 ? 'sube' : 'baja';
  }

  protected color(p: number | null) {
    return (p ?? 0) >= 75 ? 'var(--ok)' : (p ?? 0) >= 50 ? 'var(--accent)' : 'var(--danger)';
  }
}
