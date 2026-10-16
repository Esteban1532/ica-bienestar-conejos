import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CatalogoItem, Especie, Finca } from '../../core/models';
import { ToastService } from '../../core/toast.service';

interface FilaInventario {
  especieId: number | null;
  categoria: string;
  rangoEdad: string;
  cantidad: number;
}

/** RF05-RF08 - Registro y edición de finca, ubicación, especies e inventario. */
@Component({
  selector: 'app-finca-form',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>{{ id() ? 'Editar finca' : 'Registrar finca' }}</h1>
        <p>Los campos marcados con * son obligatorios.</p>
      </div>
    </div>

    <form #f="ngForm" (ngSubmit)="guardar()" class="stack">
      <section class="card">
        <h2>Información básica</h2>
        <div class="form-grid">
          <div class="field"><label for="nombre">Nombre de la finca *</label><input id="nombre" name="nombre" [(ngModel)]="m.nombre" required minlength="3" /></div>
          <div class="field"><label for="reg">Registro ICA</label><input id="reg" name="reg" [(ngModel)]="m.registroIca" /></div>
          <div class="field"><label for="prop">Propietario *</label><input id="prop" name="prop" [(ngModel)]="m.propietario" required minlength="3" /></div>
          <div class="field"><label for="doc">Documento del propietario</label><input id="doc" name="doc" [(ngModel)]="m.documentoPropietario" /></div>
          <div class="field"><label for="tel">Teléfono</label><input id="tel" name="tel" type="tel" [(ngModel)]="m.telefono" /></div>
          <div class="field">
            <label for="mail">Correo</label><input id="mail" name="mail" type="email" email [(ngModel)]="m.email" />
            <span class="hint">Se usa para enviar el certificado.</span>
          </div>
          <div class="field">
            <label for="tp">Tipo de productor</label>
            <select id="tp" name="tp" [(ngModel)]="m.tipoProductorId">
              <option [ngValue]="null">—</option>
              @for (i of tiposProductor(); track i.id) {<option [ngValue]="i.id">{{ i.nombre }}</option>}
            </select>
          </div>
          <div class="field">
            <label for="sp">Sistema productivo</label>
            <select id="sp" name="sp" [(ngModel)]="m.sistemaProductivoId">
              <option [ngValue]="null">—</option>
              @for (i of sistemas(); track i.id) {<option [ngValue]="i.id">{{ i.nombre }}</option>}
            </select>
          </div>
          <div class="field"><label for="area">Área (ha)</label><input id="area" name="area" type="number" min="0" step="0.01" [(ngModel)]="m.areaHectareas" /></div>
        </div>
      </section>

      <section class="card">
        <h2>Ubicación</h2>
        <div class="form-grid">
          <div class="field">
            <label for="dep">Departamento</label>
            <select id="dep" name="dep" [(ngModel)]="m.departamentoId" (ngModelChange)="m.municipioId = null">
              <option [ngValue]="null">—</option>
              @for (d of departamentos(); track d.id) {<option [ngValue]="d.id">{{ d.nombre }}</option>}
            </select>
          </div>
          <div class="field">
            <label for="mun">Municipio</label>
            <select id="mun" name="mun" [(ngModel)]="m.municipioId" [disabled]="!m.departamentoId">
              <option [ngValue]="null">—</option>
              @for (x of municipiosDe(m.departamentoId); track x.id) {<option [ngValue]="x.id">{{ x.nombre }}</option>}
            </select>
          </div>
          <div class="field"><label for="ver">Vereda</label><input id="ver" name="ver" [(ngModel)]="m.vereda" /></div>
          <div class="field"><label for="dir">Dirección</label><input id="dir" name="dir" [(ngModel)]="m.direccion" /></div>
          <div class="field"><label for="lat">Latitud (opcional)</label><input id="lat" name="lat" type="number" step="any" min="-90" max="90" [(ngModel)]="m.latitud" /></div>
          <div class="field"><label for="lon">Longitud (opcional)</label><input id="lon" name="lon" type="number" step="any" min="-180" max="180" [(ngModel)]="m.longitud" /></div>
        </div>
        <button type="button" class="btn btn-sm" style="margin-top:.75rem" (click)="usarUbicacion()">📍 Usar mi ubicación actual</button>
      </section>

      <section class="card">
        <h2>Especies e inventario animal</h2>
        <fieldset class="especies">
          <legend class="small muted">Especies presentes en la finca *</legend>
          @for (e of especies(); track e.id) {
            <label class="check"><input type="checkbox" [checked]="m.especieIds.includes(e.id)" (change)="toggleEspecie(e.id)" /> {{ e.nombre }}</label>
          }
        </fieldset>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Especie</th><th>Categoría / grupo etario</th><th>Rango de edad</th><th>Cantidad</th><th></th></tr></thead>
            <tbody>
              @for (fila of inventario(); track $index; let i = $index) {
                <tr>
                  <td>
                    <select [name]="'ie' + i" [(ngModel)]="fila.especieId" required aria-label="Especie">
                      @for (e of especiesSeleccionadas(); track e.id) {<option [ngValue]="e.id">{{ e.nombre }}</option>}
                    </select>
                  </td>
                  <td>
                    <input [name]="'ic' + i" [(ngModel)]="fila.categoria" required list="categorias" aria-label="Categoría" />
                  </td>
                  <td><input [name]="'ir' + i" [(ngModel)]="fila.rangoEdad" placeholder="Ej. 0-30 días" aria-label="Rango de edad" /></td>
                  <td><input [name]="'iq' + i" type="number" min="0" [(ngModel)]="fila.cantidad" required aria-label="Cantidad" /></td>
                  <td><button type="button" class="btn btn-sm btn-danger" (click)="quitarFila(i)" aria-label="Quitar fila">✕</button></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="muted small">Sin registros de inventario.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <datalist id="categorias">
          @for (c of categorias(); track c.id) {<option [value]="c.nombre"></option>}
        </datalist>
        <button type="button" class="btn btn-sm" style="margin-top:.6rem" (click)="agregarFila()" [disabled]="!m.especieIds.length">+ Agregar categoría</button>
        <p class="small muted">Total de animales: <strong>{{ totalAnimales() }}</strong></p>
      </section>

      <div class="row">
        <a class="btn" [routerLink]="id() ? ['/fincas', id()] : '/fincas'">Cancelar</a>
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit" [disabled]="f.invalid || !m.especieIds.length || guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar finca' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .especies { border: none; padding: 0; margin: 0 0 1rem; display: flex; gap: 1.25rem; flex-wrap: wrap; }
    .especies legend { margin-bottom: .4rem; }
    td input, td select { min-width: 110px; }
  `,
})
export class FincaFormComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly id = input<string>();
  protected readonly guardando = signal(false);
  protected readonly especies = signal<Especie[]>([]);
  protected readonly catalogo = signal<CatalogoItem[]>([]);
  protected readonly inventario = signal<FilaInventario[]>([]);

  protected m = {
    nombre: '',
    registroIca: '',
    propietario: '',
    documentoPropietario: '',
    telefono: '',
    email: '',
    departamentoId: null as number | null,
    municipioId: null as number | null,
    vereda: '',
    direccion: '',
    latitud: null as number | null,
    longitud: null as number | null,
    areaHectareas: null as number | null,
    tipoProductorId: null as number | null,
    sistemaProductivoId: null as number | null,
    especieIds: [] as number[],
  };

  protected readonly departamentos = computed(() => this.catalogo().filter((i) => i.tipo === 'DEPARTAMENTO'));
  protected readonly tiposProductor = computed(() => this.catalogo().filter((i) => i.tipo === 'TIPO_PRODUCTOR'));
  protected readonly sistemas = computed(() => this.catalogo().filter((i) => i.tipo === 'SISTEMA_PRODUCTIVO'));
  protected readonly categorias = computed(() => this.catalogo().filter((i) => i.tipo === 'CATEGORIA_ANIMAL'));
  protected readonly totalAnimales = computed(() => this.inventario().reduce((a, f) => a + (Number(f.cantidad) || 0), 0));
  protected readonly especiesSeleccionadas = signal<Especie[]>([]);

  async ngOnInit() {
    const [especies, catalogo] = await Promise.all([
      this.api.get<Especie[]>('/catalogos/especies'),
      this.api.get<CatalogoItem[]>('/catalogos/items'),
    ]);
    this.especies.set(especies);
    this.catalogo.set(catalogo);
    if (this.id()) await this.cargar(Number(this.id()));
    this.actualizarEspecies();
  }

  protected municipiosDe(departamentoId: number | null) {
    return this.catalogo().filter((i) => i.tipo === 'MUNICIPIO' && i.padre?.id === departamentoId);
  }

  protected toggleEspecie(id: number) {
    const ids = this.m.especieIds;
    this.m.especieIds = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    this.inventario.update((l) => l.filter((f) => f.especieId === null || this.m.especieIds.includes(f.especieId)));
    this.actualizarEspecies();
  }

  protected agregarFila() {
    this.inventario.update((l) => [...l, { especieId: this.m.especieIds[0], categoria: '', rangoEdad: '', cantidad: 0 }]);
  }

  protected quitarFila(i: number) {
    this.inventario.update((l) => l.filter((_, j) => j !== i));
  }

  protected usarUbicacion() {
    if (!navigator.geolocation) return this.toast.error('El navegador no permite obtener la ubicación');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        this.m.latitud = Number(p.coords.latitude.toFixed(6));
        this.m.longitud = Number(p.coords.longitude.toFixed(6));
        this.toast.ok('Coordenadas actualizadas');
      },
      () => this.toast.error('No fue posible obtener la ubicación'),
    );
  }

  async guardar() {
    this.guardando.set(true);
    const cuerpo = {
      ...this.m,
      latitud: this.m.latitud ?? undefined,
      longitud: this.m.longitud ?? undefined,
      areaHectareas: this.m.areaHectareas ?? undefined,
      email: this.m.email || undefined,
      inventario: this.inventario().map((f) => ({ ...f, cantidad: Number(f.cantidad) })),
    };
    try {
      const finca = this.id()
        ? await this.api.patch<Finca>(`/fincas/${this.id()}`, cuerpo)
        : await this.api.post<Finca>('/fincas', cuerpo);
      this.toast.ok('Finca guardada correctamente');
      this.router.navigate(['/fincas', finca.id]);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.guardando.set(false);
    }
  }

  private actualizarEspecies() {
    this.especiesSeleccionadas.set(this.especies().filter((e) => this.m.especieIds.includes(e.id)));
  }

  private async cargar(id: number) {
    const f = await this.api.get<Finca>(`/fincas/${id}`);
    this.m = {
      nombre: f.nombre,
      registroIca: f.registroIca ?? '',
      propietario: f.propietario,
      documentoPropietario: f.documentoPropietario ?? '',
      telefono: f.telefono ?? '',
      email: f.email ?? '',
      departamentoId: f.departamento?.id ?? null,
      municipioId: f.municipio?.id ?? null,
      vereda: f.vereda ?? '',
      direccion: f.direccion ?? '',
      latitud: f.latitud ?? null,
      longitud: f.longitud ?? null,
      areaHectareas: f.areaHectareas ?? null,
      tipoProductorId: f.tipoProductor?.id ?? null,
      sistemaProductivoId: f.sistemaProductivo?.id ?? null,
      especieIds: f.especies.map((e) => e.id),
    };
    this.inventario.set(
      (f.inventario ?? []).map((i) => ({ especieId: i.especie.id, categoria: i.categoria, rangoEdad: i.rangoEdad ?? '', cantidad: i.cantidad })),
    );
  }
}
