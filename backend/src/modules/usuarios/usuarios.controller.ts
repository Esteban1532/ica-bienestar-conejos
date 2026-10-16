import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuario.dto';
import { UsuariosService } from './usuarios.service';

/** RF02 / RF03 - Gestión de usuarios y roles (solo administrador). */
@Controller('usuarios')
@Roles(RolCodigo.ADMIN)
export class UsuariosController {
  constructor(private readonly service: UsuariosService) {}

  @Get()
  listar() {
    return this.service.listar();
  }

  @Get('roles')
  roles() {
    return this.service.listarRoles();
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.service.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearUsuarioDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crear(dto, user.id);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarUsuarioDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizar(id, dto, user.id);
  }
}
