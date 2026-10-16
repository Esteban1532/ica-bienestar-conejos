import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { ActualizarFincaDto, CrearFincaDto } from './finca.dto';
import { FincasService } from './fincas.service';

/** RF05-RF08 - Gestión de fincas, ubicación, especies e inventario. */
@Controller('fincas')
export class FincasController {
  constructor(private readonly service: FincasService) {}

  @Get()
  listar(@Query('q') q?: string, @Query('municipioId') municipioId?: string, @Query('especieId') especieId?: string) {
    return this.service.listar({
      q,
      municipioId: municipioId ? Number(municipioId) : undefined,
      especieId: especieId ? Number(especieId) : undefined,
    });
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.service.obtener(id);
  }

  @Post()
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  crear(@Body() dto: CrearFincaDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crear(dto, user.id);
  }

  @Patch(':id')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarFincaDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizar(id, dto, user.id);
  }

  @Delete(':id')
  @Roles(RolCodigo.ADMIN)
  eliminar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.eliminar(id, user.id);
  }
}
