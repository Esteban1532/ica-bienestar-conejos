import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AccionMejora, Evaluacion, Prioridad, Recomendacion } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EstadoBadgeComponent, NivelBadgeComponent } from '../../shared/badges.component';
import { BarrasComponent } from '../../shared/barras.component';

type Pestana = 'diagnostico' | 'recomendaciones' | 'plan' | 'respuestas';

/** RF20-RF27, RF31, RF36, RF38 - Resultados, diagnóstico, recomendaciones IA y plan de mejora. */
@Component({
  selector: 'app-resultados',
  imports: [FormsModule, RouterLink, DatePipe, BarrasComponent, EstadoBadgeComponent, NivelBadgeComponent],
  template: `
    @if (ev(); as e) {
      <div class="page-header">
        <div>
          <h1>Resultados · {{ e.finca.nombre }}</h1>
          <p>Evaluación #{{ e.id }} · {{ e.especie.nombre }} · {{ e.fechaVisita | date: 'mediumDate' }} · {{ e.evaluador.nombre }} · <app-estado-badge [estado]="e.estado" /></p>
        </div>
        <div class="actions">
          <button class="btn" type="button" (click)="pdf()" [disabled]="!e.diagnostico">⬇ Reporte PDF</button>
          @if (auth.esAdmin()) {
            @if (e.estado === 'FINALIZADA') {
              <button class="btn btn-primary" type="button" (click)="estado('validar')">✓ Validar</button>
              <button class="btn btn-danger" type="button" (click)="estado('devolver')">↩ Devolver</button>
            }
            @if (e.estado === 'VALIDADA') {
              <button class="btn btn-accent" type="button" (click)="certificar()" [disabled]="!certificable()" [title]="certificable() ? '' : motivoNoCertificable()">🏅 Certificar</button>
              <button class="btn" type="button" (click)="estado('cerrar')">Cerrar</button>
            }
            @if (e.estado === 'CERTIFICADA') {
              <button class="btn btn-accent" type="button" (click)="certificar()">🏅 Descargar certificado</button>
            }
          }
        </div>
      </div>

      @if (e.diagnostico; as d) {
        <div class="grid resumen">
          <div class="card puntaje" [class]="'card puntaje ' + colorPuntaje()">
            <div class="valor">{{ e.puntajeTotal }}<small>/100</small></div>
            <app-nivel-badge [nivel]="e.nivel" />
            <p class="small">{{ d.resumen }}</p>
          </div>
          <div class="card">
            <h2>Puntaje por dimensión</h2>
            <app-barras [datos]="barrasDimension()" unidad="%" />
          </div>
        </div>

        @if (d.alertasCriticas.length) {
          <div class="alert alert-danger" role="alert" style="margin-top:1rem">
            <strong>⚠ {{ d.alertasCriticas.length }} alerta(s) crítica(s):</strong>
            <ul>
              @for (a of d.alertasCriticas; track a.preguntaId) {<li>{{ a.codigo }} · {{ a.enunciado }} ({{ a.dimension }})@if (a.numeral) {<span> · num. {{ a.numeral }}</span>}</li>}
            </ul>
          </div>
        }

        <div class="tabs" role="tablist" style="margin-top:1rem">
          @for (t of pestanas; track t.id) {
            <button type="button" role="tab" [class.activa]="pestana() === t.id" [attr.aria-selected]="pestana() === t.id" (click)="pestana.set(t.id)">{{ t.texto }}</button>
          }
        </div>

        @switch (pestana()) {
          @case ('diagnostico') {
            <div class="grid grid-2">
              <section class="card">
                <h3>✅ Fortalezas</h3>
                <ul>@for (x of d.fortalezas; track x) {<li>{{ x }}</li>} @empty {<li class="muted">Sin fortalezas destacadas.</li>}</ul>
              </section>
              <section class="card">
                <h3>📈 Oportunidades de mejora</h3>
                <ul>@for (x of d.oportunidadesMejora; track x) {<li>{{ x }}</li>} @empty {<li class="muted">Ninguna.</li>}</ul>
              </section>
              <section class="card" style="grid-column: 1 / -1">
                <h3>❌ Hallazgos e incumplimientos (ordenados por riesgo)</h3>
                <div class="table-wrap">
                  <table class="table">
                    <thead><tr><th>Código</th><th>Indicador</th><th>Numeral</th><th>Dimensión</th><th>Cumplimiento</th></tr></thead>
                    <tbody>
                      @for (h of d.incumplimientos; track h.preguntaId) {
                        <tr [class.critico]="h.critica">
                          <td>{{ h.codigo }} @if (h.critica) {<span class="badge badge-danger">Crítico</span>}</td>
                          <td>{{ h.enunciado }}</td>
                          <td>{{ h.numeral ?? '—' }}</td>
                          <td>{{ h.dimension }}</td>
                          <td>{{ h.puntaje }}%</td>
                        </tr>
                      } @empty {
                        <tr><td colspan="5" class="muted">Sin incumplimientos.</td></tr>
                      }
                    </tbody>
                  </table>
                </div>
              </section>
              @if (d.referenciasTecnicas?.length) {
                <section class="card" style="grid-column: 1 / -1">
                  <h3>ℹ Referencias técnicas fuera del rango sugerido</h3>
                  <p class="small muted">La Res. 205 de 2022 no fija estos valores (numeral 8 r: los definirá la metodología del ICA). Se informan como orientación y no afectan el puntaje.</p>
                  <ul>@for (h of d.referenciasTecnicas; track h.preguntaId) {<li>{{ h.codigo }} · {{ h.enunciado }}</li>}</ul>
                </section>
              }
            </div>
          }
          @case ('recomendaciones') {
            <div class="alert alert-info">
              Las recomendaciones generadas por IA son un <strong>apoyo a la decisión</strong> y deben ser revisadas por el evaluador (RNF25).
            </div>
            <div class="row" style="margin:1rem 0">
              @if (puedeEditarRecs()) {
                <button class="btn" type="button" (click)="regenerar()" [disabled]="generando()">🤖 {{ generando() ? 'Generando…' : 'Regenerar con IA' }}</button>
                <button class="btn" type="button" (click)="nuevaRec()">+ Recomendación manual</button>
              }
            </div>
            <div class="stack">
              @for (r of recomendaciones(); track r.id) {
                <article class="card rec">
                  @if (editando() === r.id) {
                    <div class="form-grid">
                      <div class="field full"><label>Título</label><input [(ngModel)]="borrador.titulo" /></div>
                      <div class="field full"><label>Recomendación</label><textarea rows="4" [(ngModel)]="borrador.texto"></textarea></div>
                      <div class="field">
                        <label>Prioridad</label>
                        <select [(ngModel)]="borrador.prioridad">@for (p of prioridades; track p) {<option [value]="p">{{ p }}</option>}</select>
                      </div>
                    </div>
                    <div class="row" style="margin-top:.6rem">
                      <button class="btn btn-primary btn-sm" type="button" (click)="guardarRec(r)">Guardar</button>
                      <button class="btn btn-sm" type="button" (click)="editando.set(null)">Cancelar</button>
                    </div>
                  } @else {
                    <div class="row">
                      <span [class]="'badge ' + clasePrioridad(r.prioridad)">{{ r.prioridad }}</span>
                      <span class="badge" [class.badge-info]="r.origen === 'IA'">{{ r.origen === 'IA' ? '🤖 IA' : r.origen === 'REGLAS' ? '📋 Reglas' : '✍ Manual' }}</span>
                      @if (r.numeral) {<span class="badge badge-norma" title="Numeral de la Res. 205 de 2022 / Manual MN-IDP-05 que la respalda">Num. {{ r.numeral }}</span>}
                      @if (r.estadoRevision === 'ACEPTADA') {<span class="badge badge-ok">Aceptada</span>}
                      @else if (r.estadoRevision === 'EDITADA') {<span class="badge badge-ok">Editada</span>}
                      @else if (r.revisada) {<span class="badge badge-ok">Revisada</span>}
                      <span class="muted small">{{ r.dimension }}</span>
                      @if (r.modelo) {<span class="muted small">· {{ r.modelo }}</span>}
                    </div>
                    <h3 style="margin-top:.5rem">{{ r.titulo }}</h3>
                    <p>{{ r.texto }}</p>
                    @if (puedeEditarRecs()) {
                      <div class="row">
                        @if (r.origen !== 'MANUAL' && r.estadoRevision === 'PENDIENTE') {
                          <button class="btn btn-sm btn-primary" type="button" (click)="aceptarRec(r)">✓ Aceptar</button>
                        }
                        <button class="btn btn-sm" type="button" (click)="editar(r)">✎ Revisar / ajustar</button>
                        <button class="btn btn-sm" type="button" (click)="aAccion(r)">→ Plan de mejora</button>
                        <button class="btn btn-sm btn-danger" type="button" (click)="eliminarRec(r)">{{ r.origen === 'MANUAL' ? 'Eliminar' : 'Descartar' }}</button>
                      </div>
                    }
                  }
                </article>
              } @empty {
                <p class="empty">No hay recomendaciones.</p>
              }
            </div>
          }
          @case ('plan') {
            <section class="card">
              <h2>Plan de mejora</h2>
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th>Acción</th><th>Responsable</th><th>Prioridad</th><th>Plazo</th><th>Estado</th><th></th></tr></thead>
                  <tbody>
                    @for (a of acciones(); track a.id) {
                      <tr>
                        <td>{{ a.descripcion }}</td>
                        <td>{{ a.responsable }}</td>
                        <td><span [class]="'badge ' + clasePrioridad(a.prioridad)">{{ a.prioridad }}</span></td>
                        <td>{{ a.plazo | date: 'mediumDate' }}</td>
                        <td>
                          <select [ngModel]="a.estado" (ngModelChange)="estadoAccion(a, $event)" [disabled]="!puedeEditarRecs()" aria-label="Estado de la acción">
                            <option value="PENDIENTE">Pendiente</option><option value="EN_CURSO">En curso</option><option value="CUMPLIDA">Cumplida</option>
                          </select>
                        </td>
                        <td>@if (puedeEditarRecs()) {<button class="btn btn-sm btn-danger" type="button" (click)="eliminarAccion(a)" aria-label="Eliminar acción">✕</button>}</td>
                      </tr>
                    } @empty {
                      <tr><td colspan="6" class="muted">Aún no hay acciones. Conviértalas desde la pestaña de recomendaciones o agréguelas aquí.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (puedeEditarRecs()) {
                <form class="form-grid nueva-accion" #fa="ngForm" (ngSubmit)="agregarAccion(); fa.resetForm(accionVacia())">
                  <div class="field full"><label for="ad">Nueva acción</label><input id="ad" name="ad" [(ngModel)]="nuevaAccion.descripcion" required minlength="5" /></div>
                  <div class="field"><label for="ar">Responsable</label><input id="ar" name="ar" [(ngModel)]="nuevaAccion.responsable" required /></div>
                  <div class="field"><label for="ap">Prioridad</label>
                    <select id="ap" name="ap" [(ngModel)]="nuevaAccion.prioridad">@for (p of prioridades; track p) {<option [value]="p">{{ p }}</option>}</select>
                  </div>
                  <div class="field"><label for="apl">Plazo</label><input id="apl" name="apl" type="date" [(ngModel)]="nuevaAccion.plazo" required /></div>
                  <div class="field" style="justify-content:flex-end"><button class="btn btn-primary" type="submit" [disabled]="fa.invalid">Agregar</button></div>
                </form>
              }
            </section>
          }
          @case ('respuestas') {
            <section class="card">
              @if (e.observacionGeneral) {<div class="alert alert-info"><strong>Observación general:</strong> {{ e.observacionGeneral }}</div>}
              @for (dim of e.checklist?.dimensiones ?? []; track dim.id) {
                <h3 style="margin-top:1rem">{{ dim.nombre }}</h3>
                <table class="table">
                  <tbody>
                    @for (c of dim.criterios; track c.id) {
                      @for (p of c.preguntas; track p.id) {
                        <tr>
                          <td style="width:3rem" class="muted">{{ p.codigo }}</td>
                          <td>{{ p.enunciado }}@if (respuesta(p.id)?.observacion) {<br /><small class="muted">📝 {{ respuesta(p.id)?.observacion }}</small>}</td>
                          <td><strong>{{ textoValor(p.id) }}</strong></td>
                          <td class="right">{{ respuesta(p.id)?.puntaje !== null && respuesta(p.id)?.puntaje !== undefined ? ((respuesta(p.id)?.puntaje ?? 0) * 100).toFixed(0) + '%' : '—' }}</td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              }
              @if (e.evidencias?.length) {
                <h3 style="margin-top:1rem">Evidencias</h3>
                <div class="row">
                  @for (x of e.evidencias ?? []; track x.id) {
                    <button class="btn btn-sm" type="button" (click)="verEvidencia(x.id)">📎 {{ x.nombreOriginal }}</button>
                  }
                </div>
              }
            </section>
          }
        }
      } @else {
        <div class="alert alert-info">
          Esta evaluación aún no tiene resultados.
          <a [routerLink]="['/evaluaciones', e.id]">Continuar diligenciando</a>
        </div>
      }
    } @else {
      <p class="empty">Cargando resultados…</p>
    }
  `,
  styles: `
    .badge-norma { background: #e8f0fb; color: #1f4e79; }
    .resumen { grid-template-columns: minmax(220px, 300px) 1fr; }
    .puntaje { text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .4rem; border-top: 6px solid var(--muted); }
    .puntaje .valor { font-size: 3.2rem; font-weight: 800; line-height: 1; }
    .puntaje .valor small { font-size: 1rem; color: var(--muted); font-weight: 500; }
    .puntaje.ok { border-top-color: var(--ok); } .puntaje.ok .valor { color: var(--ok); }
    .puntaje.warn { border-top-color: var(--accent); } .puntaje.warn .valor { color: var(--accent); }
    .puntaje.bad { border-top-color: var(--danger); } .puntaje.bad .valor { color: var(--danger); }
    tr.critico { background: var(--danger-soft); }
    .rec h3 { margin-bottom: .25rem; }
    .rec p { margin: 0 0 .6rem; }
    .nueva-accion { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    ul { margin: 0; padding-left: 1.2rem; }
    @media (max-width: 700px) { .resumen { grid-template-columns: 1fr; } }
  `,
})
export class ResultadosComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();
  protected readonly ev = signal<Evaluacion | null>(null);
  protected readonly recomendaciones = signal<Recomendacion[]>([]);
  protected readonly acciones = signal<AccionMejora[]>([]);
  protected readonly pestana = signal<Pestana>('diagnostico');
  protected readonly editando = signal<number | null>(null);
  protected readonly generando = signal(false);
  protected readonly prioridades: Prioridad[] = ['ALTA', 'MEDIA', 'BAJA'];
  protected readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'diagnostico', texto: 'Diagnóstico' },
    { id: 'recomendaciones', texto: 'Recomendaciones' },
    { id: 'plan', texto: 'Plan de mejora' },
    { id: 'respuestas', texto: 'Respuestas y evidencias' },
  ];
  protected borrador = { titulo: '', texto: '', prioridad: 'MEDIA' as Prioridad };
  protected nuevaAccion = this.accionVacia();

  protected readonly barrasDimension = computed(() =>
    (this.ev()?.diagnostico?.dimensiones ?? []).map((d) => ({ nombre: d.nombre, valor: d.puntaje })),
  );
  protected readonly colorPuntaje = computed(() => {
    const p = this.ev()?.puntajeTotal ?? 0;
    return p >= 75 ? 'ok' : p >= 50 ? 'warn' : 'bad';
  });
  protected readonly puedeEditarRecs = computed(() => {
    const e = this.ev();
    return !!e && this.auth.puedeEditar() && e.estado !== 'CERRADA' && e.estado !== 'CERTIFICADA' && (this.auth.esAdmin() || e.evaluador.id === this.auth.usuario()?.id);
  });
  protected readonly certificable = computed(() => {
    const e = this.ev();
    return !!e?.diagnostico && (e.puntajeTotal ?? 0) >= (e.checklist?.umbralCertificacion ?? 80) && !e.diagnostico.alertasCriticas.length;
  });
  protected readonly motivoNoCertificable = computed(() => {
    const e = this.ev();
    if (e?.diagnostico?.alertasCriticas.length) return 'Tiene alertas críticas sin resolver';
    return `Requiere un puntaje mínimo de ${e?.checklist?.umbralCertificacion ?? 80}`;
  });

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    try {
      const [ev, recs, acciones] = await Promise.all([
        this.api.get<Evaluacion>(`/evaluaciones/${this.id()}`),
        this.api.get<Recomendacion[]>(`/evaluaciones/${this.id()}/recomendaciones`),
        this.api.get<AccionMejora[]>(`/evaluaciones/${this.id()}/plan-mejora`),
      ]);
      this.ev.set(ev);
      this.recomendaciones.set(recs);
      this.acciones.set(acciones);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  protected respuesta(preguntaId: number) {
    return this.ev()?.respuestas?.find((r) => r.pregunta.id === preguntaId);
  }

  protected textoValor(preguntaId: number) {
    const r = this.respuesta(preguntaId);
    if (!r || r.valor === null || r.valor === undefined || r.valor === '') return '—';
    const p = r.pregunta;
    const etiqueta = (v: unknown) => p.opciones?.find((o) => o.valor === v)?.etiqueta ?? ({ SI: 'Sí', NO: 'No', NA: 'No aplica' } as Record<string, string>)[String(v)] ?? String(v);
    if (Array.isArray(r.valor)) return r.valor.map(etiqueta).join(', ');
    if (p.tipo === 'NUMERICA') return `${r.valor} ${p.config?.unidad ?? ''}`;
    if (p.tipo === 'EVIDENCIA') return `${r.valor} archivo(s)`;
    return etiqueta(r.valor);
  }

  protected clasePrioridad(p: Prioridad) {
    return { ALTA: 'badge-danger', MEDIA: 'badge-warn', BAJA: 'badge-info' }[p];
  }

  async estado(accion: 'validar' | 'devolver' | 'cerrar') {
    let observacion: string | undefined;
    if (accion === 'devolver') {
      observacion = prompt('Indique la observación para el evaluador:') ?? undefined;
      if (!observacion) return;
    } else if (!confirm(`¿Confirma ${accion} la evaluación?`)) return;
    try {
      this.ev.set(await this.api.post<Evaluacion>(`/evaluaciones/${this.id()}/estado`, { accion, observacion }));
      this.toast.ok('Estado actualizado');
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async pdf() {
    try {
      await this.api.descargar(`/reportes/evaluaciones/${this.id()}/pdf`, `evaluacion-${this.id()}.pdf`);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  /** RF38 - Genera el certificado (y lo envía al correo de la finca). */
  async certificar() {
    try {
      await this.api.descargar(`/reportes/evaluaciones/${this.id()}/certificado`, `certificado-${this.id()}.pdf`, 'POST');
      const correo = this.ev()?.finca.email;
      const yaCertificada = this.ev()?.estado === 'CERTIFICADA';
      if (yaCertificada) this.toast.ok('Certificado descargado');
      else this.toast.ok(correo ? `Certificado generado y enviado a ${correo}` : 'Certificado generado (la finca no tiene correo registrado)');
      // El servidor dejó la evaluación en estado Certificada: se recarga para mostrarlo.
      if (!yaCertificada) await this.cargar();
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async regenerar() {
    if (!confirm('Se reemplazarán las recomendaciones automáticas no revisadas. ¿Continuar?')) return;
    this.generando.set(true);
    try {
      const res = await this.api.post<{ origen: string; modelo: string | null; motivo: string | null; noRespaldadas: number; recomendaciones: Recomendacion[] }>(
        `/evaluaciones/${this.id()}/recomendaciones/generar`,
      );
      this.recomendaciones.set(res.recomendaciones);
      if (res.origen === 'IA') {
        const filtro = res.noRespaldadas ? ` · ${res.noRespaldadas} descartada(s) por no citar un numeral válido de la norma` : '';
        this.toast.info(`Recomendaciones generadas con IA (${res.modelo})${filtro}`);
      } else {
        this.toast.info('Servicio de IA no disponible: se usaron recomendaciones por reglas');
      }
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.generando.set(false);
    }
  }

  protected editar(r: Recomendacion) {
    this.borrador = { titulo: r.titulo, texto: r.texto, prioridad: r.prioridad };
    this.editando.set(r.id);
  }

  async nuevaRec() {
    const rec = await this.api.post<Recomendacion>(`/evaluaciones/${this.id()}/recomendaciones`, {
      titulo: 'Nueva recomendación',
      texto: 'Describa la recomendación…',
      prioridad: 'MEDIA',
    });
    this.recomendaciones.update((l) => [...l, rec]);
    this.editar(rec);
  }

  async guardarRec(r: Recomendacion) {
    try {
      const act = await this.api.patch<Recomendacion>(`/recomendaciones/${r.id}`, this.borrador);
      this.recomendaciones.update((l) => l.map((x) => (x.id === r.id ? act : x)));
      this.editando.set(null);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  /** Paso 3 - Aceptar sin cambios (queda registrado para medir la utilidad de la IA). */
  async aceptarRec(r: Recomendacion) {
    try {
      const act = await this.api.post<Recomendacion>(`/recomendaciones/${r.id}/aceptar`);
      this.recomendaciones.update((l) => l.map((x) => (x.id === r.id ? act : x)));
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async eliminarRec(r: Recomendacion) {
    if (!confirm(r.origen === 'MANUAL' ? '¿Eliminar la recomendación?' : '¿Descartar la recomendación? Quedará registrada como descartada.')) return;
    await this.api.delete(`/recomendaciones/${r.id}`);
    this.recomendaciones.update((l) => l.filter((x) => x.id !== r.id));
  }

  /** RF27 - Convierte una recomendación en acción de mejora. */
  async aAccion(r: Recomendacion) {
    const responsable = prompt('Responsable de la acción:', this.ev()?.finca.propietario ?? '');
    if (!responsable) return;
    const accion = await this.api.post<AccionMejora>(`/recomendaciones/${r.id}/accion`, { responsable });
    this.acciones.update((l) => [...l, accion]);
    if (r.estadoRevision === 'PENDIENTE') {
      this.recomendaciones.update((l) => l.map((x) => (x.id === r.id ? { ...x, estadoRevision: 'ACEPTADA', revisada: true } : x)));
    }
    this.toast.ok('Acción agregada al plan de mejora');
  }

  async agregarAccion() {
    try {
      const accion = await this.api.post<AccionMejora>(`/evaluaciones/${this.id()}/plan-mejora`, this.nuevaAccion);
      this.acciones.update((l) => [...l, accion]);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async estadoAccion(a: AccionMejora, estado: AccionMejora['estado']) {
    const act = await this.api.patch<AccionMejora>(`/plan-mejora/${a.id}`, { estado });
    this.acciones.update((l) => l.map((x) => (x.id === a.id ? { ...x, estado: act.estado } : x)));
  }

  async eliminarAccion(a: AccionMejora) {
    if (!confirm('¿Eliminar la acción?')) return;
    await this.api.delete(`/plan-mejora/${a.id}`);
    this.acciones.update((l) => l.filter((x) => x.id !== a.id));
  }

  async verEvidencia(id: number) {
    window.open(await this.api.blobUrl(`/evaluaciones/evidencias/${id}/archivo`), '_blank');
  }

  protected accionVacia() {
    return { descripcion: '', responsable: '', prioridad: 'MEDIA' as Prioridad, plazo: '' };
  }
}
