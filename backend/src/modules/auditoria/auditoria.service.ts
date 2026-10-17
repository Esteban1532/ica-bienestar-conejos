import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Auditoria } from './auditoria.entity';

@Injectable()
export class AuditoriaService {
  constructor(@InjectRepository(Auditoria) private readonly repo: Repository<Auditoria>) {}

  registrar(usuarioId: number | null, accion: string, entidad: string, entidadId: number | null, detalle?: unknown) {
    return this.repo.save(
      this.repo.create({
        usuario: usuarioId ? { id: usuarioId } : null,
        accion,
        entidad,
        entidadId,
        detalle: detalle ?? null,
      }),
    );
  }

  listar(filtro: { entidad?: string; entidadId?: number }) {
    return this.repo.find({
      where: {
        ...(filtro.entidad ? { entidad: filtro.entidad } : {}),
        ...(filtro.entidadId ? { entidadId: filtro.entidadId } : {}),
      },
      order: { fecha: 'DESC' },
      take: 200,
    });
  }
}
