import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TipoCatalogo } from '../../common/enums';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { ActualizarCatalogoItemDto, ActualizarEspecieDto, CrearCatalogoItemDto, CrearEspecieDto } from './catalogo.dto';
import { CatalogoItem } from './catalogo-item.entity';
import { Especie } from './especie.entity';

@Injectable()
export class CatalogosService {
  constructor(
    @InjectRepository(Especie) private readonly especies: Repository<Especie>,
    @InjectRepository(CatalogoItem) private readonly items: Repository<CatalogoItem>,
    private readonly auditoria: AuditoriaService,
  ) {}

  // ----- Especies (RF38: activar / desactivar sin afectar la operación) -----
  listarEspecies(soloActivas: boolean) {
    return this.especies.find({ where: soloActivas ? { activa: true } : {}, order: { nombre: 'ASC' } });
  }

  async crearEspecie(dto: CrearEspecieDto, actorId: number) {
    const especie = await this.especies.save(this.especies.create(dto));
    await this.auditoria.registrar(actorId, 'CREAR', 'Especie', especie.id, dto);
    return especie;
  }

  async actualizarEspecie(id: number, dto: ActualizarEspecieDto, actorId: number) {
    const especie = await this.especies.findOneBy({ id });
    if (!especie) throw new NotFoundException('Especie no encontrada');
    Object.assign(especie, dto);
    await this.auditoria.registrar(actorId, 'EDITAR', 'Especie', id, dto);
    return this.especies.save(especie);
  }

  // ----- Catálogos genéricos (RF35) -----
  listarItems(tipo?: TipoCatalogo, padreId?: number, soloActivos = true) {
    return this.items.find({
      where: {
        ...(tipo ? { tipo } : {}),
        ...(padreId ? { padre: { id: padreId } } : {}),
        ...(soloActivos ? { activo: true } : {}),
      },
      relations: { padre: true },
      order: { nombre: 'ASC' },
    });
  }

  async crearItem(dto: CrearCatalogoItemDto, actorId: number) {
    const { padreId, ...datos } = dto;
    const item = await this.items.save(this.items.create({ ...datos, padre: padreId ? { id: padreId } : null }));
    await this.auditoria.registrar(actorId, 'CREAR', 'CatalogoItem', item.id, dto);
    return item;
  }

  async actualizarItem(id: number, dto: ActualizarCatalogoItemDto, actorId: number) {
    const item = await this.items.findOneBy({ id });
    if (!item) throw new NotFoundException('Ítem de catálogo no encontrado');
    const { padreId, ...datos } = dto;
    Object.assign(item, datos);
    if (padreId !== undefined) item.padre = padreId ? ({ id: padreId } as CatalogoItem) : null;
    await this.auditoria.registrar(actorId, 'EDITAR', 'CatalogoItem', id, dto);
    return this.items.save(item);
  }
}
