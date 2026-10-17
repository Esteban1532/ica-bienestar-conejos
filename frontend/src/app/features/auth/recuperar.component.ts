import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

/** RF04 - Solicitud de recuperación de contraseña por correo. */
@Component({
  selector: 'app-recuperar',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card auth-card">
        <div class="marca">
          <div class="logo" aria-hidden="true">🔑</div>
          <h1>Recuperar contraseña</h1>
          <p>Le enviaremos un enlace a su correo.</p>
        </div>
        <form #f="ngForm" (ngSubmit)="enviar()">
          <div class="field">
            <label for="email">Correo electrónico</label>
            <input id="email" name="email" type="email" [(ngModel)]="email" required email />
          </div>
          @if (mensaje()) {
            <div class="alert alert-info" role="status">{{ mensaje() }}</div>
          }
          @if (error()) {
            <div class="alert alert-danger" role="alert">{{ error() }}</div>
          }
          <button class="btn btn-primary" type="submit" [disabled]="f.invalid || cargando()">Enviar enlace</button>
          <p class="small" style="text-align:center"><a routerLink="/login">Volver al inicio de sesión</a></p>
        </form>
      </div>
    </div>
  `,
})
export class RecuperarComponent {
  private readonly auth = inject(AuthService);
  protected email = '';
  protected readonly cargando = signal(false);
  protected readonly mensaje = signal('');
  protected readonly error = signal('');

  async enviar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.mensaje.set((await this.auth.recuperar(this.email)).mensaje);
    } catch (e) {
      this.error.set(ApiService.mensaje(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
