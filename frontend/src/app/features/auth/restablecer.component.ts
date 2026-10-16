import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

/** RF04 - Definir nueva contraseña con el token recibido por correo. */
@Component({
  selector: 'app-restablecer',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card auth-card">
        <div class="marca">
          <div class="logo" aria-hidden="true">🔒</div>
          <h1>Nueva contraseña</h1>
        </div>
        @if (listo()) {
          <div class="alert alert-info" role="status">{{ listo() }}</div>
          <p style="text-align:center"><a class="btn btn-primary" routerLink="/login">Ir a iniciar sesión</a></p>
        } @else {
          <form #f="ngForm" (ngSubmit)="guardar()">
            <div class="field">
              <label for="p1">Nueva contraseña</label>
              <input id="p1" name="p1" type="password" [(ngModel)]="password" required minlength="8" autocomplete="new-password" />
              <span class="hint">Mínimo 8 caracteres.</span>
            </div>
            <div class="field">
              <label for="p2">Confirmar contraseña</label>
              <input id="p2" name="p2" type="password" [(ngModel)]="confirmacion" required autocomplete="new-password" />
            </div>
            @if (error()) {
              <div class="alert alert-danger" role="alert">{{ error() }}</div>
            }
            <button class="btn btn-primary" type="submit" [disabled]="f.invalid || password !== confirmacion">Guardar</button>
          </form>
        }
      </div>
    </div>
  `,
})
export class RestablecerComponent {
  private readonly auth = inject(AuthService);
  readonly token = input<string>('');
  protected password = '';
  protected confirmacion = '';
  protected readonly error = signal('');
  protected readonly listo = signal('');

  async guardar() {
    try {
      this.listo.set((await this.auth.restablecer(this.token(), this.password)).mensaje);
    } catch (e) {
      this.error.set(ApiService.mensaje(e));
    }
  }
}
