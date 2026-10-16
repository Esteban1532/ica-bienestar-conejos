import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { RolCodigo } from '../enums';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marca un endpoint como accesible sin token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** RNF07 - Restringe el endpoint a los roles indicados. */
export const Roles = (...roles: RolCodigo[]) => SetMetadata(ROLES_KEY, roles);

export interface UsuarioActual {
  id: number;
  email: string;
  nombre: string;
  rol: RolCodigo;
}

/** Inyecta el usuario autenticado (payload del JWT). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UsuarioActual => ctx.switchToHttp().getRequest().user,
);
