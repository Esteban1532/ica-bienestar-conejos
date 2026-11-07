import { ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';

/**
 * Angular reutiliza la misma pantalla cuando solo cambia un parámetro de la URL (por ejemplo, de
 * /evaluaciones/6 a /evaluaciones/10 desde una notificación) y no vuelve a cargar los datos.
 * Con esta estrategia, si cambian los parámetros la pantalla se crea de nuevo: carga la evaluación
 * correcta y, antes de salir, la anterior guarda su avance pendiente.
 */
export class RecargarAlCambiarParametros extends BaseRouteReuseStrategy {
  override shouldReuseRoute(futura: ActivatedRouteSnapshot, actual: ActivatedRouteSnapshot): boolean {
    return futura.routeConfig === actual.routeConfig && JSON.stringify(futura.params) === JSON.stringify(actual.params);
  }
}
