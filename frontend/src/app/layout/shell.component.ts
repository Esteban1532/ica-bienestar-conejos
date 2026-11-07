import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Notificacion, RolCodigo } from '../core/models';

interface ItemMenu {
  ruta: string;
  texto: string;
  icono: string;
  roles?: RolCodigo[];
}

const MENU: ItemMenu[] = [
  { ruta: '/inicio', texto: 'Tablero', icono: '▦' },
  { ruta: '/estadisticas', texto: 'Estadísticas', icono: '∑' },
  { ruta: '/fincas', texto: 'Fincas', icono: '⌂' },
  { ruta: '/evaluaciones', texto: 'Evaluaciones', icono: '✓' },
  { ruta: '/parametrizacion', texto: 'Parametrización', icono: '⚙', roles: ['ADMIN'] },
  { ruta: '/admin/usuarios', texto: 'Usuarios', icono: '👤', roles: ['ADMIN'] },
  { ruta: '/admin/catalogos', texto: 'Catálogos', icono: '☰', roles: ['ADMIN'] },
  { ruta: '/admin/auditoria', texto: 'Auditoría', icono: '⌕', roles: ['ADMIN'] },
];

const NOMBRE_ROL: Record<RolCodigo, string> = { ADMIN: 'Administrador', EVALUADOR: 'Evaluador', CONSULTOR: 'Consultor externo' };

