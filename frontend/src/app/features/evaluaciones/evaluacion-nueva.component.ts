import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Checklist, Evaluacion, Finca } from '../../core/models';
import { ToastService } from '../../core/toast.service';

/** RF13 / RF14 - Crear evaluación: finca + especie; el checklist vigente se carga automáticamente. */
@Component({
  selector: 'app-evaluacion-nueva',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-header">
      <div>
        <h1>Nueva evaluación</h1>
        <p>Seleccione la finca y la especie a evaluar.</p>
      </div>
    </div>
    <form #f="ngForm" class="card stack" style="max-width:720px" (ngSubmit)="crear()">
      <div class="field">
        <label for="finca">Finca *</label>
        <select id="finca" name="finca" [(ngModel)]="fincaSel" (ngModelChange)="alCambiarFinca()" required>
          <option [ngValue]="null" disabled>Seleccione…</option>
          @for (x of fincas(); track x.id) {<option [ngValue]="x.id">{{ x.nombre }} — {{ x.municipio?.nombre }}</option>}
        </select>
      </div>
      <div class="field">
        <label for="esp">Especie *</label>
        <select id="esp" name="esp" [(ngModel)]="especieSel" (ngModelChange)="cargarChecklist()" required [disabled]="!fincaSel">
          <option [ngValue]="null" disabled>Seleccione…</option>
          @for (e of especiesFinca(); track e.id) {
            <option [ngValue]="e.id" [disabled]="!e.activa">{{ e.nombre }}{{ e.activa ? '' : ' (inactiva)' }}</option>
          }
        </select>
        <span class="hint">Solo se listan las especies asociadas a la finca.</span>
      </div>
      <div class="field">
        <label for="fecha">Fecha de la visita *</label>
        <input id="fecha" type="date" name="fecha" [(ngModel)]="fecha" required [max]="hoy" />
      </div>

      @if (checklist(); as c) {
        <div class="alert alert-info">
          Se usará <strong>{{ c.nombre }}</strong> (versión {{ c.version }}):
          {{ c.dimensiones.length }} secciones y {{ totalPreguntas() }} preguntas.
        </div>
      } @else if (errorChecklist()) {
        <div class="alert alert-danger">{{ errorChecklist() }}</div>
      }

      <div class="row">
        <a class="btn" routerLink="/evaluaciones">Cancelar</a>
        <span class="spacer"></span>
        <button class="btn btn-primary" type="submit" [disabled]="f.invalid || !checklist() || creando()">Iniciar evaluación</button>
      </div>
    </form>
  `,
})
export class EvaluacionNuevaComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly fincaId = input<string>();
  protected readonly fincas = signal<Finca[]>([]);
  protected readonly checklist = signal<Checklist | null>(null);
  protected readonly errorChecklist = signal('');
  protected readonly creando = signal(false);
  protected readonly fincaActual = signal<number | null>(null);
  protected fincaSel: number | null = null;
  protected especieSel: number | null = null;
  protected readonly hoy = new Date().toISOString().slice(0, 10);
  protected fecha = this.hoy;

  protected readonly especiesFinca = computed(() => this.fincas().find((f) => f.id === this.fincaActual())?.especies ?? []);
  protected readonly totalPreguntas = computed(
    () => this.checklist()?.dimensiones.flatMap((d) => d.criterios).flatMap((c) => c.preguntas).length ?? 0,
  );

  async ngOnInit() {
    this.fincas.set(await this.api.get<Finca[]>('/fincas'));
    if (this.fincaId()) {
      this.fincaSel = Number(this.fincaId());
      this.alCambiarFinca();
    }
  }

  protected alCambiarFinca() {
    this.fincaActual.set(this.fincaSel);
    const activas = this.especiesFinca().filter((e) => e.activa);
    this.especieSel = activas.length === 1 ? activas[0].id : null;
    this.cargarChecklist();
  }

  async cargarChecklist() {
    this.checklist.set(null);
    this.errorChecklist.set('');
    if (!this.especieSel) return;
    try {
      this.checklist.set(await this.api.get<Checklist>(`/checklists/vigente/${this.especieSel}`));
    } catch (e) {
      this.errorChecklist.set(ApiService.mensaje(e));
    }
  }

  async crear() {
    this.creando.set(true);
    try {
      const ev = await this.api.post<Evaluacion>('/evaluaciones', {
        fincaId: this.fincaSel,
        especieId: this.especieSel,
        fechaVisita: this.fecha,
      });
      this.router.navigate(['/evaluaciones', ev.id]);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    } finally {
      this.creando.set(false);
    }
  }
}
