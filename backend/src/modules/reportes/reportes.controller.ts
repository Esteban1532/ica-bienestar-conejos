import { Controller, Get, Param, ParseIntPipe, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Roles, UsuarioActual } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { FiltroEvaluaciones } from '../evaluaciones/evaluacion.dto';
import { ReportesService } from './reportes.service';

function filtroDesdeQuery(q: Record<string, string | undefined>): FiltroEvaluaciones {
  const num = (v?: string) => (v ? Number(v) : undefined);
  return {
    fincaId: num(q.fincaId),
    especieId: num(q.especieId),
    municipioId: num(q.municipioId),
    estado: q.estado,
    nivel: q.nivel,
    desde: q.desde,
    hasta: q.hasta,
  };
}

@Controller('reportes')
export class ReportesController {
  constructor(private readonly service: ReportesService) {}

  @Get('tablero')
  tablero(@Query() q: Record<string, string>, @CurrentUser() user: UsuarioActual) {
    return this.service.tablero(filtroDesdeQuery(q), user);
  }

  /** HU-25 - Resultados estadísticos (estadística descriptiva, cumplimiento por indicador y por libertad). */
  @Get('estadisticas')
  estadisticas(@Query() q: Record<string, string>, @CurrentUser() user: UsuarioActual) {
    return this.service.estadisticas(filtroDesdeQuery(q), user);
  }

  @Get('evaluaciones.csv')
  async csv(@Query() q: Record<string, string>, @CurrentUser() user: UsuarioActual, @Res() res: Response) {
    const csv = await this.service.exportarCsv(filtroDesdeQuery(q), user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="evaluaciones.csv"');
    res.send(csv);
  }

  /** Exportable de las recomendaciones (IA y reglas) con su revisión. */
  @Get('recomendaciones.csv')
  async recomendacionesCsv(@Query() q: Record<string, string>, @CurrentUser() user: UsuarioActual, @Res() res: Response) {
    const csv = await this.service.exportarRecomendacionesCsv(filtroDesdeQuery(q), user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="recomendaciones.csv"');
    res.send(csv);
  }

  /** Informe PDF del tablero (indicadores agregados y uso de la IA). */
  @Get('tablero.pdf')
  async tableroPdf(@Query() q: Record<string, string>, @CurrentUser() user: UsuarioActual, @Res() res: Response) {
    const pdf = await this.service.informeTableroPdf(filtroDesdeQuery(q), user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="informe-tablero.pdf"');
    res.send(pdf);
  }

  @Get('evaluaciones/:id/pdf')
  async pdf(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual, @Res() res: Response) {
    const pdf = await this.service.reportePdf(id, user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="evaluacion-${id}.pdf"`);
    res.send(pdf);
  }

  @Post('evaluaciones/:id/certificado')
  @Roles(RolCodigo.ADMIN)
  async certificado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: UsuarioActual, @Res() res: Response) {
    const { pdf, codigo, enviadoA } = await this.service.certificar(id, user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="certificado-${codigo}.pdf"`);
    res.setHeader('X-Certificado-Enviado-A', enviadoA ?? '');
    res.send(pdf);
  }
}
