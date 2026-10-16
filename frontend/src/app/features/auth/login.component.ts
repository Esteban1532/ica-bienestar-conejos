import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';

/** RF01 - Inicio de sesión. */
@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <div class="card auth-card">
        <div class="marca">
          <div class="logo" aria-hidden="true">🐇</div>
          <h1>ICA · Bienestar Animal</h1>
          <p>Evaluación de bienestar en granjas cunícolas</p>
        </div>
        <form #f="ngForm" (ngSubmit)="ingresar()">
          <div class="field">
            <label for="email">Correo electrónico</label>
            <input id="email" name="email" type="email" [(ngModel)]="email" required email autocomplete="username" />
          </div>
          <div class="field">
            <label for="password">Contraseña</label>
            <input id="password" name="password" type="password" [(ngModel)]="password" required autocomplete="current-password" />
          </div>
          @if (error()) {
            <div class="alert alert-danger" role="alert">{{ error() }}</div>
          }
          <button class="btn btn-primary" type="submit" [disabled]="f.invalid || cargando()">
            {{ cargando() ? 'Ingresando…' : 'Ingresar' }}
          </button>
          <p class="small" style="text-align:center"><a routerLink="/recuperar">¿Olvidó su contraseña?</a></p>
        </form>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected email = '';
  protected password = '';
  protected readonly cargando = signal(false);
  protected readonly error = signal('');

  async ingresar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.email, this.password);
      this.router.navigate(['/inicio']);
    } catch (e) {
      this.error.set(ApiService.mensaje(e));
    } finally {
      this.cargando.set(false);
    }
  }
}
