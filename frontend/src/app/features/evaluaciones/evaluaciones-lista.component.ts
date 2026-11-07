import { DatePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Especie, Evaluacion } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadgeComponent, NivelBadgeComponent } from '../../shared/badges.component';

/** RF28 / RF33 - Historial de evaluaciones con búsqueda y filtros. */
@Component({
  selector: 'app-evaluaciones-lista',
  imports: [FormsModule, RouterLink, DatePipe, EstadoBadgeComponent, NivelBadgeComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>Evaluaciones</h1>
        <p>Historial de evaluaciones por finca y especie.</p>
      </div>
      <div class="actions">
        <button class="btn" type="button" (click)="exportar()">⬇ Exportar CSV</button>
        @if (auth.puedeEditar()) {
          <a class="btn btn-primary" routerLink="/evaluaciones/nueva">+ Nueva evaluación</a>
        }
      </div>
    </div>

    <form class="card filtros" (ngSubmit)="buscar()">
      <div class="field">
        <label for="est">Estado</label>
        <select id="est" name="estado" [(ngModel)]="filtro.estado">
          <option value="">Todos</option>
          @for (e of estados; track e) {<option [value]="e">{{ e.replace('_', ' ') }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="niv">Nivel</label>
        <select id="niv" name="nivel" [(ngModel)]="filtro.nivel">
          <option value="">Todos</option>
          @for (n of niveles; track n) {<option [value]="n">{{ n }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="esp">Especie</label>
        <select id="esp" name="especie" [(ngModel)]="filtro.especieId">
          <option value="">Todas</option>
          @for (e of especies(); track e.id) {<option [value]="e.id">{{ e.nombre }}</option>}
        </select>
      </div>
      <div class="field"><label for="d">Desde</label><input id="d" type="date" name="desde" [(ngModel)]="filtro.desde" /></div>
      <div class="field"><label for="h">Hasta</label><input id="h" type="date" name="hasta" [(ngModel)]="filtro.hasta" /></div>
      <button class="btn btn-primary" type="submit">Filtrar</button>
    </form>

    <div class="card table-wrap">
      <table class="table">
        <thead><tr><th>#</th><th>Finca</th><th>Fecha visita</th><th>Evaluador</th><th>Estado</th><th>Puntaje</th><th>Nivel</th><th></th></tr></thead>
        <tbody>
          @for (e of lista(); track e.id) {
            <tr>
              <td>{{ e.id }}</td>
              <td><a [routerLink]="['/fincas', e.finca.id]">{{ e.finca.nombre }}</a><br /><small class="muted">{{ e.especie.nombre }} · {{ e.finca.municipio?.nombre }}</small></td>
              <td>{{ e.fechaVisita | date: 'mediumDate' }}</td>
              <td>{{ e.evaluador.nombre }}</td>
              <td><app-estado-badge [estado]="e.estado" /></td>
              <td>{{ e.puntajeTotal ?? '—' }}</td>
              <td><app-nivel-badge [nivel]="e.nivel" /></td>
              <td class="right">
                @if (e.estado === 'BORRADOR' || e.estado === 'EN_PROCESO') {
                  <a class="btn btn-sm btn-primary" [routerLink]="['/evaluaciones', e.id]">Continuar</a>
                } @else {
                  <a class="btn btn-sm" [routerLink]="['/evaluaciones', e.id, 'resultados']">Resultados</a>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="empty">No hay evaluaciones con estos filtros.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .filtros { display: flex; flex-wrap: wrap; gap: .75rem; align-items: flex-end; margin-bottom: 1rem; }
    .filtros .field { min-width: 150px; flex: 1; }
  `,
})
export class EvaluacionesListaComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  /** Permite abrir la lista ya filtrada, p. ej. ?estado=FINALIZADA */
  readonly estado = input<string>('');
  protected readonly lista = signal<Evaluacion[]>([]);
  protected readonly especies = signal<Especie[]>([]);
  protected readonly estados = ['BORRADOR', 'EN_PROCESO', 'FINALIZADA', 'VALIDADA', 'CERRADA', 'CERTIFICADA'];
  protected readonly niveles = ['Excelente', 'Bueno', 'Aceptable', 'Deficiente', 'Crítico'];
  protected filtro = { estado: '', nivel: '', especieId: '', desde: '', hasta: '' };

  async ngOnInit() {
    this.filtro.estado = this.estado() ?? '';
    this.especies.set(await this.api.get<Especie[]>('/catalogos/especies'));
    await this.buscar();
  }

  async buscar() {
    try {
      this.lista.set(await this.api.get<Evaluacion[]>('/evaluaciones', this.filtro));
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async exportar() {
    try {
      await this.api.descargar('/reportes/evaluaciones.csv', 'evaluaciones.csv', 'GET', this.filtro);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
