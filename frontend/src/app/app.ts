import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toasts" aria-live="polite">
      @for (t of toast.mensajes(); track t.id) {
        <div class="toast" [class]="'toast toast-' + t.tipo" role="status">
          <span>{{ t.texto }}</span>
          <button type="button" class="btn btn-ghost btn-sm" (click)="toast.cerrar(t.id)" aria-label="Cerrar">✕</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; right: 1rem; bottom: 1rem; display: flex; flex-direction: column; gap: .5rem; z-index: 1000; max-width: min(420px, calc(100vw - 2rem)); }
    .toast { display: flex; align-items: center; gap: .5rem; padding: .65rem .5rem .65rem 1rem; border-radius: 8px; color: #fff; box-shadow: var(--shadow); }
    .toast span { flex: 1; }
    .toast button { color: inherit; }
    .toast-ok { background: var(--ok); }
    .toast-error { background: var(--danger); }
    .toast-info { background: var(--info); }
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
}
