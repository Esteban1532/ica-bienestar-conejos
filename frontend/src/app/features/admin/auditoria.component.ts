import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Auditoria } from '../../core/models';
import { describirAccion, describirDetalle, ENTIDADES, etiquetaAccion } from './auditoria-texto';

/** RF34 / RNF08 - Consulta de la bitácora de auditoría. */
@Component({
  selector: 'app-auditoria',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div><h1>Auditoría</h1><p>Registro de creación, modificación y cierre de evaluaciones y demás acciones críticas.</p></div>
    </div>
    <form class="card row" style="margin-bottom:1rem" (ngSubmit)="cargar()">
      <div class="field">
        <label for="ent">Entidad</label>
        <select id="ent" name="entidad" [(ngModel)]="entidad">
          <option value="">Todas</option>
          @for (e of entidades; track e) {<option [value]="e">{{ nombreEntidad(e) }}</option>}
        </select>
      </div>
      <div class="field"><label for="eid">Número</label><input id="eid" name="eid" type="number" [(ngModel)]="entidadId" /></div>
      <button class="btn btn-primary" type="submit">Filtrar</button>
    </form>
    <div class="card table-wrap">
      <table class="table">
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Qué hizo</th><th>Detalle</th></tr></thead>
        <tbody>
          @for (a of registros(); track a.id) {
            <tr>
              <td class="fecha">{{ a.fecha | date: 'd MMM y, h:mm a' }}</td>
              <td>{{ a.usuario?.nombre ?? 'Sistema' }}</td>
              <td><span [class]="'badge ' + etiqueta(a.accion).tono">{{ etiqueta(a.accion).texto }}</span></td>
              <td>{{ frase(a) }}</td>
              <td class="small muted">{{ detalle(a) }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="empty">Sin registros.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `.fecha { white-space: nowrap; }`,
})
export class AuditoriaComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly registros = signal<Auditoria[]>([]);
  protected readonly entidades = Object.keys(ENTIDADES);
  // Traducción de los registros técnicos a frases en español (ver auditoria-texto.ts).
  protected readonly etiqueta = etiquetaAccion;
  protected readonly frase = describirAccion;
  protected readonly detalle = describirDetalle;
  protected entidad = '';
  protected entidadId: number | null = null;

  protected nombreEntidad(e: string) {
    const n = ENTIDADES[e].nombre;
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.registros.set(await this.api.get<Auditoria[]>('/auditoria', { entidad: this.entidad, entidadId: this.entidadId }));
  }
}
