import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { CatalogoItem, Especie, Estadisticas, ResumenEstadistico } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BarrasComponent, DatoBarra } from '../../shared/barras.component';

/**
 * HU-25 - Resultados estadísticos de las evaluaciones: estadística descriptiva del puntaje,
 * distribución por nivel, cumplimiento por indicador y por libertad (Manual MN-IDP-05, numeral 6),
 * comparación por grupos y correlación entre el tamaño del inventario y el puntaje.
 */
@Component({
  selector: 'app-estadisticas',
  imports: [FormsModule, DecimalPipe, BarrasComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Resultados estadísticos</h1>
        <p>Análisis de las evaluaciones con resultado frente a la Resolución 205 de 2022 y el Manual MN-IDP-05.</p>
      </div>
      <div class="actions">
        <button class="btn" type="button" (click)="exportarIndicadores()" [disabled]="!datos()?.indicadores?.todos?.length">⬇ Cumplimiento por indicador (CSV)</button>
      </div>
    </div>

    <form class="card filtros" (ngSubmit)="cargar()">
      <div class="field">
        <label for="e-esp">Especie</label>
        <select id="e-esp" name="especie" [(ngModel)]="filtro.especieId">
          <option [ngValue]="null">Todas</option>
          @for (e of especies(); track e.id) {<option [ngValue]="e.id">{{ e.nombre }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="e-mun">Municipio</label>
        <select id="e-mun" name="municipio" [(ngModel)]="filtro.municipioId">
          <option [ngValue]="null">Todos</option>
          @for (m of municipios(); track m.id) {<option [ngValue]="m.id">{{ m.nombre }}</option>}
        </select>
      </div>
      <div class="field"><label for="e-desde">Desde</label><input id="e-desde" type="date" name="desde" [(ngModel)]="filtro.desde" /></div>
      <div class="field"><label for="e-hasta">Hasta</label><input id="e-hasta" type="date" name="hasta" [(ngModel)]="filtro.hasta" /></div>
      <button class="btn btn-primary" type="submit">Aplicar</button>
    </form>

    @if (datos(); as d) {
      @if (!d.muestra.evaluaciones) {
        <p class="empty">No hay evaluaciones con resultado para los filtros seleccionados.</p>
      } @else {
        <p class="small muted">
          Muestra: {{ d.muestra.evaluaciones }} evaluaciones de {{ d.muestra.fincas }} fincas · {{ d.muestra.desde }} a {{ d.muestra.hasta }}.
          Un indicador se considera cumplido cuando su puntaje normalizado es ≥ 50 %.
        </p>

        <div class="grid grid-4 kpis">
          <div class="card stat"><div class="valor">{{ d.puntajeTotal.media | number: '1.0-1' }}</div><div class="etiqueta">Puntaje promedio / 100</div></div>
          <div class="card stat"><div class="valor">{{ d.puntajeTotal.mediana | number: '1.0-1' }}</div><div class="etiqueta">Mediana</div></div>
          <div class="card stat"><div class="valor">± {{ d.puntajeTotal.desviacion | number: '1.0-1' }}</div><div class="etiqueta">Desviación estándar (CV {{ d.puntajeTotal.cv | number: '1.0-1' }} %)</div></div>
          <div class="card stat">
            <div class="valor" [style.color]="d.alertasCriticas.porcentaje ? 'var(--danger)' : null">{{ d.alertasCriticas.porcentaje | number: '1.0-1' }} %</div>
            <div class="etiqueta">Evaluaciones con alertas críticas</div>
          </div>
        </div>

        <div class="grid grid-2" style="margin-top:1rem">
          <section class="card">
            <h2>Distribución del puntaje total (histograma)</h2>
            <app-barras [datos]="histograma()" [semaforo]="false" [maximo]="null" />
          </section>
          <section class="card">
            <h2>Evaluaciones por nivel de bienestar</h2>
            <app-barras [datos]="niveles()" [semaforo]="false" [maximo]="null" />
          </section>
          <section class="card">
            <h2>Cumplimiento por libertad (numeral 6)</h2>
            <app-barras [datos]="libertades()" unidad="%" />
            <p class="small muted">Promedio de las dimensiones relacionadas con cada libertad.</p>
          </section>
          <section class="card">
            <h2>Puntaje por tipo de productor</h2>
            <app-barras [datos]="grupo(d.porTipoProductor)" unidad="" />
            <h2 style="margin-top:1rem">Por sistema productivo</h2>
            <app-barras [datos]="grupo(d.porSistemaProductivo)" unidad="" />
          </section>
        </div>

        <section class="card" style="margin-top:1rem">
          <h2>Estadística descriptiva por dimensión</h2>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Dimensión</th><th class="right">n</th><th class="right">Media</th><th class="right">Mediana</th><th class="right">Desv. est.</th><th class="right">Mín.</th><th class="right">Máx.</th><th class="right">CV %</th></tr></thead>
              <tbody>
                @for (r of d.dimensiones; track r.nombre) {
                  <tr>
                    <td>{{ r.nombre }}</td>
                    <td class="right">{{ r.n }}</td><td class="right">{{ r.media | number: '1.0-1' }}</td><td class="right">{{ r.mediana | number: '1.0-1' }}</td>
                    <td class="right">{{ r.desviacion | number: '1.0-1' }}</td><td class="right">{{ r.minimo | number: '1.0-1' }}</td><td class="right">{{ r.maximo | number: '1.0-1' }}</td><td class="right">{{ r.cv | number: '1.0-1' }}</td>
                  </tr>
                }
                <tr class="total"><td><strong>Puntaje total</strong></td>
                  <td class="right">{{ d.puntajeTotal.n }}</td><td class="right">{{ d.puntajeTotal.media | number: '1.0-1' }}</td><td class="right">{{ d.puntajeTotal.mediana | number: '1.0-1' }}</td>
                  <td class="right">{{ d.puntajeTotal.desviacion | number: '1.0-1' }}</td><td class="right">{{ d.puntajeTotal.minimo | number: '1.0-1' }}</td><td class="right">{{ d.puntajeTotal.maximo | number: '1.0-1' }}</td><td class="right">{{ d.puntajeTotal.cv | number: '1.0-1' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div class="grid grid-2" style="margin-top:1rem">
          <section class="card">
            <h2>Indicadores con menor cumplimiento</h2>
            <p class="small muted">Cumplimiento promedio de {{ d.indicadores.evaluados }} indicadores normativos: <strong>{{ d.indicadores.cumplimientoPromedio | number: '1.0-1' }} %</strong>.</p>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Cód.</th><th>Indicador</th><th>Numeral</th><th class="right">Cumplen</th></tr></thead>
                <tbody>
                  @for (i of d.indicadores.menorCumplimiento; track i.codigo) {
                    <tr>
                      <td>{{ i.codigo }} @if (i.critica) {<span class="badge badge-danger">Crítico</span>}</td>
                      <td>{{ i.enunciado }}</td>
                      <td>{{ i.numeral ?? '—' }}</td>
                      <td class="right"><strong>{{ i.porcentaje | number: '1.0-1' }} %</strong><br /><small class="muted">{{ i.cumplen }}/{{ i.evaluadas }}</small></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
          <section class="card">
            <h2>Alertas críticas más frecuentes</h2>
            @if (d.alertasCriticas.frecuentes.length) {
              <ol class="lista">
                @for (a of d.alertasCriticas.frecuentes; track a.codigo) {
                  <li><span>{{ a.codigo }} · {{ a.enunciado }} @if (a.numeral) {<small class="muted">(num. {{ a.numeral }})</small>}</span><strong>{{ a.veces }}×</strong></li>
                }
              </ol>
            } @else {
              <p class="muted">No se registraron alertas críticas.</p>
            }
            <h2 style="margin-top:1.2rem">Correlación inventario – puntaje</h2>
            <p>
              Coeficiente de Pearson entre el número de animales de la finca y el puntaje total:
              <strong>r = {{ d.correlacionInventario.r === null ? '—' : (d.correlacionInventario.r | number: '1.0-3') }}</strong> ({{ d.correlacionInventario.interpretacion }}, n = {{ d.correlacionInventario.pares }}).
            </p>
            <p class="small muted">Una correlación cercana a 0 indica que el tamaño de la granja no determina su nivel de bienestar.</p>
          </section>
        </div>

        @if (d.ia; as m) {
          <section class="card" style="margin-top:1rem">
            <h2>Aplicación de la IA: recomendaciones con Gemini</h2>
            <p class="small muted">
              Qué hizo el evaluador con las recomendaciones generadas por IA, comparadas con las de reglas. Una recomendación es útil si se
              aceptó o se editó; las tasas se calculan sobre las revisadas.
            </p>
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Origen</th><th class="right">Generadas</th><th class="right">Aceptadas</th><th class="right">Editadas</th><th class="right">Descartadas</th><th class="right">Pendientes</th><th class="right">Aceptación</th><th class="right">Utilidad</th><th class="right">Citan numeral</th></tr></thead>
                <tbody>
                  @for (fila of [{ nombre: '🤖 IA (Gemini)', v: m.ia }, { nombre: '📋 Reglas', v: m.reglas }]; track fila.nombre) {
                    <tr>
                      <td>{{ fila.nombre }}</td>
                      <td class="right">{{ fila.v.generadas }}</td><td class="right">{{ fila.v.aceptadas }}</td><td class="right">{{ fila.v.editadas }}</td>
                      <td class="right">{{ fila.v.descartadas }}</td><td class="right">{{ fila.v.pendientes }}</td>
                      <td class="right">{{ fila.v.revisadas ? (fila.v.tasaAceptacion | number: '1.0-1') + ' %' : '—' }}</td>
                      <td class="right">{{ fila.v.revisadas ? (fila.v.tasaUtilidad | number: '1.0-1') + ' %' : '—' }}</td>
                      <td class="right">{{ fila.v.conNumeral | number: '1.0-1' }} %</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p style="margin-top:.8rem">
              <strong>Control de anclaje a la norma:</strong> de {{ m.control.propuestasIa }} recomendaciones propuestas por la IA,
              {{ m.control.noRespaldadas }} se descartaron automáticamente por citar un numeral que no corresponde a los hallazgos o no existe
              en la Res. 205 de 2022 ({{ m.control.tasaRespaldo | number: '1.0-1' }} % pasó el control).
            </p>
            @if (m.ia.pendientes && !m.ia.revisadas) {
              <p class="small muted">Las recomendaciones de IA aún no han sido revisadas por un evaluador: acepte, edite o descarte desde la pestaña Recomendaciones de cada evaluación.</p>
            }
          </section>
        }

        @if (d.fotos; as f) {
          <section class="card" style="margin-top:1rem">
            <h2>Aplicación de la IA: análisis de fotos de evidencia</h2>
            <p class="small muted">
              Fotos analizadas con Gemini durante las visitas. En una foto de un indicador la IA sugiere la respuesta; el evaluador la aplica o la
              descarta. La tasa de aplicación se calcula sobre las fotos ya decididas.
            </p>
            @if (f.analizadas) {
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th class="right">Analizadas</th><th class="right">Con respuesta sugerida</th><th class="right">Aplicadas o útiles</th><th class="right">Descartadas</th><th class="right">Pendientes</th><th class="right">Tasa de aplicación</th></tr></thead>
                  <tbody>
                    <tr>
                      <td class="right">{{ f.analizadas }}</td><td class="right">{{ f.conSugerencia }}</td><td class="right">{{ f.aplicadas }}</td>
                      <td class="right">{{ f.descartadas }}</td><td class="right">{{ f.pendientes }}</td>
                      <td class="right">{{ f.aplicadas + f.descartadas ? (f.tasaAplicacion | number: '1.0-1') + ' %' : '—' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="small muted">Aún no hay fotos analizadas en evaluaciones finalizadas. En el formulario, adjunte una foto a un indicador y pulse "Analizar con IA".</p>
            }
          </section>
        }

        @if (d.indicadores.referenciasTecnicas.length) {
          <section class="card" style="margin-top:1rem">
            <h2>Referencias técnicas (no puntúan)</h2>
            <p class="small muted">Valores que la norma deja a la metodología del ICA (numeral 8 r). Se muestran como orientación.</p>
            <app-barras [datos]="referencias()" unidad="%" />
          </section>
        }
      }
    } @else {
      <p class="empty">Calculando estadísticas…</p>
    }

  `,
  styles: `
    .filtros { display: flex; flex-wrap: wrap; gap: .75rem; align-items: flex-end; margin-bottom: 1rem; }
    .filtros .field { min-width: 160px; flex: 1; }
    .right { text-align: right; }
    .total td { border-top: 2px solid var(--border); }
    .lista { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: .45rem; font-size: .9rem; }
    .lista li { display: flex; justify-content: space-between; gap: .75rem; }
  `,
})
export class EstadisticasComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly datos = signal<Estadisticas | null>(null);
  protected readonly especies = signal<Especie[]>([]);
  protected readonly municipios = signal<CatalogoItem[]>([]);
  protected filtro: { especieId: number | null; municipioId: number | null; desde: string; hasta: string } = {
    especieId: null,
    municipioId: null,
    desde: '',
    hasta: '',
  };

  protected readonly histograma = computed<DatoBarra[]>(() =>
    (this.datos()?.histograma ?? []).map((h) => ({ nombre: h.rango.replace('.', ','), valor: h.cantidad })),
  );
  protected readonly niveles = computed<DatoBarra[]>(() =>
    (this.datos()?.niveles ?? []).map((n) => ({ nombre: n.nivel, valor: n.cantidad, extra: `${n.porcentaje.toLocaleString('es-CO')} %` })),
  );
  protected readonly libertades = computed<DatoBarra[]>(() =>
    (this.datos()?.libertades ?? []).map((l) => ({ nombre: `${l.numero}. ${l.nombre}`, valor: l.media ?? 0 })),
  );
  protected readonly referencias = computed<DatoBarra[]>(() =>
    (this.datos()?.indicadores.referenciasTecnicas ?? []).map((i) => ({ nombre: `${i.codigo} · ${i.enunciado}`, valor: i.porcentaje })),
  );

  async ngOnInit() {
    try {
      const [especies, municipios] = await Promise.all([
        this.api.get<Especie[]>('/catalogos/especies'),
        this.api.get<CatalogoItem[]>('/catalogos/items', { tipo: 'MUNICIPIO' }),
      ]);
      this.especies.set(especies);
      this.municipios.set(municipios);
    } catch {
      // Los filtros son opcionales: si fallan los catálogos se muestran las estadísticas sin ellos.
    }
    await this.cargar();
  }

  async cargar() {
    try {
      this.datos.set(await this.api.get<Estadisticas>('/reportes/estadisticas', this.filtro));
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  protected grupo(lista: ({ nombre: string } & ResumenEstadistico)[]): DatoBarra[] {
    return lista.map((g) => ({ nombre: g.nombre, valor: g.media ?? 0, extra: `n = ${g.n}` }));
  }

  /** Exporta el cumplimiento por indicador a CSV (compatible con Excel). */
  protected exportarIndicadores() {
    const d = this.datos();
    if (!d) return;
    const filas = [
      ['Código', 'Indicador', 'Numeral de la norma', 'Crítico', 'Referencia técnica', 'Evaluadas', 'Cumplen', '% cumplimiento'],
      ...d.indicadores.todos.map((i) => [
        i.codigo, i.enunciado, i.numeral ?? '', i.critica ? 'Sí' : 'No', i.referenciaTecnica ? 'Sí' : 'No', i.evaluadas, i.cumplen, i.porcentaje,
      ]),
    ];
    const csv = '﻿' + filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'cumplimiento-indicadores.csv' }).click();
    URL.revokeObjectURL(url);
  }
}
