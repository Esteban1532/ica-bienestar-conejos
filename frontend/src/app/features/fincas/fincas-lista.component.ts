import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CatalogoItem, Especie, Finca } from '../../core/models';
import { ToastService } from '../../core/toast.service';

/** RF05 / RF33 - Listado, búsqueda y filtrado de fincas. */
@Component({
  selector: 'app-fincas-lista',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>Fincas</h1>
        <p>Predios registrados para evaluación de bienestar animal.</p>
      </div>
      @if (auth.puedeEditar()) {
        <div class="actions"><a class="btn btn-primary" routerLink="/fincas/nueva">+ Registrar finca</a></div>
      }
    </div>

    <form class="card filtros" (ngSubmit)="buscar()" role="search">
      <div class="field grow">
        <label for="q">Buscar</label>
        <input id="q" name="q" [(ngModel)]="q" placeholder="Nombre, propietario, vereda o registro ICA" />
      </div>
      <div class="field">
        <label for="mun">Municipio</label>
        <select id="mun" name="mun" [(ngModel)]="municipioId">
          <option [ngValue]="null">Todos</option>
          @for (m of municipios(); track m.id) {
            <option [ngValue]="m.id">{{ m.nombre }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="esp">Especie</label>
        <select id="esp" name="esp" [(ngModel)]="especieId">
          <option [ngValue]="null">Todas</option>
          @for (e of especies(); track e.id) {
            <option [ngValue]="e.id">{{ e.nombre }}</option>
          }
        </select>
      </div>
      <button class="btn btn-primary" type="submit">Buscar</button>
    </form>

    <div class="card table-wrap">
      <table class="table">
        <thead>
          <tr><th>Finca</th><th>Propietario</th><th>Ubicación</th><th>Sistema</th><th>Especies</th><th></th></tr>
        </thead>
        <tbody>
          @for (f of fincas(); track f.id) {
            <tr>
              <td><a [routerLink]="['/fincas', f.id]"><strong>{{ f.nombre }}</strong></a><br /><small class="muted">{{ f.registroIca || 'Sin registro ICA' }}</small></td>
              <td>{{ f.propietario }}</td>
              <td>{{ f.vereda }}<br /><small class="muted">{{ f.municipio?.nombre }}{{ f.departamento ? ', ' + f.departamento.nombre : '' }}</small></td>
              <td>{{ f.sistemaProductivo?.nombre || '—' }}</td>
              <td>
                @for (e of f.especies; track e.id) {<span class="badge badge-primary">{{ e.nombre }}</span> }
              </td>
              <td class="right"><a class="btn btn-sm" [routerLink]="['/fincas', f.id]">Ver</a></td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty">No se encontraron fincas.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .filtros { display: flex; flex-wrap: wrap; gap: .75rem; align-items: flex-end; margin-bottom: 1rem; }
    .filtros .field { min-width: 170px; }
    .filtros .grow { flex: 1; min-width: 240px; }
  `,
})
export class FincasListaComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly fincas = signal<Finca[]>([]);
  protected readonly municipios = signal<CatalogoItem[]>([]);
  protected readonly especies = signal<Especie[]>([]);
  protected q = '';
  protected municipioId: number | null = null;
  protected especieId: number | null = null;

  async ngOnInit() {
    const [m, e] = await Promise.all([
      this.api.get<CatalogoItem[]>('/catalogos/items', { tipo: 'MUNICIPIO' }),
      this.api.get<Especie[]>('/catalogos/especies'),
    ]);
    this.municipios.set(m);
    this.especies.set(e);
    await this.buscar();
  }

  async buscar() {
    try {
      this.fincas.set(await this.api.get<Finca[]>('/fincas', { q: this.q, municipioId: this.municipioId, especieId: this.especieId }));
    } catch (err) {
      this.toast.error(ApiService.mensaje(err));
    }
  }
}
