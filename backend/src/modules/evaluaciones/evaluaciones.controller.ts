import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { CambioEstadoDto, CrearEvaluacionDto, GuardarRespuestasDto } from './evaluacion.dto';
import { EvaluacionesService } from './evaluaciones.service';
import { EstadoAnalisis } from '../recomendaciones/vision';

@Controller('evaluaciones')
export class EvaluacionesController {
  constructor(private readonly service: EvaluacionesService) {}

  @Get()
  listar(
    @CurrentUser() user: UsuarioActual,
    @Query('fincaId') fincaId?: string,
    @Query('especieId') especieId?: string,
    @Query('municipioId') municipioId?: string,
    @Query('estado') estado?: string,
    @Query('nivel') nivel?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    return this.service.listar(
      {
        fincaId: fincaId ? Number(fincaId) : undefined,
        especieId: especieId ? Number(especieId) : undefined,
        municipioId: municipioId ? Number(municipioId) : undefined,
        estado,
        nivel,
        desde,
        hasta,
      },
      user,
    );
  }

  @Get('comparar')
  comparar(@Query('ids') ids: string, @CurrentUser() user: UsuarioActual) {
    const lista = (ids ?? '').split(',').map(Number).filter(Boolean);
    if (lista.length < 2) throw new BadRequestException('Indique al menos dos evaluaciones');
    return this.service.comparar(lista, user);
  }

  @Get(':id')
  detalle(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.detalle(id, user);
  }

  @Get(':id/faltantes')
  faltantes(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.faltantes(id, user);
  }

  @Post()
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  crear(@Body() dto: CrearEvaluacionDto, @CurrentUser() user: UsuarioActual) {
    return this.service.crear(dto, user);
  }

  @Patch(':id/respuestas')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  guardar(@Param('id', ParseIntPipe) id: number, @Body() dto: GuardarRespuestasDto, @CurrentUser() user: UsuarioActual) {
    return this.service.guardarRespuestas(id, dto, user);
  }

  @Post(':id/finalizar')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  finalizar(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual) {
    return this.service.finalizar(id, user);
  }

  @Post(':id/estado')
  @Roles(RolCodigo.ADMIN)
  cambiarEstado(@Param('id', ParseIntPipe) id: number, @Body() dto: CambioEstadoDto, @CurrentUser() user: UsuarioActual) {
    return this.service.cambiarEstado(id, dto, user);
  }

  @Post(':id/evidencias')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  @UseInterceptors(FileInterceptor('archivo'))
  subirEvidencia(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() archivo: Express.Multer.File,
    @Body('preguntaId') preguntaId: string | undefined,
    @CurrentUser() user: UsuarioActual,
  ) {
    if (!archivo) throw new BadRequestException('Debe adjuntar un archivo');
    return this.service.agregarEvidencia(id, archivo, preguntaId ? Number(preguntaId) : undefined, user);
  }

  @Get('evidencias/:evidenciaId/archivo')
  async descargarEvidencia(
    @Param('evidenciaId', ParseIntPipe) evidenciaId: number,
    @CurrentUser() user: UsuarioActual,
    @Res() res: Response,
  ) {
    const evidencia = await this.service.obtenerEvidencia(evidenciaId, user);
    const enLinea = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(evidencia.mimeType);
    res.setHeader('Content-Type', evidencia.mimeType);
    res.setHeader('Content-Disposition', `${enLinea ? 'inline' : 'attachment'}; filename="${encodeURIComponent(evidencia.nombreOriginal)}"`);
    // Evita que el navegador interprete el archivo como HTML/script (XSS almacenado).
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    // El archivo puede estar en disco o en la base de datos (EVIDENCIAS_EN_BD).
    res.send(await this.service.leerArchivo(evidencia));
  }

  /** Paso 4 - Análisis de una foto de evidencia con IA (sugerencia que el evaluador confirma). */
  @Post('evidencias/:evidenciaId/analizar')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  analizarEvidencia(@Param('evidenciaId', ParseIntPipe) evidenciaId: number, @CurrentUser() user: UsuarioActual) {
    return this.service.analizarEvidencia(evidenciaId, user);
  }

  /** Paso 4 - Decisión del evaluador sobre el análisis: APLICADA o DESCARTADA. */
  @Post('evidencias/:evidenciaId/analisis')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  decidirAnalisis(
    @Param('evidenciaId', ParseIntPipe) evidenciaId: number,
    @Body('estado') estado: EstadoAnalisis,
    @CurrentUser() user: UsuarioActual,
  ) {
    return this.service.decidirAnalisis(evidenciaId, estado, user);
  }

  @Delete('evidencias/:evidenciaId')
  @Roles(RolCodigo.ADMIN, RolCodigo.EVALUADOR)
  eliminarEvidencia(@Param('evidenciaId', ParseIntPipe) evidenciaId: number, @CurrentUser() user: UsuarioActual) {
    return this.service.eliminarEvidencia(evidenciaId, user);
  }
}
