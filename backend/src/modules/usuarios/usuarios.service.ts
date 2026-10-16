import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { RolCodigo } from '../../common/enums';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Rol } from './rol.entity';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuario.dto';
import { Usuario } from './usuario.entity';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    @InjectRepository(Rol) private readonly roles: Repository<Rol>,
    private readonly auditoria: AuditoriaService,
  ) {}

  listar() {
    return this.repo.find({ order: { nombre: 'ASC' } });
  }

  listarRoles() {
    return this.roles.find();
  }

  async obtener(id: number) {
    const u = await this.repo.findOneBy({ id });
    if (!u) throw new NotFoundException('Usuario no encontrado');
    return u;
  }

  /** Incluye el hash de contraseña (solo para autenticación). */
  buscarConPassword(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.rol', 'rol')
      .where('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();
  }

  async crear(dto: CrearUsuarioDto, actorId: number | null) {
    if (await this.repo.findOneBy({ email: dto.email.toLowerCase() })) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
    const usuario = this.repo.create({
      nombre: dto.nombre,
      email: dto.email.toLowerCase(),
      passwordHash: await bcrypt.hash(dto.password, 10),
      rol: await this.rolPorCodigo(dto.rol),
    });
    const guardado = await this.repo.save(usuario);
    await this.auditoria.registrar(actorId, 'CREAR', 'Usuario', guardado.id, { email: guardado.email });
    return this.obtener(guardado.id);
  }

  async actualizar(id: number, dto: ActualizarUsuarioDto, actorId: number) {
    const usuario = await this.obtener(id);
    if (dto.nombre) usuario.nombre = dto.nombre;
    if (dto.email) usuario.email = dto.email.toLowerCase();
    if (dto.rol) usuario.rol = await this.rolPorCodigo(dto.rol);
    if (dto.activo !== undefined) usuario.activo = dto.activo;
    if (dto.password) usuario.passwordHash = await bcrypt.hash(dto.password, 10);
    await this.repo.save(usuario);
    await this.auditoria.registrar(actorId, dto.activo === false ? 'INACTIVAR' : 'EDITAR', 'Usuario', id);
    return this.obtener(id);
  }

  async guardarTokenRecuperacion(id: number, token: string | null, expira: Date | null) {
    await this.repo.update(id, { resetToken: token, resetExpira: expira });
  }

  buscarPorToken(token: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect(['u.resetToken', 'u.resetExpira'])
      .where('u.resetToken = :token', { token })
      .getOne();
  }

  async cambiarPassword(id: number, password: string) {
    await this.repo.update(id, {
      passwordHash: await bcrypt.hash(password, 10),
      resetToken: null,
      resetExpira: null,
    });
  }

  private async rolPorCodigo(codigo: RolCodigo) {
    const rol = await this.roles.findOneBy({ codigo });
    if (!rol) throw new NotFoundException(`Rol ${codigo} no existe`);
    return rol;
  }
}
