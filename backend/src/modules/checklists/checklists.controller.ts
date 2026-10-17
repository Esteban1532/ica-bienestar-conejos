import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import {
  ActualizarChecklistDto,
  ActualizarCriterioDto,
  ActualizarDimensionDto,
  ActualizarPreguntaDto,
  CrearChecklistDto,
  CriterioDto,
  DimensionDto,
  PreguntaDto,
} from './checklist.dto';
import { ChecklistsService } from './checklists.service';

@Controller('checklists')
export class ChecklistsController {
  constructor(private readonly service: ChecklistsService) {}

  @Get()
  listar(@Query('especieId') especieId?: string) {
    return this.service.listar(especieId ? Number(especieId) : undefined);
  }

  @Get('vigente/:especieId')
  vigente(@Param('especieId', ParseIntPipe) especieId: number) {
    return this.service.vigente(especieId);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.service.obtenerArbol(id);
  }

  @Post()
  @Roles(RolCodigo.ADMIN)
  crear(@Body() dto: CrearChecklistDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crear(dto, user.id);
  }

  @Patch(':id')
  @Roles(RolCodigo.ADMIN)
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarChecklistDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizar(id, dto, user.id);
  }

  @Post(':id/activar')
  @Roles(RolCodigo.ADMIN)
  activar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.activar(id, user.id);
  }

  @Post(':id/clonar')
  @Roles(RolCodigo.ADMIN)
  clonar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.clonar(id, user.id);
  }

  @Post(':id/dimensiones')
  @Roles(RolCodigo.ADMIN)
  agregarDimension(@Param('id', ParseIntPipe) id: number, @Body() dto: DimensionDto) {
    return this.service.agregarDimension(id, dto);
  }

  @Patch('dimensiones/:id')
  @Roles(RolCodigo.ADMIN)
  actualizarDimension(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarDimensionDto) {
    return this.service.actualizarDimension(id, dto);
  }

  @Delete('dimensiones/:id')
  @Roles(RolCodigo.ADMIN)
  eliminarDimension(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminarDimension(id);
  }

  @Post('dimensiones/:id/criterios')
  @Roles(RolCodigo.ADMIN)
  agregarCriterio(@Param('id', ParseIntPipe) id: number, @Body() dto: CriterioDto) {
    return this.service.agregarCriterio(id, dto);
  }

  @Patch('criterios/:id')
  @Roles(RolCodigo.ADMIN)
  actualizarCriterio(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarCriterioDto) {
    return this.service.actualizarCriterio(id, dto);
  }

  @Delete('criterios/:id')
  @Roles(RolCodigo.ADMIN)
  eliminarCriterio(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminarCriterio(id);
  }

  @Post('criterios/:id/preguntas')
  @Roles(RolCodigo.ADMIN)
  agregarPregunta(@Param('id', ParseIntPipe) id: number, @Body() dto: PreguntaDto) {
    return this.service.agregarPregunta(id, dto);
  }

  @Patch('preguntas/:id')
  @Roles(RolCodigo.ADMIN)
  actualizarPregunta(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarPreguntaDto) {
    return this.service.actualizarPregunta(id, dto);
  }

  @Delete('preguntas/:id')
  @Roles(RolCodigo.ADMIN)
  eliminarPregunta(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminarPregunta(id);
  }
}
