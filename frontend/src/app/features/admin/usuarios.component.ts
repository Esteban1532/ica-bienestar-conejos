import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { Rol, RolCodigo, Usuario } from '../../core/models';
import { ToastService } from '../../core/toast.service';

/** RF02 / RF03 - Administración de usuarios y roles. */
@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-header">
      <div><h1>Usuarios</h1><p>Cree, edite, active o inactive usuarios y asigne su rol.</p></div>
    </div>
    <div class="grid" style="grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); align-items: start">
      <div class="card table-wrap">
        <table class="table">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Creado</th><th></th></tr></thead>
          <tbody>
            @for (u of usuarios(); track u.id) {
              <tr>
                <td>{{ u.nombre }}</td>
                <td>{{ u.email }}</td>
                <td>
                  <select [ngModel]="u.rol.codigo" (ngModelChange)="cambiarRol(u, $event)" [attr.aria-label]="'Rol de ' + u.nombre">
                    @for (r of roles(); track r.id) {<option [value]="r.codigo">{{ r.nombre }}</option>}
                  </select>
                </td>
                <td><span class="badge" [class.badge-ok]="u.activo" [class.badge-danger]="!u.activo">{{ u.activo ? 'Activo' : 'Inactivo' }}</span></td>
                <td>{{ u.creadoEn | date: 'shortDate' }}</td>
                <td><button class="btn btn-sm" type="button" (click)="alternarActivo(u)">{{ u.activo ? 'Inactivar' : 'Activar' }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <form class="card stack" #f="ngForm" (ngSubmit)="crear(f)">
        <h2>Nuevo usuario</h2>
        <div class="field"><label for="un">Nombre</label><input id="un" name="nombre" [(ngModel)]="nuevo.nombre" required minlength="3" /></div>
        <div class="field"><label for="ue">Correo</label><input id="ue" name="email" type="email" [(ngModel)]="nuevo.email" required email /></div>
        <div class="field"><label for="up">Contraseña temporal</label><input id="up" name="password" type="password" [(ngModel)]="nuevo.password" required minlength="8" autocomplete="new-password" /></div>
        <div class="field">
          <label for="ur">Rol</label>
          <select id="ur" name="rol" [(ngModel)]="nuevo.rol">@for (r of roles(); track r.id) {<option [value]="r.codigo">{{ r.nombre }}</option>}</select>
        </div>
        <button class="btn btn-primary" type="submit" [disabled]="f.invalid">Crear usuario</button>
      </form>
    </div>
  `,
})
export class UsuariosComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly roles = signal<Rol[]>([]);
  protected nuevo = { nombre: '', email: '', password: '', rol: 'EVALUADOR' as RolCodigo };

  async ngOnInit() {
    this.roles.set(await this.api.get<Rol[]>('/usuarios/roles'));
    await this.cargar();
  }

  async cargar() {
    this.usuarios.set(await this.api.get<Usuario[]>('/usuarios'));
  }

  async crear(f: NgForm) {
    try {
      await this.api.post('/usuarios', this.nuevo);
      this.toast.ok('Usuario creado');
      f.resetForm({ rol: 'EVALUADOR' });
      await this.cargar();
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }

  async cambiarRol(u: Usuario, rol: RolCodigo) {
    await this.actualizar(u, { rol }, 'Rol actualizado');
  }

  async alternarActivo(u: Usuario) {
    await this.actualizar(u, { activo: !u.activo }, u.activo ? 'Usuario inactivado' : 'Usuario activado');
  }

  private async actualizar(u: Usuario, cambios: object, mensaje: string) {
    try {
      const act = await this.api.patch<Usuario>(`/usuarios/${u.id}`, cambios);
      this.usuarios.update((l) => l.map((x) => (x.id === u.id ? act : x)));
      this.toast.ok(mensaje);
    } catch (e) {
      this.toast.error(ApiService.mensaje(e));
    }
  }
}
