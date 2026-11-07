import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { ActualizarAccionDto, ActualizarRecomendacionDto, CrearAccionDto, CrearRecomendacionDto } from './recomendacion.dto';
import { RecomendacionesService } from './recomendaciones.service';

@Controller()
export class RecomendacionesController {
  constructor(private readonly service: RecomendacionesService) {}

  /** Diagnóstico del servicio de IA (sin exponer la clave). */
  @Get('recomendaciones/ia/estado')
  @Roles(RolCodigo.ADMIN)
  estadoIa() {
    return this.service.estadoIa();
  }

  @Get('evaluaciones/:id/recomendaciones')
  listar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.listar(id, user);
  }

  @Post('evaluaciones/:id/recomendaciones/generar')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  generar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.generar(id, user);
  }

  @Post('evaluaciones/:id/recomendaciones')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  crear(@Param('id', ParseIntPipe) id: number, @Body() dto: CrearRecomendacionDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crear(id, dto, user);
  }

  @Patch('recomendaciones/:id')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarRecomendacionDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizar(id, dto, user);
  }

  /** Paso 3 - Aceptar sin cambios una recomendación automática. */
  @Post('recomendaciones/:id/aceptar')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  aceptar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.aceptar(id, user);
  }

  @Delete('recomendaciones/:id')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  eliminar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.eliminar(id, user);
  }

  @Post('recomendaciones/:id/accion')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  convertir(@Param('id', ParseIntPipe) id: number, @Body('responsable') responsable: string, @CurrentUser() user: UsuarioActual) {
    return this.service.convertirEnAccion(id, responsable || 'Propietario de la finca', user);
  }

  // ----- Plan de mejora (RF27) -----
  @Get('evaluaciones/:id/plan-mejora')
  plan(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.listarAcciones(id, user);
  }

  @Post('evaluaciones/:id/plan-mejora')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  crearAccion(@Param('id', ParseIntPipe) id: number, @Body() dto: CrearAccionDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crearAccion(id, dto, user);
  }

  @Patch('plan-mejora/:id')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  actualizarAccion(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarAccionDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizarAccion(id, dto, user);
  }

  @Delete('plan-mejora/:id')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  eliminarAccion(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.eliminarAccion(id, user);
  }
}
