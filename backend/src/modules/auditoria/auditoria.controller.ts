import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators';
import { RolCodigo } from '../../common/enums';
import { AuditoriaService } from './auditoria.service';

@Controller('auditoria')
@Roles(RolCodigo.ADMIN)
export class AuditoriaController {
  constructor(private readonly service: AuditoriaService) {}

  @Get()
  listar(@Query('entidad') entidad?: string, @Query('entidadId') entidadId?: string) {
    return this.service.listar({ entidad, entidadId: entidadId ? Number(entidadId) : undefined });
  }
}
