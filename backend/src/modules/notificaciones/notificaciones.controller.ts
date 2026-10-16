import { Controller, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { CurrentUser, UsuarioActual } from '../../common/decorators';
import { NotificacionesService } from './notificaciones.service';

@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly service: NotificacionesService) {}

  @Get()
  listar(@CurrentUser() user: UsuarioActual) {
    return this.service.misNotificaciones(user.id);
  }

  @Patch(':id/leida')
  leer(@CurrentUser() user: UsuarioActual, @Param('id', ParseIntPipe) id: number) {
    return this.service.marcarLeida(user.id, id);
  }
}
