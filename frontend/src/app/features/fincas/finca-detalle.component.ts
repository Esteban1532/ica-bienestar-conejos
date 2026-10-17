import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Evaluacion, Finca } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadgeComponent, NivelBadgeComponent } from '../../shared/badges.component';

/** Detalle de finca con historial de evaluaciones (RF28) y selección para comparar (RF29). */
@Component({
  selector: 'app-finca-detalle',
  imports: [RouterLink, DatePipe, EstadoBadgeComponent, NivelBadgeComponent],
  template: `
    @if (finca(); as f) {
      <div class="page-header">
        <div>
          <h1>{{ f.nombre }}</h1>
          <p>{{ f.registroIca || 'Sin registro ICA' }} · {{ f.propietario }}</p>
        </div>
        <div class="actions">
          @if (auth.puedeEditar()) {
            <a class="btn" [routerLink]="['/fincas', f.id, 'editar']">Editar</a>
            <a class="btn btn-primary" routerLink="/evaluaciones/nueva" [queryParams]="{ fincaId: f.id }">+ Nueva evaluación</a>
          }
          @if (auth.esAdmin()) {
            <button class="btn btn-danger" type="button" (click)="eliminar()">Eliminar</button>
          }
        </div>
      </div>

      <div class="grid grid-2">
        <section class="card">
          <h2>Datos generales</h2>
          <dl class="datos">
            <dt>Propietario</dt><dd>{{ f.propietario }} {{ f.documentoPropietario ? '(' + f.documentoPropietario + ')' : '' }}</dd>
            <dt>Contacto</dt><dd>{{ f.telefono || '—' }} · {{ f.email || '—' }}</dd>
            <dt>Tipo de productor</dt><dd>{{ f.tipoProductor?.nombre || '—' }}</dd>
            <dt>Sistema productivo</dt><dd>{{ f.sistemaProductivo?.nombre || '—' }}</dd>
            <dt>Área</dt><dd>{{ f.areaHectareas ? f.areaHectareas + ' ha' : '—' }}</dd>
            <dt>Ubicación</dt>
            <dd>
              {{ f.vereda }}{{ f.municipio ? ', ' + f.municipio.nombre : '' }}{{ f.departamento ? ', ' + f.departamento.nombre : '' }}
              <br /><span class="muted small">{{ f.direccion }}</span>
              @if (f.latitud && f.longitud) {
                <br /><a class="small" target="_blank" rel="noopener" [href]="'https://www.openstreetmap.org/?mlat=' + f.latitud + '&mlon=' + f.longitud + '#map=15/' + f.latitud + '/' + f.longitud">📍 {{ f.latitud }}, {{ f.longitud }} (ver mapa)</a>
              }
            </dd>
          </dl>
        </section>
        <section class="card">
          <h2>Inventario animal</h2>
          <table class="table">
            <thead><tr><th>Especie</th><th>Categoría</th><th>Edad</th><th class="right">Cantidad</th></tr></thead>
            <tbody>
              @for (i of f.inventario; track i.id) {
                <tr><td>{{ i.especie.nombre }}</td><td>{{ i.categoria }}</td><td>{{ i.rangoEdad || '—' }}</td><td class="right">{{ i.cantidad }}</td></tr>
              } @empty {
                <tr><td colspan="4" class="muted">Sin inventario registrado.</td></tr>
              }
            </tbody>
            <tfoot><tr><th colspan="3">Total</th><th class="right">{{ totalAnimales() }}</th></tr></tfoot>
          </table>
        </section>
      </div>

      <section class="card" style="margin-top:1rem">
        <div class="card-title">
          <h2>Historial de evaluaciones</h2>
          <span class="spacer"></span>
          <button class="btn btn-sm" type="button" [disabled]="seleccion().length < 2" (click)="comparar()">
            Comparar seleccionadas ({{ seleccion().length }})
          </button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th></th><th>Fecha</th><th>Especie</th><th>Evaluador</th><th>Estado</th><th>Puntaje</th><th>Nivel</th><th></th></tr></thead>
            <tbody>
              @for (e of evaluaciones(); track e.id) {
                <tr>
                  <td><input type="checkbox" [disabled]="e.puntajeTotal === null" [checked]="seleccion().includes(e.id)" (change)="alternar(e.id)" [attr.aria-label]="'Seleccionar evaluación ' + e.id" /></td>
                  <td>{{ e.fechaVisita | date: 'mediumDate' }}</td>
                  <td>{{ e.especie.nombre }}</td>
                  <td>{{ e.evaluador.nombre }}</td>
                  <td><app-estado-badge [estado]="e.estado" /></td>
                  <td>{{ e.puntajeTotal ?? '—' }}</td>
                  <td><app-nivel-badge [nivel]="e.nivel" /></td>
                  <td class="right">
                    <a class="btn btn-sm" [routerLink]="e.puntajeTotal !== null ? ['/evaluaciones', e.id, 'resultados'] : ['/evaluaciones', e.id]">Abrir</a>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="empty">Esta finca aún no tiene evaluaciones.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    } @else {
      <p class="empty">Cargando…</p>
    }
  `,
  styles: `
    .datos { display: grid; grid-template-columns: 150px 1fr; gap: .45rem .75rem; margin: 0; }
    .datos dt { font-weight: 600; color: var(--muted); font-size: .88rem; }
    .datos dd { margin: 0; }
    @media (max-width: 600px) { .datos { grid-template-columns: 1fr; } .datos dd { margin-bottom: .4rem; } }
  `,
})
export class FincaDetalleComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();
  protected readonly finca = signal<Finca | null>(null);
  protected readonly evaluaciones = signal<Evaluacion[]>([]);
  protected readonly seleccion = signal<number[]>([]);
  protected readonly totalAnimales = computed(() => (this.finca()?.inventario ?? []).reduce((a, i) => a + i.cantidad, 0));

  async ngOnInit() {
    try {
      const [finca, evaluaciones] = await Promise.all([
        this.api.get<Finca>(`/fincas/${this.id()}`),
        this.api.get<Evaluacion[]>('/evaluaciones', { fincaId: this.id() }),
      ]);
      this.finca.set(finca);
      this.evaluaciones.set(evaluaciones);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  protected alternar(id: number) {
    this.seleccion.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  protected comparar() {
    this.router.navigate(['/evaluaciones/comparar'], { queryParams: { ids: this.seleccion().join(',') } });
  }

  async eliminar() {
    if (!confirm('¿Eliminar la finca y todas sus evaluaciones? Esta acción no se puede deshacer.')) return;
    try {
      await this.api.delete(`/fincas/${this.id()}`);
      this.toast.ok('Finca eliminada');
      this.router.navigate(['/fincas']);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
