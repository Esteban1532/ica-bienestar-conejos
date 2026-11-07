import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Dimension, EstadoAnalisis, Evaluacion, Evidencia, Pregunta } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadgeComponent } from '../../shared/badges.component';
import { PreguntaInputComponent } from '../../shared/pregunta-input.component';
import { AnalisisFotoComponent } from './analisis-foto.component';

interface EstadoRespuesta {
  valor: unknown;
  observacion: string;
}

const AUTOGUARDADO_MS = 60_000;

/**
 * RF15-RF19 - Diligenciamiento secuencial de la evaluación por secciones (dimensiones),
 * con guardado parcial, observaciones, evidencias y validación de obligatorios.
 */
@Component({
  selector: 'app-evaluacion-form',
  imports: [FormsModule, RouterLink, DatePipe, EstadoBadgeComponent, PreguntaInputComponent, AnalisisFotoComponent],
  template: `
    @if (ev(); as e) {
      <div class="page-header">
        <div>
          <h1>Evaluación #{{ e.id }} · {{ e.finca.nombre }}</h1>
          <p>
            {{ e.especie.nombre }} · Visita {{ e.fechaVisita | date: 'mediumDate' }} · <app-estado-badge [estado]="e.estado" />
            @if (ultimoGuardado()) { · <span class="small">Guardado {{ ultimoGuardado() | date: 'short' }}</span> }
          </p>
        </div>
        <div class="actions">
          <button class="btn" type="button" (click)="guardar()" [disabled]="!editable() || guardando()">
            💾 {{ guardando() ? 'Guardando…' : 'Guardar avance' }}
          </button>
        </div>
      </div>

      @if (!editable()) {
        <div class="alert alert-info" style="margin-bottom:1rem">
          Esta evaluación está en estado {{ e.estado }} y es de solo lectura.
          <a [routerLink]="['/evaluaciones', e.id, 'resultados']">Ver resultados</a>
        </div>
      }

      <div class="layout">
        <nav class="pasos card" aria-label="Secciones de la evaluación">
          <div class="progreso" role="progressbar" [attr.aria-valuenow]="progresoTotal()" aria-valuemin="0" aria-valuemax="100">
            <span [style.width.%]="progresoTotal()"></span>
          </div>
          <p class="small muted">{{ progresoTotal() }}% respondido</p>
          <ol>
            @for (d of dimensiones(); track d.id; let i = $index) {
              <li>
                <button type="button" [class.activo]="seccion() === i" (click)="irA(i)">
                  <span class="num">{{ i + 1 }}</span>
                  <span class="txt">{{ d.nombre }}<small>{{ respondidas(d) }}/{{ preguntasDe(d).length }}</small></span>
                </button>
              </li>
            }
            <li>
              <button type="button" [class.activo]="seccion() === dimensiones().length" (click)="irA(dimensiones().length)">
                <span class="num">✓</span><span class="txt">Revisión y cierre</span>
              </button>
            </li>
          </ol>
        </nav>

        <section class="contenido">
          @if (dimensionActual(); as d) {
            <div class="card encabezado-seccion">
              <h2>{{ seccion() + 1 }}. {{ d.nombre }}</h2>
              <p class="muted">{{ d.descripcion }}</p>
            </div>
            @for (c of d.criterios; track c.id) {
              <fieldset class="card criterio">
                <legend>{{ c.nombre }}</legend>
                @for (p of c.preguntas; track p.id) {
                  <div class="pregunta" [class.falta]="faltaIds().has(p.id)">
                    <div class="enunciado">
                      <span class="codigo">{{ p.codigo }}</span>
                      <span>{{ p.enunciado }}@if (p.obligatoria) {<span class="req" aria-label="obligatoria">*</span>}</span>
                      @if (p.critica) {<span class="badge badge-danger" title="Su incumplimiento genera alerta crítica">Crítica</span>}
                      @if (p.referenciaTecnica) {<span class="badge" title="Valor sin respaldo normativo: se informa pero no afecta el puntaje">Ref. técnica</span>}
                      @if (p.numeralNorma) {<span class="badge badge-norma" title="Numeral de la Res. 205 de 2022 / Manual MN-IDP-05">Num. {{ p.numeralNorma }}</span>}
                    </div>
                    @if (p.ayuda) {<p class="hint small muted">{{ p.ayuda }}</p>}

                    @if (p.tipo !== 'EVIDENCIA') {
                      <app-pregunta-input [pregunta]="p" [valor]="r(p.id).valor" (valorChange)="cambiar(p.id, $event)" [soloLectura]="!editable()" />
                    }
                    @if (p.tipo === 'EVIDENCIA' || evidenciasDe(p.id).length || editable()) {
                      <div class="evidencias">
                        @for (x of evidenciasDe(p.id); track x.id) {
                          <span class="chip">📎 {{ x.nombreOriginal }}
                            @if (editable() && esImagen(x) && !x.analisisIa) {
                              <button type="button" class="ia" (click)="analizar(x)" [disabled]="analizando().has(x.id)">{{ analizando().has(x.id) ? 'Analizando…' : '✨ Analizar con IA' }}</button>
                            }
                            @if (editable()) {<button type="button" (click)="eliminarEvidencia(x)" aria-label="Eliminar archivo">✕</button>}
                          </span>
                        }
                        @if (editable()) {
                          @if (p.tipo === 'EVIDENCIA') {
                            <label class="btn btn-sm">⬆ Adjuntar archivo
                              <input type="file" class="sr-only" accept="image/*,application/pdf,video/mp4,video/webm,.docx" (change)="subir($event, p)" />
                            </label>
                          } @else {
                            <label class="btn btn-sm btn-ghost foto" title="Adjunte una foto y la IA sugiere la respuesta">📷 Foto
                              <input type="file" class="sr-only" accept="image/jpeg,image/png,image/webp" (change)="subir($event, p)" />
                            </label>
                          }
                        }
                      </div>
                    }
                    @for (x of analizadasDe(p.id); track x.id) {
                      <app-analisis-foto [evidencia]="x" [editable]="editable()" (decidir)="decidir(x, $event)" />
                    }

                    <details class="obs" [open]="!!r(p.id).observacion">
                      <summary class="small">Observación</summary>
                      <textarea [ngModel]="r(p.id).observacion" (ngModelChange)="cambiarObs(p.id, $event)" [disabled]="!editable()" [attr.aria-label]="'Observación ' + p.codigo" placeholder="Observaciones del evaluador…"></textarea>
                    </details>
                  </div>
                }
              </fieldset>
            }
          } @else {
            <div class="card stack">
              <h2>Revisión y cierre</h2>
              @if (faltantes().length) {
                <div class="alert alert-warn">
                  <strong>Faltan {{ faltantes().length }} preguntas obligatorias:</strong>
                  <ul>
                    @for (f of faltantes(); track f.id) {
                      <li><a href="" (click)="$event.preventDefault(); irAPregunta(f.id)">{{ f.codigo }} · {{ f.enunciado }}</a></li>
                    }
                  </ul>
                </div>
              } @else {
                <div class="alert alert-info">Todas las preguntas obligatorias están respondidas. Puede finalizar la evaluación.</div>
              }
              <div class="field">
                <label for="obs-gen">Observación general de la evaluación</label>
                <textarea id="obs-gen" [(ngModel)]="observacionGeneral" (ngModelChange)="sucio.set(true)" [disabled]="!editable()" rows="4"></textarea>
              </div>
              <div class="field">
                <span class="small muted">Evidencias generales de la visita</span>
                <div class="evidencias">
                  @for (x of evidenciasDe(null); track x.id) {
                    <span class="chip">📎 {{ x.nombreOriginal }}
                      @if (editable() && esImagen(x) && !x.analisisIa) {
                        <button type="button" class="ia" (click)="analizar(x)" [disabled]="analizando().has(x.id)">{{ analizando().has(x.id) ? 'Analizando…' : '✨ Analizar con IA' }}</button>
                      }
                    </span>
                  }
                  @if (editable()) {
                    <label class="btn btn-sm">⬆ Adjuntar archivo
                      <input type="file" class="sr-only" accept="image/*,application/pdf,video/mp4,video/webm,.docx" (change)="subir($event, null)" />
                    </label>
                  }
                </div>
              </div>
              @for (x of analizadasDe(null); track x.id) {
                <app-analisis-foto [evidencia]="x" [editable]="editable()" (decidir)="decidir(x, $event)" (irA)="irACodigo($event)" />
              }
              @if (editable()) {
                <p class="small muted">Al finalizar se calcularán los puntajes, el diagnóstico y las recomendaciones. La evaluación quedará bloqueada para edición.</p>
                <button class="btn btn-accent" type="button" (click)="finalizar()" [disabled]="faltantes().length > 0 || finalizando()">
                  {{ finalizando() ? 'Calculando resultados…' : 'Finalizar evaluación' }}
                </button>
              }
            </div>
          }

          <div class="row navegacion">
            <button class="btn" type="button" (click)="irA(seccion() - 1)" [disabled]="seccion() === 0">← Anterior</button>
            <span class="spacer"></span>
            @if (seccion() < dimensiones().length) {
              <button class="btn btn-primary" type="button" (click)="irA(seccion() + 1)">Guardar y continuar →</button>
            }
          </div>
        </section>
      </div>
    } @else {
      <p class="empty">Cargando evaluación…</p>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 260px 1fr; gap: 1rem; align-items: start; }
    .pasos { position: sticky; top: 72px; padding: 1rem .75rem; }
    .pasos ol { list-style: none; margin: .5rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
    .pasos button { display: flex; gap: .6rem; align-items: center; width: 100%; text-align: left; background: none; border: none; padding: .5rem; border-radius: 8px; cursor: pointer; font: inherit; }
    .pasos button:hover { background: #f1f5f1; }
    .pasos button.activo { background: var(--primary-soft); font-weight: 700; color: var(--primary-dark); }
    .num { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--primary); color: #fff; font-size: .8rem; flex-shrink: 0; }
    .txt small { display: block; color: var(--muted); font-weight: 400; font-size: .75rem; }
    .progreso { height: 8px; background: #e6ece6; border-radius: 99px; overflow: hidden; }
    .progreso span { display: block; height: 100%; background: var(--ok); transition: width .3s; }
    .contenido > * + * { margin-top: 1rem; }
    .criterio { border: 1px solid var(--border); }
    .criterio legend { font-weight: 700; padding: 0 .4rem; color: var(--primary-dark); }
    .pregunta { padding: .9rem 0; border-bottom: 1px dashed var(--border); }
    .pregunta:last-child { border-bottom: none; }
    .pregunta.falta { background: var(--accent-soft); margin: 0 -.6rem; padding: .9rem .6rem; border-radius: 8px; }
    .enunciado { display: flex; gap: .5rem; align-items: baseline; font-weight: 600; margin-bottom: .5rem; flex-wrap: wrap; }
    .codigo { color: var(--muted); font-size: .8rem; min-width: 1.8rem; }
    .badge-norma { background: #e8f0fb; color: #1f4e79; white-space: nowrap; }
    .req { color: var(--danger); margin-left: .15rem; }
    .hint { margin: -.3rem 0 .5rem; }
    .obs { margin-top: .5rem; }
    .obs summary { cursor: pointer; color: var(--muted); }
    .obs textarea { margin-top: .35rem; }
    .evidencias { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .chip { display: inline-flex; align-items: center; gap: .3rem; background: #eef2ee; border-radius: 999px; padding: .2rem .6rem; font-size: .85rem; }
    .chip button { border: none; background: none; cursor: pointer; color: var(--danger); }
    .chip button.ia { color: var(--primary); font-weight: 600; font-size: .8rem; }
    .chip button.ia:disabled { color: var(--muted); cursor: wait; }
    .evidencias { margin-top: .4rem; }
    .foto { font-size: .8rem; }
    .navegacion { margin-top: 1rem; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .pasos { position: static; } }
  `,
})
export class EvaluacionFormComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();
  protected readonly ev = signal<Evaluacion | null>(null);
  protected readonly seccion = signal(0);
  protected readonly respuestas = signal<Record<number, EstadoRespuesta>>({});
  protected readonly evidencias = signal<Evidencia[]>([]);
  /** Paso 4 - Fotos que se están analizando con IA. */
  protected readonly analizando = signal<Set<number>>(new Set());
  protected readonly ultimoGuardado = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly finalizando = signal(false);
  protected readonly sucio = signal(false);
  protected observacionGeneral = '';
  private readonly cambiadas = new Set<number>();
  private temporizador?: ReturnType<typeof setInterval>;

  protected readonly dimensiones = computed<Dimension[]>(() => this.ev()?.checklist?.dimensiones ?? []);
  protected readonly dimensionActual = computed(() => this.dimensiones()[this.seccion()] ?? null);
  protected readonly todas = computed(() => this.dimensiones().flatMap((d) => this.preguntasDe(d)));
  protected readonly editable = computed(
    () => ['BORRADOR', 'EN_PROCESO'].includes(this.ev()?.estado ?? '') && this.auth.puedeEditar(),
  );
  protected readonly faltantes = computed(() =>
    this.todas().filter((p) => p.obligatoria && !this.estaRespondida(p)),
  );
  /** Al llegar desde la revisión se resaltan los obligatorios pendientes (RF17). */
  private readonly resaltarFaltantes = signal(false);
  protected readonly faltaIds = computed(() =>
    this.resaltarFaltantes() ? new Set(this.faltantes().map((p) => p.id)) : new Set<number>(),
  );
  protected readonly progresoTotal = computed(() => {
    const total = this.todas().filter((p) => p.tipo !== 'TEXTO').length;
    const hechas = this.todas().filter((p) => p.tipo !== 'TEXTO' && this.estaRespondida(p)).length;
    return total ? Math.round((hechas / total) * 100) : 0;
  });

  async ngOnInit() {
    try {
      const ev = await this.api.get<Evaluacion>(`/evaluaciones/${this.id()}`);
      const mapa: Record<number, EstadoRespuesta> = {};
      for (const r of ev.respuestas ?? []) mapa[r.pregunta.id] = { valor: r.valor, observacion: r.observacion ?? '' };
      this.respuestas.set(mapa);
      this.evidencias.set(ev.evidencias ?? []);
      this.observacionGeneral = ev.observacionGeneral ?? '';
      this.ultimoGuardado.set(ev.ultimoGuardado);
      this.ev.set(ev);
      this.seccion.set(Math.min(ev.seccionActual ?? 0, this.dimensiones().length));
      this.temporizador = setInterval(() => this.sucio() && this.guardar(true), AUTOGUARDADO_MS);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
      this.router.navigate(['/evaluaciones']);
    }
  }

  ngOnDestroy() {
    clearInterval(this.temporizador);
    if (this.sucio() && this.editable()) this.guardar(true);
  }

  protected preguntasDe(d: Dimension): Pregunta[] {
    return d.criterios.flatMap((c) => c.preguntas);
  }

  protected respondidas(d: Dimension) {
    return this.preguntasDe(d).filter((p) => this.estaRespondida(p)).length;
  }

  protected r(id: number): EstadoRespuesta {
    return this.respuestas()[id] ?? { valor: null, observacion: '' };
  }

  protected evidenciasDe(preguntaId: number | null) {
    return this.evidencias().filter((e) => (e.pregunta?.id ?? null) === preguntaId);
  }

  protected analizadasDe(preguntaId: number | null) {
    return this.evidenciasDe(preguntaId).filter((e) => !!e.analisisIa);
  }

  protected esImagen(x: Evidencia) {
    return /^image\/(jpeg|png|webp)$/.test(x.mimeType);
  }

  /** Paso 4 - Pide a la IA el análisis de una foto de evidencia. */
  async analizar(x: Evidencia) {
    this.analizando.update((s) => new Set(s).add(x.id));
    try {
      const res = await this.api.post<Evidencia>(`/evaluaciones/evidencias/${x.id}/analizar`);
      this.evidencias.update((l) => l.map((e) => (e.id === x.id ? { ...e, ...res, pregunta: x.pregunta } : e)));
      const a = res.analisisIa;
      if (x.pregunta && a && !a.sugerencia) this.toast.info('La IA analizó la foto, pero no pudo sugerir una respuesta.');
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.analizando.update((s) => {
        const n = new Set(s);
        n.delete(x.id);
        return n;
      });
    }
  }

  /** Paso 4 - El evaluador aplica o descarta la sugerencia; al aplicarla, la respuesta queda guardada en el servidor. */
  async decidir(x: Evidencia, estado: EstadoAnalisis) {
    try {
      await this.api.post(`/evaluaciones/evidencias/${x.id}/analisis`, { estado });
      this.evidencias.update((l) => l.map((e) => (e.id === x.id ? { ...e, analisisEstado: estado } : e)));
      const sugerencia = x.analisisIa?.sugerencia;
      if (estado === 'APLICADA' && x.pregunta && sugerencia) {
        const pid = x.pregunta.id;
        this.respuestas.update((m) => ({ ...m, [pid]: { ...this.r(pid), valor: sugerencia.valor } }));
        this.toast.ok(`Respuesta aplicada: ${sugerencia.etiqueta}`);
      }
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  /** Desde una foto general, salta al indicador observado. */
  protected irACodigo(codigo: string) {
    const p = this.todas().find((q) => q.codigo === codigo);
    if (p) this.irAPregunta(p.id);
  }

  protected cambiar(id: number, valor: unknown) {
    this.respuestas.update((m) => ({ ...m, [id]: { ...this.r(id), valor } }));
    this.marcar(id);
  }

  protected cambiarObs(id: number, observacion: string) {
    this.respuestas.update((m) => ({ ...m, [id]: { ...this.r(id), observacion } }));
    this.marcar(id);
  }

  /** RF16 - Guardado parcial con fecha y hora. */
  async guardar(silencioso = false) {
    if (!this.editable()) return;
    this.guardando.set(true);
    try {
      const res = await this.api.patch<{ ultimoGuardado: string; estado: Evaluacion['estado'] }>(
        `/evaluaciones/${this.id()}/respuestas`,
        {
          seccionActual: this.seccion(),
          observacionGeneral: this.observacionGeneral,
          respuestas: [...this.cambiadas].map((id) => ({
            preguntaId: id,
            valor: this.r(id).valor,
            observacion: this.r(id).observacion || undefined,
          })),
        },
      );
      this.cambiadas.clear();
      this.sucio.set(false);
      this.ultimoGuardado.set(res.ultimoGuardado);
      this.ev.update((e) => (e ? { ...e, estado: res.estado } : e));
      if (!silencioso) this.toast.ok('Avance guardado');
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.guardando.set(false);
    }
  }

  async irA(i: number) {
    if (i < 0 || i > this.dimensiones().length) return;
    const anterior = this.dimensiones()[this.seccion()];
    // Resalta los obligatorios pendientes de la sección que se abandona.
    if (anterior && i > this.seccion()) {
      const pendientes = this.preguntasDe(anterior).filter((p) => p.obligatoria && !this.estaRespondida(p));
      if (pendientes.length) this.toast.info(`Quedaron ${pendientes.length} preguntas obligatorias sin responder en "${anterior.nombre}".`);
    }
    this.seccion.set(i);
    this.resaltarFaltantes.set(false);
    if (this.editable() && (this.sucio() || this.cambiadas.size)) await this.guardar(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected irAPregunta(preguntaId: number) {
    const i = this.dimensiones().findIndex((d) => this.preguntasDe(d).some((p) => p.id === preguntaId));
    if (i < 0) return;
    this.irA(i).then(() => this.resaltarFaltantes.set(true));
  }

  /** RF19 - Carga de evidencias asociadas a una pregunta o a la evaluación. */
  async subir(evento: Event, pregunta: Pregunta | null) {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    if (!archivo) return;
    const datos = new FormData();
    datos.append('archivo', archivo);
    if (pregunta) datos.append('preguntaId', String(pregunta.id));
    try {
      const evidencia = await this.api.post<Evidencia>(`/evaluaciones/${this.id()}/evidencias`, datos);
      this.evidencias.update((l) => [...l, { ...evidencia, pregunta }]);
      if (pregunta?.tipo === 'EVIDENCIA') this.respuestas.update((m) => ({ ...m, [pregunta.id]: { ...this.r(pregunta.id), valor: this.evidenciasDe(pregunta.id).length } }));
      this.toast.ok(pregunta && pregunta.tipo !== 'EVIDENCIA' ? 'Foto cargada. Puede analizarla con IA.' : 'Evidencia cargada');
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      (evento.target as HTMLInputElement).value = '';
    }
  }

  async eliminarEvidencia(x: Evidencia) {
    if (!confirm(`¿Eliminar "${x.nombreOriginal}"?`)) return;
    await this.api.delete(`/evaluaciones/evidencias/${x.id}`);
    this.evidencias.update((l) => l.filter((e) => e.id !== x.id));
    if (x.pregunta?.tipo === 'EVIDENCIA') this.respuestas.update((m) => ({ ...m, [x.pregunta!.id]: { ...this.r(x.pregunta!.id), valor: this.evidenciasDe(x.pregunta!.id).length } }));
  }

  /** RF17 / RF20 - Finaliza: el servidor valida obligatorios y calcula resultados. */
  async finalizar() {
    if (!confirm('¿Finalizar la evaluación? Ya no podrá modificar las respuestas.')) return;
    this.finalizando.set(true);
    try {
      await this.guardar(true);
      await this.api.post(`/evaluaciones/${this.id()}/finalizar`);
      this.toast.ok('Evaluación finalizada. Resultados calculados.');
      this.router.navigate(['/evaluaciones', this.id(), 'resultados']);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.finalizando.set(false);
    }
  }

  private marcar(id: number) {
    this.cambiadas.add(id);
    this.sucio.set(true);
  }

  private estaRespondida(p: Pregunta) {
    const v = this.r(p.id).valor;
    if (p.tipo === 'EVIDENCIA') return Number(v) > 0 || this.evidenciasDe(p.id).length > 0;
    return !(v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length));
  }
}
