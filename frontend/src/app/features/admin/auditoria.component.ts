import { DatePipe, JsonPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Auditoria } from '../../core/models';

/** RF34 / RNF08 - Consulta de la bitácora de auditoría. */
@Component({
  selector: 'app-auditoria',
  imports: [FormsModule, DatePipe, JsonPipe],
  template: `
    <div class="page-header">
      <div><h1>Auditoría</h1><p>Registro de creación, modificación y cierre de evaluaciones y demás acciones críticas.</p></div>
    </div>
    <form class="card row" style="margin-bottom:1rem" (ngSubmit)="cargar()">
      <div class="field">
        <label for="ent">Entidad</label>
        <select id="ent" name="entidad" [(ngModel)]="entidad">
          <option value="">Todas</option>
          @for (e of entidades; track e) {<option [value]="e">{{ e }}</option>}
        </select>
      </div>
      <div class="field"><label for="eid">ID</label><input id="eid" name="eid" type="number" [(ngModel)]="entidadId" /></div>
      <button class="btn btn-primary" type="submit">Filtrar</button>
    </form>
    <div class="card table-wrap">
      <table class="table">
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead>
        <tbody>
          @for (a of registros(); track a.id) {
            <tr>
              <td>{{ a.fecha | date: 'short' }}</td>
              <td>{{ a.usuario?.nombre ?? 'Sistema' }}</td>
              <td><span class="badge badge-primary">{{ a.accion }}</span></td>
              <td>{{ a.entidad }} #{{ a.entidadId }}</td>
              <td><code class="small">{{ a.detalle ? (a.detalle | json) : '' }}</code></td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="empty">Sin registros.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `code { white-space: pre-wrap; word-break: break-word; color: var(--muted); }`,
})
export class AuditoriaComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly registros = signal<Auditoria[]>([]);
  protected readonly entidades = ['Evaluacion', 'Finca', 'Usuario', 'Checklist', 'Especie', 'CatalogoItem', 'Recomendacion', 'AccionMejora'];
  protected entidad = '';
  protected entidadId: number | null = null;

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.registros.set(await this.api.get<Auditoria[]>('/auditoria', { entidad: this.entidad, entidadId: this.entidadId }));
  }
}
