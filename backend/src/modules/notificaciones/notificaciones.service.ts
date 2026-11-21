import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RolCodigo } from '../../common/enums';
import { escaparHtml } from '../../common/html';
import { MailService } from '../../common/mail/mail.service';
import { Usuario } from '../usuarios/usuario.entity';
import { Notificacion } from './notificacion.entity';

/** RF40 - Notificaciones en plataforma y por correo. */
@Injectable()
export class NotificacionesService {
  constructor(
    @InjectRepository(Notificacion) private readonly repo: Repository<Notificacion>,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly mail: MailService,
  ) {}

  async notificar(usuarioId: number, titulo: string, mensaje: string, enlace?: string, porCorreo = false) {
    await this.repo.save(this.repo.create({ usuario: { id: usuarioId }, titulo, mensaje, enlace: enlace ?? null }));
    if (porCorreo) {
      const u = await this.usuarios.findOneBy({ id: usuarioId });
      if (u) await this.mail.enviar(u.email, titulo, `<p>${escaparHtml(mensaje)}</p>`);
    }
  }

  async notificarRol(rol: RolCodigo, titulo: string, mensaje: string, enlace?: string) {
    const destinatarios = await this.usuarios.find({ where: { rol: { codigo: rol }, activo: true } });
    for (const u of destinatarios) await this.notificar(u.id, titulo, mensaje, enlace, true);
  }

  misNotificaciones(usuarioId: number) {
    return this.repo.find({ where: { usuario: { id: usuarioId } }, order: { creadoEn: 'DESC' }, take: 50 });
  }

  marcarLeida(usuarioId: number, id: number) {
    return this.repo.update({ id, usuario: { id: usuarioId } }, { leida: true });
  }
}
