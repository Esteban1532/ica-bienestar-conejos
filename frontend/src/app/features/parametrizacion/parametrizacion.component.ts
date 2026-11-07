import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Checklist, Criterio, Dimension, Especie, Opcion, Pregunta, TipoRespuesta } from '../../core/models';
import { ToastService } from '../../core/toast.service';

const TIPOS: { valor: TipoRespuesta; texto: string }[] = [
  { valor: 'SI_NO', texto: 'Sí / No' },
  { valor: 'UNICA', texto: 'Selección única' },
  { valor: 'MULTIPLE', texto: 'Selección múltiple' },
  { valor: 'ESCALA', texto: 'Escala' },
  { valor: 'NUMERICA', texto: 'Numérica' },
  { valor: 'TEXTO', texto: 'Texto' },
  { valor: 'EVIDENCIA', texto: 'Carga de evidencia' },
];

type PreguntaEditable = Omit<Pregunta, 'id' | 'opciones' | 'config'> & {
  id?: number;
  opciones: Opcion[];
  config: { min?: number; max?: number; optimoMin?: number; optimoMax?: number; unidad?: string; estricto?: boolean };
};

/**
 * RF09-RF12 / RNF17 / RNF28 - Parametrización de listas de chequeo por especie:
 * dimensiones, criterios, preguntas, tipos de respuesta y ponderaciones, con versiones.
 */
