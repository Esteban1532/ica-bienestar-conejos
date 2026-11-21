import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { UsuarioActual } from '../../common/decorators';
import { escaparHtml } from '../../common/html';
import { MailService } from '../../common/mail/mail.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { UsuariosService } from '../usuarios/usuarios.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** RF01 / RNF05 - Valida credenciales (bcrypt) y emite un JWT. */
  async login(email: string, password: string) {
    const usuario = await this.usuarios.buscarConPassword(email);
    if (!usuario || !usuario.activo || !(await bcrypt.compare(password, usuario.passwordHash))) {
      throw new UnauthorizedException('Credenciales inválidas o usuario inactivo');
    }
    const payload: UsuarioActual = {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol.codigo,
    };
    await this.auditoria.registrar(usuario.id, 'LOGIN', 'Usuario', usuario.id);
    return { accessToken: await this.jwt.signAsync(payload), usuario: payload };
  }

  /** RF04 - Envía un enlace de recuperación (válido 1 hora). No revela si el correo existe. */
  async solicitarRecuperacion(email: string) {
    const usuario = await this.usuarios.buscarConPassword(email);
    if (usuario?.activo) {
      const token = randomBytes(32).toString('hex');
      await this.usuarios.guardarTokenRecuperacion(usuario.id, token, new Date(Date.now() + 60 * 60 * 1000));
      const base = (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:4200').replace(/\/$/, '');
      const enlace = `${base}/restablecer?token=${token}`;
      const enlaceHtml = escaparHtml(enlace);
      await this.mail.enviar(
        usuario.email,
        'Recuperación de contraseña - ICA Bienestar Animal',
        `<p>Hola ${escaparHtml(usuario.nombre)},</p><p>Para restablecer tu contraseña ingresa a: <a href="${enlaceHtml}">${enlaceHtml}</a></p><p>El enlace vence en 1 hora.</p>`,
      );
    }
    return { mensaje: 'Si el correo está registrado, recibirá instrucciones para restablecer la contraseña.' };
  }

  async restablecer(token: string, password: string) {
    const usuario = await this.usuarios.buscarPorToken(token);
    if (!usuario || !usuario.resetExpira || new Date(usuario.resetExpira) < new Date()) {
      throw new BadRequestException('El enlace de recuperación no es válido o expiró');
    }
    await this.usuarios.cambiarPassword(usuario.id, password);
    await this.auditoria.registrar(usuario.id, 'RESTABLECER_PASSWORD', 'Usuario', usuario.id);
    return { mensaje: 'Contraseña actualizada correctamente' };
  }
}
