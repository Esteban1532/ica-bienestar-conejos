import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CatalogoItem, Especie, Tablero } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BarrasComponent } from '../../shared/barras.component';

/** RF30 - Tablero de indicadores agregados por finca, especie, zona y periodo. */
@Component({
  selector: 'app-dashboard',
  imports: [FormsModule, RouterLink, BarrasComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Hola, {{ auth.usuario()?.nombre }}</h1>
        <p>Indicadores de bienestar animal de las evaluaciones con resultado.</p>
      </div>
      <div class="actions">
        @if (auth.puedeEditar()) {
          <a class="btn btn-primary" routerLink="/evaluaciones/nueva">+ Nueva evaluación</a>
        }
        <button class="btn" type="button" (click)="exportar()">⬇ Exportar CSV</button>
      </div>
    </div>

    <form class="card filtros" (ngSubmit)="cargar()">
      <div class="field">
        <label for="f-esp">Especie</label>
        <select id="f-esp" name="especie" [(ngModel)]="filtro.especieId">
          <option [ngValue]="null">Todas</option>
          @for (e of especies(); track e.id) {
            <option [ngValue]="e.id">{{ e.nombre }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="f-mun">Municipio</label>
        <select id="f-mun" name="municipio" [(ngModel)]="filtro.municipioId">
          <option [ngValue]="null">Todos</option>
          @for (m of municipios(); track m.id) {
            <option [ngValue]="m.id">{{ m.nombre }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="f-desde">Desde</label>
        <input id="f-desde" type="date" name="desde" [(ngModel)]="filtro.desde" />
      </div>
      <div class="field">
        <label for="f-hasta">Hasta</label>
        <input id="f-hasta" type="date" name="hasta" [(ngModel)]="filtro.hasta" />
      </div>
      <button class="btn btn-primary" type="submit">Aplicar</button>
    </form>

    @if (datos(); as d) {
      <div class="grid grid-4 kpis">
        <div class="card stat"><div class="valor">{{ d.totales.fincas }}</div><div class="etiqueta">Fincas registradas</div></div>
        <div class="card stat"><div class="valor">{{ d.totales.evaluaciones }}</div><div class="etiqueta">Evaluaciones ({{ d.totales.enProceso }} en curso)</div></div>
        <div class="card stat"><div class="valor">{{ d.totales.promedioGeneral }}</div><div class="etiqueta">Puntaje promedio / 100</div></div>
        <div class="card stat">
          <div class="valor" [style.color]="d.totales.conAlertasCriticas ? 'var(--danger)' : null">{{ d.totales.conAlertasCriticas }}</div>
          <div class="etiqueta">Con alertas críticas</div>
        </div>
      </div>
      @if (auth.esAdmin() && d.totales.pendientesValidacion) {
        <div class="alert alert-warn" style="margin-top:1rem">
          Hay <strong>{{ d.totales.pendientesValidacion }}</strong> evaluación(es) finalizada(s) pendiente(s) de validación.
          <a routerLink="/evaluaciones" [queryParams]="{ estado: 'FINALIZADA' }">Revisar</a>
        </div>
      }

      <div class="grid grid-2" style="margin-top:1rem">
        <section class="card">
          <h2>Puntaje promedio por dimensión</h2>
          <app-barras [datos]="porDimension()" unidad="%" />
        </section>
        <section class="card">
          <h2>Distribución por nivel</h2>
          <app-barras [datos]="porNivel()" [semaforo]="false" [maximo]="null" />
        </section>
        <section class="card">
          <h2>Promedio por municipio (zona)</h2>
          <app-barras [datos]="mapa(d.porMunicipio)" />
        </section>
        <section class="card">
          <h2>Evolución por periodo (mes)</h2>
          <app-barras [datos]="mapa(d.porPeriodo)" />
        </section>
        <section class="card">
          <h2>Promedio por finca</h2>
          <app-barras [datos]="mapa(d.porFinca)" />
        </section>
        <section class="card">
          <h2>Hallazgos más frecuentes</h2>
          @if (d.hallazgosFrecuentes.length) {
            <ol class="hallazgos">
              @for (h of d.hallazgosFrecuentes; track h.codigo) {
                <li>
                  @if (h.critica) {<span class="badge badge-danger">Crítico</span>}
                  <span>{{ h.codigo }} · {{ h.enunciado }}</span>
                  <strong>{{ h.veces }}×</strong>
                </li>
              }
            </ol>
          } @else {
            <p class="muted">Sin incumplimientos registrados.</p>
          }
        </section>
      </div>
    } @else {
      <p class="empty">Cargando indicadores…</p>
    }
  `,
  styles: `
    .filtros { display: flex; flex-wrap: wrap; gap: .75rem; align-items: flex-end; margin-bottom: 1rem; }
    .filtros .field { min-width: 160px; flex: 1; }
    .hallazgos { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: .45rem; font-size: .9rem; }
    .hallazgos li span:nth-of-type(1) { margin-right: .3rem; }
    .hallazgos strong { float: right; }
  `,
})
export class DashboardComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly datos = signal<Tablero | null>(null);
  protected readonly especies = signal<Especie[]>([]);
  protected readonly municipios = signal<CatalogoItem[]>([]);
  protected filtro: { especieId: number | null; municipioId: number | null; desde: string; hasta: string } = {
    especieId: null,
    municipioId: null,
    desde: '',
    hasta: '',
  };

  protected readonly porDimension = computed(() => (this.datos()?.porDimension ?? []).map((d) => ({ nombre: d.nombre, valor: d.promedio })));
  protected readonly porNivel = computed(() => (this.datos()?.porNivel ?? []).map((d) => ({ nombre: d.nombre, valor: d.cantidad })));

  async ngOnInit() {
    const [especies, municipios] = await Promise.all([
      this.api.get<Especie[]>('/catalogos/especies'),
      this.api.get<CatalogoItem[]>('/catalogos/items', { tipo: 'MUNICIPIO' }),
    ]);
    this.especies.set(especies);
    this.municipios.set(municipios);
    await this.cargar();
  }

  async cargar() {
    try {
      this.datos.set(await this.api.get<Tablero>('/reportes/tablero', this.filtro));
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  protected mapa(lista: { nombre: string; promedio: number; cantidad: number }[]) {
    return lista.map((x) => ({ nombre: x.nombre, valor: x.promedio, extra: `${x.cantidad} eval.` }));
  }

  /** RF32 - Exportación de datos para análisis en Excel. */
  async exportar() {
    try {
      await this.api.descargar('/reportes/evaluaciones.csv', 'evaluaciones.csv', 'GET', this.filtro);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