@Component({
  selector: 'app-parametrizacion',
  imports: [FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1>Parametrización de listas de chequeo</h1>
        <p>Defina dimensiones, criterios, preguntas, tipos de respuesta y ponderaciones por especie.</p>
      </div>
    </div>

    <div class="card row" style="margin-bottom:1rem">
      <div class="field">
        <label for="esp">Especie</label>
        <select id="esp" [(ngModel)]="especieId" (ngModelChange)="cargarVersiones()">
          @for (e of especies(); track e.id) {<option [ngValue]="e.id">{{ e.nombre }}{{ e.activa ? '' : ' (inactiva)' }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="ver">Versión</label>
        <select id="ver" [(ngModel)]="checklistId" (ngModelChange)="cargarChecklist()">
          @for (v of versiones(); track v.id) {<option [ngValue]="v.id">v{{ v.version }} {{ v.activa ? '· vigente' : '' }}</option>}
        </select>
      </div>
      <span class="spacer"></span>
      @if (checklist(); as c) {
        <button class="btn" type="button" (click)="clonar()">⧉ Nueva versión (clonar)</button>
        @if (!c.activa) {<button class="btn btn-primary" type="button" (click)="activar()">Publicar como vigente</button>}
      } @else {
        <button class="btn btn-primary" type="button" (click)="crearChecklist()">+ Crear lista de chequeo</button>
      }
    </div>

    @if (checklist(); as c) {
      <div class="card stack">
        <div class="form-grid">
          <div class="field full"><label for="cn">Nombre</label><input id="cn" [(ngModel)]="c.nombre" /></div>
          <div class="field full"><label for="cf">Fuente / manual de referencia</label><textarea id="cf" rows="2" [(ngModel)]="c.fuente"></textarea></div>
          <div class="field"><label for="cu">Puntaje mínimo para certificar</label><input id="cu" type="number" min="0" max="100" [(ngModel)]="c.umbralCertificacion" /></div>
        </div>
        <div class="row">
          <span class="badge" [class.badge-ok]="c.activa">{{ c.activa ? 'Versión vigente' : 'Borrador de versión' }}</span>
          <span class="muted small">Las versiones con evaluaciones no se pueden modificar: clónelas.</span>
          <span class="spacer"></span>
          <button class="btn btn-sm" type="button" (click)="guardarCabecera()">Guardar datos generales</button>
        </div>
      </div>

      @for (d of c.dimensiones; track d.id; let i = $index) {
        <section class="card dimension">
          <div class="row encabezado">
            <span class="num">{{ i + 1 }}</span>
            <input class="titulo" [(ngModel)]="d.nombre" aria-label="Nombre de la dimensión" />
            <label class="small">Peso <input class="peso" type="number" min="0" step="0.1" [(ngModel)]="d.peso" /></label>
            <button class="btn btn-sm" type="button" (click)="guardarDimension(d)">Guardar</button>
            <button class="btn btn-sm btn-danger" type="button" (click)="eliminar('dimensiones', d.id)">Eliminar</button>
          </div>
          <input class="desc" [(ngModel)]="d.descripcion" placeholder="Descripción de la dimensión" aria-label="Descripción" />

          @for (cr of d.criterios; track cr.id) {
            <div class="criterio">
              <div class="row">
                <strong>Criterio:</strong>
                <input class="grow" [(ngModel)]="cr.nombre" aria-label="Nombre del criterio" />
                <label class="small">Peso <input class="peso" type="number" min="0" step="0.1" [(ngModel)]="cr.peso" /></label>
                <button class="btn btn-sm" type="button" (click)="guardarCriterio(cr)">Guardar</button>
                <button class="btn btn-sm btn-danger" type="button" (click)="eliminar('criterios', cr.id)">✕</button>
              </div>
              <table class="table preguntas">
                <thead><tr><th>Cód.</th><th>Pregunta / indicador</th><th>Tipo</th><th>Peso</th><th></th></tr></thead>
                <tbody>
                  @for (p of cr.preguntas; track p.id) {
                    <tr>
                      <td>{{ p.codigo }}</td>
                      <td>
                        {{ p.enunciado }}
                        @if (p.critica) {<span class="badge badge-danger">Crítica</span>}
                        @if (!p.obligatoria) {<span class="badge">Opcional</span>}
                        @if (p.referenciaTecnica) {<span class="badge">Ref. técnica</span>}
                        @if (p.numeralNorma) {<span class="badge badge-norma">Num. {{ p.numeralNorma }}</span>}
                      </td>
                      <td>{{ nombreTipo(p.tipo) }}</td>
                      <td>{{ p.peso }}</td>
                      <td class="right">
                        <button class="btn btn-sm" type="button" (click)="editarPregunta(p, cr)">Editar</button>
                        <button class="btn btn-sm btn-danger" type="button" (click)="eliminar('preguntas', p.id)" aria-label="Eliminar pregunta">✕</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              <button class="btn btn-sm" type="button" (click)="editarPregunta(null, cr)">+ Pregunta</button>
            </div>
          }
          <button class="btn btn-sm" type="button" (click)="agregarCriterio(d)">+ Criterio</button>
        </section>
      }
      <button class="btn" type="button" style="margin-top:1rem" (click)="agregarDimension()">+ Dimensión / sección</button>
    }

    @if (edicion(); as p) {
      <div class="modal-fondo" (click)="edicion.set(null)"></div>
      <div class="modal card" role="dialog" aria-modal="true" aria-labelledby="titulo-preg">
        <h2 id="titulo-preg">{{ p.id ? 'Editar pregunta' : 'Nueva pregunta' }}</h2>
        <div class="form-grid">
          <div class="field"><label for="pc">Código</label><input id="pc" [(ngModel)]="p.codigo" /></div>
          <div class="field">
            <label for="pt">Tipo de respuesta</label>
            <select id="pt" [(ngModel)]="p.tipo">@for (t of tipos; track t.valor) {<option [value]="t.valor">{{ t.texto }}</option>}</select>
          </div>
          <div class="field"><label for="pp">Peso</label><input id="pp" type="number" min="0" step="0.1" [(ngModel)]="p.peso" /></div>
          <div class="field"><label for="pn">Numeral de la norma</label><input id="pn" [(ngModel)]="p.numeralNorma" placeholder="Ej.: 8 f" /></div>
          <div class="field full"><label for="pe">Enunciado *</label><textarea id="pe" rows="2" [(ngModel)]="p.enunciado"></textarea></div>
          <div class="field full"><label for="pa">Ayuda para el evaluador</label><input id="pa" [(ngModel)]="p.ayuda" /></div>

          @if (p.tipo === 'UNICA' || p.tipo === 'MULTIPLE') {
            <div class="field full">
              <label>Opciones (puntaje entre 0 y 1)</label>
              @for (o of p.opciones; track $index; let j = $index) {
                <div class="row opcion">
                  <input [(ngModel)]="o.valor" placeholder="Valor" aria-label="Valor" />
                  <input class="grow" [(ngModel)]="o.etiqueta" placeholder="Etiqueta" aria-label="Etiqueta" />
                  <input class="peso" type="number" min="0" max="1" step="0.05" [(ngModel)]="o.puntaje" aria-label="Puntaje" />
                  <button class="btn btn-sm btn-danger" type="button" (click)="p.opciones.splice(j, 1)" aria-label="Quitar opción">✕</button>
                </div>
              }
              <button class="btn btn-sm" type="button" (click)="p.opciones.push({ valor: '', etiqueta: '', puntaje: 0 })">+ Opción</button>
            </div>
          }
          @if (p.tipo === 'ESCALA') {
            <div class="field"><label for="emin">Mínimo</label><input id="emin" type="number" [(ngModel)]="p.config.min" /></div>
            <div class="field"><label for="emax">Máximo</label><input id="emax" type="number" [(ngModel)]="p.config.max" /></div>
          }
          @if (p.tipo === 'NUMERICA') {
            <div class="field"><label for="omin">Óptimo mínimo</label><input id="omin" type="number" [(ngModel)]="p.config.optimoMin" /></div>
            <div class="field"><label for="omax">Óptimo máximo</label><input id="omax" type="number" [(ngModel)]="p.config.optimoMax" /></div>
            <div class="field"><label for="un">Unidad</label><input id="un" [(ngModel)]="p.config.unidad" /></div>
            <label class="check"><input type="checkbox" [(ngModel)]="p.config.estricto" /> Valor normativo estricto (fuera del rango puntúa 0)</label>
          }
          <div class="field full"><label for="pr">Recomendación base (si se incumple)</label><textarea id="pr" rows="2" [(ngModel)]="p.recomendacion"></textarea></div>
          <label class="check"><input type="checkbox" [(ngModel)]="p.obligatoria" /> Obligatoria</label>
          <label class="check"><input type="checkbox" [(ngModel)]="p.critica" /> Crítica (genera alerta)</label>
          <label class="check" title="La norma no fija el valor: se muestra en el diagnóstico pero no afecta el puntaje">
            <input type="checkbox" [(ngModel)]="p.referenciaTecnica" (ngModelChange)="alCambiarReferencia(p, $event)" /> Referencia técnica (sin respaldo normativo)
          </label>
        </div>
        <div class="row" style="margin-top:1rem">
          <span class="spacer"></span>
          <button class="btn" type="button" (click)="edicion.set(null)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardarPregunta()" [disabled]="!p.enunciado">Guardar pregunta</button>
        </div>
      </div>
    }
  `,
  styles: `
    .dimension { margin-top: 1rem; }
    .encabezado { margin-bottom: .5rem; }
    .num { width: 30px; height: 30px; border-radius: 50%; background: var(--primary); color: #fff; display: grid; place-items: center; font-weight: 700; }
    .titulo { flex: 1; font-weight: 700; font-size: 1.05rem; min-width: 200px; }
    .desc { margin-bottom: .75rem; }
    .peso { width: 80px; display: inline-block; }
    .badge-norma { background: #e8f0fb; color: #1f4e79; }
    .grow { flex: 1; min-width: 180px; }
    .criterio { border-left: 3px solid var(--primary-soft); padding: .6rem 0 .6rem .9rem; margin-bottom: .75rem; }
    .preguntas { margin: .5rem 0; font-size: .9rem; }
    .modal-fondo { position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 80; }
    .modal { position: fixed; z-index: 90; top: 5vh; left: 50%; transform: translateX(-50%); width: min(760px, calc(100vw - 2rem)); max-height: 90vh; overflow: auto; }
    .opcion { margin-bottom: .35rem; flex-wrap: nowrap; }
    .opcion input:first-child { width: 110px; }
  `,
})
export class ParametrizacionComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly tipos = TIPOS;
  protected readonly especies = signal<Especie[]>([]);
  protected readonly versiones = signal<Checklist[]>([]);
  protected readonly checklist = signal<Checklist | null>(null);
  protected readonly edicion = signal<PreguntaEditable | null>(null);
  protected especieId: number | null = null;
  protected checklistId: number | null = null;
  private criterioEdicion: Criterio | null = null;

  async ngOnInit() {
    this.especies.set(await this.api.get<Especie[]>('/catalogos/especies', { todas: true }));
    this.especieId = this.especies().find((e) => e.activa)?.id ?? this.especies()[0]?.id ?? null;
    await this.cargarVersiones();
  }

  async cargarVersiones(seleccionar?: number) {
    this.versiones.set(await this.api.get<Checklist[]>('/checklists', { especieId: this.especieId }));
    this.checklistId = seleccionar ?? this.versiones().find((v) => v.activa)?.id ?? this.versiones()[0]?.id ?? null;
    await this.cargarChecklist();
  }

  async cargarChecklist() {
    this.checklist.set(this.checklistId ? await this.api.get<Checklist>(`/checklists/${this.checklistId}`) : null);
  }

  protected nombreTipo(t: TipoRespuesta) {
    return TIPOS.find((x) => x.valor === t)?.texto ?? t;
  }

  async crearChecklist() {
    const especie = this.especies().find((e) => e.id === this.especieId);
    await this.ejecutar(async () => {
      const c = await this.api.post<Checklist>('/checklists', { especieId: this.especieId, nombre: `Lista de chequeo de bienestar animal - ${especie?.nombre}` });
      await this.cargarVersiones(c.id);
    }, 'Lista de chequeo creada');
  }

  async guardarCabecera() {
    const c = this.checklist()!;
    await this.ejecutar(
      () => this.api.patch(`/checklists/${c.id}`, { nombre: c.nombre, fuente: c.fuente ?? undefined, umbralCertificacion: Number(c.umbralCertificacion) }),
      'Datos generales guardados',
    );
  }

  async clonar() {
    await this.ejecutar(async () => {
      const c = await this.api.post<Checklist>(`/checklists/${this.checklistId}/clonar`);
      await this.cargarVersiones(c.id);
    }, 'Nueva versión creada. Edítela y publíquela cuando esté lista.');
  }

  async activar() {
    if (!confirm('Las nuevas evaluaciones usarán esta versión. ¿Publicar?')) return;
    await this.ejecutar(async () => {
      await this.api.post(`/checklists/${this.checklistId}/activar`);
      await this.cargarVersiones(this.checklistId!);
    }, 'Versión publicada como vigente');
  }

  async agregarDimension() {
    const nombre = prompt('Nombre de la dimensión / sección:');
    if (!nombre) return;
    const orden = (this.checklist()?.dimensiones.length ?? 0) + 1;
    await this.ejecutar(() => this.api.post(`/checklists/${this.checklistId}/dimensiones`, { nombre, orden, peso: 1 }), 'Dimensión agregada', true);
  }

  async guardarDimension(d: Dimension) {
    await this.ejecutar(
      () => this.api.patch(`/checklists/dimensiones/${d.id}`, { nombre: d.nombre, descripcion: d.descripcion ?? undefined, peso: Number(d.peso) }),
      'Dimensión guardada',
    );
  }

  async agregarCriterio(d: Dimension) {
    const nombre = prompt('Nombre del criterio:');
    if (!nombre) return;
    await this.ejecutar(() => this.api.post(`/checklists/dimensiones/${d.id}/criterios`, { nombre, orden: d.criterios.length + 1, peso: 1 }), 'Criterio agregado', true);
  }

  async guardarCriterio(c: Criterio) {
    await this.ejecutar(() => this.api.patch(`/checklists/criterios/${c.id}`, { nombre: c.nombre, peso: Number(c.peso) }), 'Criterio guardado');
  }

  async eliminar(tipo: 'dimensiones' | 'criterios' | 'preguntas', id: number) {
    if (!confirm('¿Eliminar este elemento y todo su contenido?')) return;
    await this.ejecutar(() => this.api.delete(`/checklists/${tipo}/${id}`), 'Elemento eliminado', true);
  }

  protected editarPregunta(p: Pregunta | null, criterio: Criterio) {
    this.criterioEdicion = criterio;
    this.edicion.set(
      p
        ? { ...structuredClone(p), opciones: structuredClone(p.opciones ?? []), config: { ...(p.config ?? {}) } }
        : {
            codigo: '',
            enunciado: '',
            ayuda: '',
            tipo: 'SI_NO',
            opciones: [],
            config: {},
            peso: 1,
            obligatoria: true,
            critica: false,
            recomendacion: '',
            numeralNorma: '',
            referenciaTecnica: false,
            orden: criterio.preguntas.length + 1,
          },
    );
  }

  /** HU-03 - Una referencia técnica no puntúa: se sugiere peso 0. */
  protected alCambiarReferencia(p: PreguntaEditable, valor: boolean) {
    if (valor) p.peso = 0;
  }

  async guardarPregunta() {
    const p = this.edicion()!;
    const usaOpciones = p.tipo === 'UNICA' || p.tipo === 'MULTIPLE';
    const config = Object.fromEntries(Object.entries(p.config).filter(([, v]) => v !== null && v !== undefined && v !== ''));
    const cuerpo = {
      codigo: p.codigo || undefined,
      enunciado: p.enunciado,
      ayuda: p.ayuda || undefined,
      tipo: p.tipo,
      opciones: usaOpciones ? p.opciones.map((o) => ({ ...o, puntaje: Number(o.puntaje) })) : undefined,
      config: Object.keys(config).length ? config : undefined,
      peso: Number(p.peso),
      obligatoria: p.obligatoria,
      critica: p.critica,
      recomendacion: p.recomendacion || undefined,
      numeralNorma: p.numeralNorma || undefined,
      referenciaTecnica: !!p.referenciaTecnica,
      orden: p.orden,
    };
    await this.ejecutar(async () => {
      if (p.id) await this.api.patch(`/checklists/preguntas/${p.id}`, cuerpo);
      else await this.api.post(`/checklists/criterios/${this.criterioEdicion!.id}/preguntas`, cuerpo);
      this.edicion.set(null);
    }, 'Pregunta guardada', true);
  }

  private async ejecutar(accion: () => Promise<unknown>, exito: string, recargar = false) {
    try {
      await accion();
      if (recargar) await this.cargarChecklist();
      this.toast.ok(exito);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
