import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { CatalogoItem, Especie } from '../../core/models';
import { ToastService } from '../../core/toast.service';

const TIPOS = [
  { valor: 'DEPARTAMENTO', texto: 'Departamentos' },
  { valor: 'MUNICIPIO', texto: 'Municipios' },
  { valor: 'TIPO_PRODUCTOR', texto: 'Tipos de productor' },
  { valor: 'SISTEMA_PRODUCTIVO', texto: 'Sistemas productivos' },
  { valor: 'CATEGORIA_ANIMAL', texto: 'Categorías animales' },
];

/** RF35 / RF38 - Catálogos y activación de especies (módulo multi-especie). */
@Component({
  selector: 'app-catalogos',
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div><h1>Catálogos</h1><p>Especies y listas de valores usadas en la plataforma.</p></div>
    </div>

    <section class="card">
      <h2>Especies (módulo multi-especie)</h2>
      <p class="small muted">Desactivar una especie impide crear nuevas evaluaciones de ella sin afectar el resto de la operación.</p>
      <table class="table">
        <thead><tr><th>Código</th><th>Nombre</th><th>Nombre científico</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          @for (e of especies(); track e.id) {
            <tr>
              <td>{{ e.codigo }}</td><td>{{ e.nombre }}</td><td><em>{{ e.nombreCientifico }}</em></td>
              <td><span class="badge" [class.badge-ok]="e.activa">{{ e.activa ? 'Activa' : 'Inactiva' }}</span></td>
              <td class="right"><button class="btn btn-sm" type="button" (click)="alternarEspecie(e)">{{ e.activa ? 'Desactivar' : 'Activar' }}</button></td>
            </tr>
          }
        </tbody>
      </table>
      <form class="row nueva" #fe="ngForm" (ngSubmit)="crearEspecie(); fe.resetForm()">
        <input name="codigo" [(ngModel)]="especie.codigo" placeholder="Código (ej. OVINO)" required aria-label="Código" />
        <input name="nombre" [(ngModel)]="especie.nombre" placeholder="Nombre" required aria-label="Nombre" />
        <input name="cientifico" [(ngModel)]="especie.nombreCientifico" placeholder="Nombre científico" aria-label="Nombre científico" />
        <button class="btn btn-primary btn-sm" type="submit" [disabled]="fe.invalid">+ Agregar especie</button>
      </form>
    </section>

    <section class="card" style="margin-top:1rem">
      <div class="tabs" role="tablist">
        @for (t of tipos; track t.valor) {
          <button type="button" role="tab" [class.activa]="tipo() === t.valor" (click)="tipo.set(t.valor)">{{ t.texto }}</button>
        }
      </div>
      <table class="table">
        <thead><tr><th>Código</th><th>Nombre</th>@if (tipo() === 'MUNICIPIO') {<th>Departamento</th>}<th>Estado</th><th></th></tr></thead>
        <tbody>
          @for (i of itemsTipo(); track i.id) {
            <tr>
              <td>{{ i.codigo }}</td><td>{{ i.nombre }}</td>
              @if (tipo() === 'MUNICIPIO') {<td>{{ i.padre?.nombre }}</td>}
              <td><span class="badge" [class.badge-ok]="i.activo">{{ i.activo ? 'Activo' : 'Inactivo' }}</span></td>
              <td class="right"><button class="btn btn-sm" type="button" (click)="alternarItem(i)">{{ i.activo ? 'Desactivar' : 'Activar' }}</button></td>
            </tr>
          }
        </tbody>
      </table>
      <form class="row nueva" #fi="ngForm" (ngSubmit)="crearItem(); fi.resetForm()">
        <input name="codigo" [(ngModel)]="item.codigo" placeholder="Código" required aria-label="Código" />
        <input name="nombre" [(ngModel)]="item.nombre" placeholder="Nombre" required aria-label="Nombre" />
        @if (tipo() === 'MUNICIPIO') {
          <select name="padre" [(ngModel)]="item.padreId" required aria-label="Departamento">
            @for (d of departamentos(); track d.id) {<option [ngValue]="d.id">{{ d.nombre }}</option>}
          </select>
        }
        <button class="btn btn-primary btn-sm" type="submit" [disabled]="fi.invalid">+ Agregar</button>
      </form>
    </section>
  `,
  styles: `.nueva { margin-top: 1rem; } .nueva input, .nueva select { max-width: 220px; }`,
})
export class CatalogosComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly tipos = TIPOS;
  protected readonly tipo = signal('MUNICIPIO');
  protected readonly especies = signal<Especie[]>([]);
  protected readonly items = signal<CatalogoItem[]>([]);
  protected readonly itemsTipo = computed(() => this.items().filter((i) => i.tipo === this.tipo()));
  protected readonly departamentos = computed(() => this.items().filter((i) => i.tipo === 'DEPARTAMENTO'));
  protected especie = { codigo: '', nombre: '', nombreCientifico: '' };
  protected item = { codigo: '', nombre: '', padreId: null as number | null };

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    const [especies, items] = await Promise.all([
      this.api.get<Especie[]>('/catalogos/especies', { todas: true }),
      this.api.get<CatalogoItem[]>('/catalogos/items', { todos: true }),
    ]);
    this.especies.set(especies);
    this.items.set(items);
  }

  async alternarEspecie(e: Especie) {
    await this.ejecutar(() => this.api.patch(`/catalogos/especies/${e.id}`, { activa: !e.activa }));
  }

  async crearEspecie() {
    await this.ejecutar(() => this.api.post('/catalogos/especies', { ...this.especie, codigo: this.especie.codigo.toUpperCase(), activa: false }));
  }

  async alternarItem(i: CatalogoItem) {
    await this.ejecutar(() => this.api.patch(`/catalogos/items/${i.id}`, { activo: !i.activo }));
  }

  async crearItem() {
    await this.ejecutar(() =>
      this.api.post('/catalogos/items', { tipo: this.tipo(), codigo: this.item.codigo, nombre: this.item.nombre, padreId: this.item.padreId ?? undefined }),
    );
  }

  private async ejecutar(accion: () => Promise<unknown>) {
    try {
      await accion();
      this.toast.ok('Catálogo actualizado');
      await this.cargar();
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
