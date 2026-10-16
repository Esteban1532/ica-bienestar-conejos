import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { RolCodigo, UsuarioSesion } from './models';

const CLAVE_SESION = 'ica.sesion';

interface Sesion {
  accessToken: string;
  usuario: UsuarioSesion;
}

/** RF01 / RNF05 - Manejo de la sesión con token JWT. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sesion = signal<Sesion | null>(this.leerSesion());

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly autenticado = computed(() => !!this.sesion());
  readonly esAdmin = computed(() => this.usuario()?.rol === 'ADMIN');
  readonly puedeEditar = computed(() => ['ADMIN', 'EVALUADOR'].includes(this.usuario()?.rol ?? ''));

  get token() {
    return this.sesion()?.accessToken ?? null;
  }

  async login(email: string, password: string) {
    const sesion = await firstValueFrom(this.http.post<Sesion>(`${environment.apiUrl}/auth/login`, { email, password }));
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    this.sesion.set(sesion);
  }

  recuperar(email: string) {
    return firstValueFrom(this.http.post<{ mensaje: string }>(`${environment.apiUrl}/auth/recuperar`, { email }));
  }

  restablecer(token: string, password: string) {
    return firstValueFrom(this.http.post<{ mensaje: string }>(`${environment.apiUrl}/auth/restablecer`, { token, password }));
  }

  tieneRol(...roles: RolCodigo[]) {
    const rol = this.usuario()?.rol;
    return !!rol && roles.includes(rol);
  }

  logout() {
    sessionStorage.removeItem(CLAVE_SESION);
    this.sesion.set(null);
    this.router.navigate(['/login']);
  }

  private leerSesion(): Sesion | null {
    try {
      const sesion = JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? 'null') as Sesion | null;
      if (!sesion) return null;
      const payload = JSON.parse(atob(sesion.accessToken.split('.')[1]));
      return payload.exp * 1000 > Date.now() ? sesion : null;
    } catch {
      return null;
    }
  }
}
