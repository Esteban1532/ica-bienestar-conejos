import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { RolCodigo } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.autenticado() || inject(Router).createUrlTree(['/login']);
};

/** RNF07 - Restringe rutas según el rol del usuario. */
export const rolGuard =
  (...roles: RolCodigo[]): CanActivateFn =>
  () =>
    inject(AuthService).tieneRol(...roles) || inject(Router).createUrlTree(['/inicio']);
