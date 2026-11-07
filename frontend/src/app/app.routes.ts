import { Routes } from '@angular/router';
import { authGuard, rolGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent) },
  { path: 'recuperar', loadComponent: () => import('./features/auth/recuperar.component').then((m) => m.RecuperarComponent) },
  { path: 'restablecer', loadComponent: () => import('./features/auth/restablecer.component').then((m) => m.RestablecerComponent) },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', title: 'Tablero', loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      {
        path: 'estadisticas',
        title: 'Resultados estadísticos',
        loadComponent: () => import('./features/estadisticas/estadisticas.component').then((m) => m.EstadisticasComponent),
      },
      { path: 'fincas', title: 'Fincas', loadComponent: () => import('./features/fincas/fincas-lista.component').then((m) => m.FincasListaComponent) },
      {
        path: 'fincas/nueva',
        title: 'Nueva finca',
        canActivate: [rolGuard('ADMIN', 'EVALUADOR')],
        loadComponent: () => import('./features/fincas/finca-form.component').then((m) => m.FincaFormComponent),
      },
      { path: 'fincas/:id', title: 'Finca', loadComponent: () => import('./features/fincas/finca-detalle.component').then((m) => m.FincaDetalleComponent) },
      {
        path: 'fincas/:id/editar',
        title: 'Editar finca',
        canActivate: [rolGuard('ADMIN', 'EVALUADOR')],
        loadComponent: () => import('./features/fincas/finca-form.component').then((m) => m.FincaFormComponent),
      },
      { path: 'evaluaciones', title: 'Evaluaciones', loadComponent: () => import('./features/evaluaciones/evaluaciones-lista.component').then((m) => m.EvaluacionesListaComponent) },
      {
        path: 'evaluaciones/nueva',
        title: 'Nueva evaluación',
        canActivate: [rolGuard('ADMIN', 'EVALUADOR')],
        loadComponent: () => import('./features/evaluaciones/evaluacion-nueva.component').then((m) => m.EvaluacionNuevaComponent),
      },
      { path: 'evaluaciones/comparar', title: 'Comparar evaluaciones', loadComponent: () => import('./features/evaluaciones/comparar.component').then((m) => m.CompararComponent) },
      {
        path: 'evaluaciones/:id',
        title: 'Diligenciar evaluación',
        loadComponent: () => import('./features/evaluaciones/evaluacion-form.component').then((m) => m.EvaluacionFormComponent),
      },
      {
        path: 'evaluaciones/:id/resultados',
        title: 'Resultados',
        loadComponent: () => import('./features/evaluaciones/resultados.component').then((m) => m.ResultadosComponent),
      },
      {
        path: 'parametrizacion',
        title: 'Parametrización',
        canActivate: [rolGuard('ADMIN')],
        loadComponent: () => import('./features/parametrizacion/parametrizacion.component').then((m) => m.ParametrizacionComponent),
      },
      {
        path: 'admin/usuarios',
        title: 'Usuarios',
        canActivate: [rolGuard('ADMIN')],
        loadComponent: () => import('./features/admin/usuarios.component').then((m) => m.UsuariosComponent),
      },
      {
        path: 'admin/catalogos',
        title: 'Catálogos',
        canActivate: [rolGuard('ADMIN')],
        loadComponent: () => import('./features/admin/catalogos.component').then((m) => m.CatalogosComponent),
      },
      {
        path: 'admin/auditoria',
        title: 'Auditoría',
        canActivate: [rolGuard('ADMIN')],
        loadComponent: () => import('./features/admin/auditoria.component').then((m) => m.AuditoriaComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
