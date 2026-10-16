import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { CatalogoItem } from '../catalogos/catalogo-item.entity';
import { Especie } from '../catalogos/especie.entity';
import { ActualizarFincaDto, CrearFincaDto } from './finca.dto';
import { Finca } from './finca.entity';
import { InventarioAnimal } from './inventario-animal.entity';

export interface FiltroFincas {
  q?: string;
  municipioId?: number;
  especieId?: number;
}

@Injectable()
export class FincasService {
  constructor(
    @InjectRepository(Finca) private readonly repo: Repository<Finca>,
    @InjectRepository(InventarioAnimal) private readonly inventario: Repository<InventarioAnimal>,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** RF33 - Búsqueda y filtrado de fincas. */
  async listar(filtro: FiltroFincas) {
    const qb = this.repo
      .createQueryBuilder('f')
      .leftJoinAndSelect('f.municipio', 'municipio')
      .leftJoinAndSelect('f.departamento', 'departamento')
      .leftJoinAndSelect('f.especies', 'especie')
      .leftJoinAndSelect('f.sistemaProductivo', 'sistemaProductivo')
      .orderBy('f.nombre', 'ASC');
    if (filtro.q) {
      const q = `%${filtro.q.toLowerCase()}%`;
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('LOWER(f.nombre) LIKE :q', { q })
            .orWhere('LOWER(f.propietario) LIKE :q')
            .orWhere('LOWER(f.vereda) LIKE :q')
            .orWhere('f.registroIca LIKE :q'),
        ),
      );
    }
    if (filtro.municipioId) qb.andWhere('municipio.id = :m', { m: filtro.municipioId });
    if (filtro.especieId) qb.andWhere('especie.id = :e', { e: filtro.especieId });
    return qb.getMany();
  }

  async obtener(id: number) {
    const finca = await this.repo.findOne({ where: { id }, relations: { creadoPor: true } });
    if (!finca) throw new NotFoundException('Finca no encontrada');
    return finca;
  }

  async crear(dto: CrearFincaDto, actorId: number) {
    const finca = this.repo.create({ creadoPor: { id: actorId } });
    this.aplicar(finca, dto);
    const guardada = await this.repo.save(finca);
    await this.auditoria.registrar(actorId, 'CREAR', 'Finca', guardada.id, { nombre: guardada.nombre });
    return this.obtener(guardada.id);
  }

  async actualizar(id: number, dto: ActualizarFincaDto, actorId: number) {
    const finca = await this.obtener(id);
    if (dto.inventario) {
      // El inventario se reemplaza completo con lo enviado.
      await this.inventario.delete({ finca: { id } });
    }
    this.aplicar(finca, dto);
    await this.repo.save(finca);
    await this.auditoria.registrar(actorId, 'EDITAR', 'Finca', id);
    return this.obtener(id);
  }

  async eliminar(id: number, actorId: number) {
    const finca = await this.obtener(id);
    await this.repo.remove(finca);
    await this.auditoria.registrar(actorId, 'ELIMINAR', 'Finca', id, { nombre: finca.nombre });
    return { eliminado: true };
  }

  private aplicar(finca: Finca, dto: ActualizarFincaDto) {
    const ref = (id?: number) => (id ? ({ id } as CatalogoItem) : null);
    const { departamentoId, municipioId, tipoProductorId, sistemaProductivoId, especieIds, inventario, ...datos } = dto;
    Object.assign(finca, datos);
    if (departamentoId !== undefined) finca.departamento = ref(departamentoId);
    if (municipioId !== undefined) finca.municipio = ref(municipioId);
    if (tipoProductorId !== undefined) finca.tipoProductor = ref(tipoProductorId);
    if (sistemaProductivoId !== undefined) finca.sistemaProductivo = ref(sistemaProductivoId);
    if (especieIds) finca.especies = especieIds.map((id) => ({ id }) as Especie);
    if (inventario) {
      finca.inventario = inventario.map((i) =>
        this.inventario.create({
          especie: { id: i.especieId },
          categoria: i.categoria,
          rangoEdad: i.rangoEdad,
          cantidad: i.cantidad,
        }),
      );
    }
  }
}
