import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo, TipoCatalogo } from '../../common/enums';
import { ActualizarCatalogoItemDto, ActualizarEspecieDto, CrearCatalogoItemDto, CrearEspecieDto } from './catalogo.dto';
import { CatalogosService } from './catalogos.service';

@Controller('catalogos')
export class CatalogosController {
  constructor(private readonly service: CatalogosService) {}

  @Get('especies')
  especies(@Query('todas') todas?: string) {
    return this.service.listarEspecies(todas !== 'true');
  }

  @Post('especies')
  @Roles(RolCodigo.ADMIN)
  crearEspecie(@Body() dto: CrearEspecieDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crearEspecie(dto, user.id);
  }

  @Patch('especies/:id')
  @Roles(RolCodigo.ADMIN)
  actualizarEspecie(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarEspecieDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizarEspecie(id, dto, user.id);
  }

  @Get('items')
  items(@Query('tipo') tipo?: TipoCatalogo, @Query('padreId') padreId?: string, @Query('todos') todos?: string) {
    return this.service.listarItems(tipo, padreId ? Number(padreId) : undefined, todos !== 'true');
  }

  @Post('items')
  @Roles(RolCodigo.ADMIN)
  crearItem(@Body() dto: CrearCatalogoItemDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crearItem(dto, user.id);
  }

  @Patch('items/:id')
  @Roles(RolCodigo.ADMIN)
  actualizarItem(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarCatalogoItemDto, @CurrentUser() user: UsuarioActual) {
    return this.service.actualizarItem(id, dto, user.id);
  }
}