/** Estructura principal: barra lateral, barra superior y notificaciones (RF40). */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe],
  template: `
    <a class="skip" href="#contenido">Saltar al contenido</a>
    <aside class="sidebar" [class.abierta]="menuAbierto()">
      <div class="marca">
        <span class="logo" aria-hidden="true">🐇</span>
        <div>
          <strong>ICA Bienestar</strong>
          <small>Evaluación de bienestar animal</small>
        </div>
      </div>
      <nav aria-label="Menú principal">
        @for (item of menu(); track item.ruta) {
          <a [routerLink]="item.ruta" routerLinkActive="activo" (click)="menuAbierto.set(false)">
            <span class="icono" aria-hidden="true">{{ item.icono }}</span>{{ item.texto }}
          </a>
        }
      </nav>
      <p class="pie small">Especie del grupo: <strong>Conejos</strong></p>
    </aside>
    @if (menuAbierto()) {
      <div class="velo" (click)="menuAbierto.set(false)" aria-hidden="true"></div>
    }

    <div class="principal">
      <header class="topbar">
        <button class="btn btn-ghost menu-btn" type="button" (click)="menuAbierto.set(!menuAbierto())" aria-label="Abrir menú">☰</button>
        <span class="spacer"></span>
        <div class="notif">
          <button class="btn btn-ghost" type="button" (click)="toggleNotificaciones()" [attr.aria-expanded]="verNotificaciones()" aria-label="Notificaciones">
            🔔 @if (noLeidas() > 0) {<span class="contador">{{ noLeidas() }}</span>}
          </button>
          @if (verNotificaciones()) {
            <div class="panel card" role="dialog" aria-label="Notificaciones">
              <h3>Notificaciones</h3>
              @for (n of notificaciones(); track n.id) {
                <button type="button" class="item" [class.nueva]="!n.leida" (click)="abrir(n)">
                  <strong>{{ n.titulo }}</strong>
                  <span>{{ n.mensaje }}</span>
                  <small class="muted">{{ n.creadoEn | date: 'short' }}</small>
                </button>
              } @empty {
                <p class="muted small">No tiene notificaciones.</p>
              }
            </div>
          }
        </div>
        <div class="usuario">
          <strong>{{ auth.usuario()?.nombre }}</strong>
          <small>{{ rolNombre() }}</small>
        </div>
        <button class="btn btn-sm" type="button" (click)="auth.logout()">Salir</button>
      </header>
      <main id="contenido" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    :host { display: flex; min-height: 100vh; }
    .skip { position: absolute; left: -999px; top: 0; background: #fff; padding: .5rem; z-index: 100; }
    .skip:focus { left: .5rem; }
    .sidebar { width: 240px; flex-shrink: 0; background: var(--primary-dark); color: #e6f2ea; display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; }
    .marca { display: flex; gap: .6rem; align-items: center; padding: 1.1rem 1rem; border-bottom: 1px solid rgba(255,255,255,.1); }
    .marca .logo { font-size: 1.7rem; background: rgba(255,255,255,.12); border-radius: 10px; width: 44px; height: 44px; display: grid; place-items: center; }
    .marca small { display: block; opacity: .75; font-size: .75rem; }
    nav { display: flex; flex-direction: column; padding: .75rem .5rem; gap: 2px; flex: 1; }
    nav a { display: flex; gap: .6rem; align-items: center; padding: .6rem .75rem; color: inherit; text-decoration: none; border-radius: 8px; font-weight: 500; }
    nav a:hover { background: rgba(255,255,255,.08); }
    nav a.activo { background: #fff; color: var(--primary-dark); font-weight: 700; }
    .icono { width: 1.3rem; text-align: center; }
    .pie { padding: 1rem; opacity: .8; margin: 0; }
    .principal { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .topbar { display: flex; align-items: center; gap: .75rem; padding: .6rem 1.25rem; background: var(--surface); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 20; }
    .usuario { display: flex; flex-direction: column; line-height: 1.2; text-align: right; }
    .usuario small { color: var(--muted); }
    main { padding: 1.5rem; max-width: 1280px; width: 100%; margin: 0 auto; }
    main:focus { box-shadow: none; }
    .notif { position: relative; }
    .contador { background: var(--danger); color: #fff; border-radius: 999px; font-size: .7rem; padding: 0 .4rem; margin-left: .2rem; }
    .panel { position: absolute; right: 0; top: 110%; width: 340px; max-height: 420px; overflow: auto; z-index: 50; }
    .item { display: flex; flex-direction: column; gap: .15rem; width: 100%; text-align: left; border: none; background: none; padding: .55rem; border-radius: 8px; cursor: pointer; font: inherit; }
    .item:hover { background: #f3f6f3; }
    .item.nueva { background: var(--primary-soft); }
    .item span { font-size: .85rem; }
    .menu-btn { display: none; }
    .velo { display: none; }
    @media (max-width: 900px) {
      .sidebar { position: fixed; left: 0; top: 0; z-index: 60; transform: translateX(-100%); transition: transform .2s; }
      .sidebar.abierta { transform: none; }
      .velo { display: block; position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 55; }
      .menu-btn { display: inline-flex; }
      main { padding: 1rem; }
      .usuario small { display: none; }
      .panel { position: fixed; left: 1rem; right: 1rem; width: auto; top: 60px; }
    }
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly menuAbierto = signal(false);
  protected readonly verNotificaciones = signal(false);
  protected readonly notificaciones = signal<Notificacion[]>([]);
  protected readonly noLeidas = computed(() => this.notificaciones().filter((n) => !n.leida).length);
  protected readonly menu = computed(() => MENU.filter((m) => !m.roles || this.auth.tieneRol(...m.roles)));
  protected readonly rolNombre = computed(() => NOMBRE_ROL[this.auth.usuario()?.rol ?? 'CONSULTOR']);
  private intervalo?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.cargarNotificaciones();
    this.intervalo = setInterval(() => this.cargarNotificaciones(), 60000);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.verNotificaciones.set(false));
  }

  ngOnDestroy() {
    clearInterval(this.intervalo);
  }

  toggleNotificaciones() {
    this.verNotificaciones.update((v) => !v);
    if (this.verNotificaciones()) this.cargarNotificaciones();
  }

  async abrir(n: Notificacion) {
    if (!n.leida) {
      await this.api.patch(`/notificaciones/${n.id}/leida`, {});
      this.notificaciones.update((l) => l.map((x) => (x.id === n.id ? { ...x, leida: true } : x)));
    }
    if (n.enlace) this.router.navigateByUrl(n.enlace);
  }

  private async cargarNotificaciones() {
    try {
      this.notificaciones.set(await this.api.get<Notificacion[]>('/notificaciones'));
    } catch {
      /* la campana no debe interrumpir la navegación */
    }
  }
}
