import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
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
import { Checklist } from './checklist.entity';
import { Criterio } from './criterio.entity';
import { Dimension } from './dimension.entity';
import { Pregunta } from './pregunta.entity';

const ORDEN_ARBOL = {
  dimensiones: { orden: 'ASC', criterios: { orden: 'ASC', preguntas: { orden: 'ASC' } } },
} as const;

/**
 * RF09-RF12 / RNF17 / RNF28 - Parametrización de listas de chequeo por especie.
 * Una versión que ya tiene evaluaciones no se modifica: se clona en una nueva versión.
 */
@Injectable()
export class ChecklistsService {
  constructor(
    @InjectRepository(Checklist) private readonly checklists: Repository<Checklist>,
    @InjectRepository(Dimension) private readonly dimensiones: Repository<Dimension>,
    @InjectRepository(Criterio) private readonly criterios: Repository<Criterio>,
    @InjectRepository(Pregunta) private readonly preguntas: Repository<Pregunta>,
    @InjectRepository(Evaluacion) private readonly evaluaciones: Repository<Evaluacion>,
    private readonly dataSource: DataSource,
    private readonly auditoria: AuditoriaService,
  ) {}

  listar(especieId?: number) {
    return this.checklists.find({
      where: especieId ? { especie: { id: especieId } } : {},
      order: { version: 'DESC' },
    });
  }

  async obtenerArbol(id: number) {
    const checklist = await this.checklists.findOne({
      where: { id },
      relations: { dimensiones: { criterios: { preguntas: true } } },
      order: ORDEN_ARBOL,
    });
    if (!checklist) throw new NotFoundException('Lista de chequeo no encontrada');
    return checklist;
  }

  /** RF14 - Checklist vigente de la especie. */
  async vigente(especieId: number) {
    const checklist = await this.checklists.findOne({ where: { especie: { id: especieId }, activa: true } });
    if (!checklist) throw new NotFoundException('La especie no tiene una lista de chequeo vigente');
    return this.obtenerArbol(checklist.id);
  }

  async crear(dto: CrearChecklistDto, actorId: number) {
    const ultima = await this.checklists.findOne({
      where: { especie: { id: dto.especieId } },
      order: { version: 'DESC' },
    });
    const { especieId, ...datos } = dto;
    const checklist = await this.checklists.save(
      this.checklists.create({ ...datos, especie: { id: especieId }, version: (ultima?.version ?? 0) + 1 }),
    );
    await this.auditoria.registrar(actorId, 'CREAR', 'Checklist', checklist.id);
    return checklist;
  }

  async actualizar(id: number, dto: ActualizarChecklistDto, actorId: number) {
    await this.asegurarEditable(id);
    const { especieId: _ignorado, ...datos } = dto;
    await this.checklists.update(id, datos);
    await this.auditoria.registrar(actorId, 'EDITAR', 'Checklist', id, datos);
    return this.obtenerArbol(id);
  }

  /** Publica una versión como vigente y desactiva las demás de la misma especie. */
  async activar(id: number, actorId: number) {
    const checklist = await this.obtenerArbol(id);
    const totalPreguntas = checklist.dimensiones.flatMap((d) => d.criterios).flatMap((c) => c.preguntas).length;
    if (!totalPreguntas) throw new BadRequestException('La lista de chequeo no tiene preguntas');
    await this.dataSource.transaction(async (m) => {
      await m.update(Checklist, { especie: { id: checklist.especie.id } }, { activa: false });
      await m.update(Checklist, id, { activa: true });
    });
    await this.auditoria.registrar(actorId, 'ACTIVAR', 'Checklist', id);
    return this.obtenerArbol(id);
  }

  /** RNF28 - Crea una nueva versión copiando toda la estructura. */
  async clonar(id: number, actorId: number) {
    const origen = await this.obtenerArbol(id);
    const ultima = await this.checklists.findOne({
      where: { especie: { id: origen.especie.id } },
      order: { version: 'DESC' },
    });
    const copia = this.checklists.create({
      especie: origen.especie,
      nombre: origen.nombre,
      fuente: origen.fuente,
      umbralCertificacion: origen.umbralCertificacion,
      version: (ultima?.version ?? 0) + 1,
      activa: false,
      dimensiones: origen.dimensiones.map((d) =>
        this.dimensiones.create({
          nombre: d.nombre,
          descripcion: d.descripcion,
          orden: d.orden,
          peso: d.peso,
          criterios: d.criterios.map((c) =>
            this.criterios.create({
              nombre: c.nombre,
              orden: c.orden,
              peso: c.peso,
              preguntas: c.preguntas.map(({ id: _id, creadoEn: _c, actualizadoEn: _a, criterio: _cr, ...p }) =>
                this.preguntas.create(p),
              ),
            }),
          ),
        }),
      ),
    });
    const guardada = await this.checklists.save(copia);
    await this.auditoria.registrar(actorId, 'CLONAR', 'Checklist', guardada.id, { origen: id });
    return this.obtenerArbol(guardada.id);
  }

  // ----- Dimensiones -----
  async agregarDimension(checklistId: number, dto: DimensionDto) {
    await this.asegurarEditable(checklistId);
    return this.dimensiones.save(this.dimensiones.create({ ...dto, checklist: { id: checklistId } }));
  }

  async actualizarDimension(id: number, dto: ActualizarDimensionDto) {
    const d = await this.dimensiones.findOne({ where: { id }, relations: { checklist: true } });
    if (!d) throw new NotFoundException('Dimensión no encontrada');
    await this.asegurarEditable(d.checklist.id);
    await this.dimensiones.update(id, dto);
    return this.dimensiones.findOneBy({ id });
  }

  async eliminarDimension(id: number) {
    const d = await this.dimensiones.findOne({ where: { id }, relations: { checklist: true } });
    if (!d) throw new NotFoundException('Dimensión no encontrada');
    await this.asegurarEditable(d.checklist.id);
    await this.dimensiones.delete(id);
    return { eliminado: true };
  }

  // ----- Criterios -----
  async agregarCriterio(dimensionId: number, dto: CriterioDto) {
    const d = await this.dimensiones.findOne({ where: { id: dimensionId }, relations: { checklist: true } });
    if (!d) throw new NotFoundException('Dimensión no encontrada');
    await this.asegurarEditable(d.checklist.id);
    return this.criterios.save(this.criterios.create({ ...dto, dimension: { id: dimensionId } }));
  }

  async actualizarCriterio(id: number, dto: ActualizarCriterioDto) {
    await this.asegurarEditable(await this.checklistDeCriterio(id));
    await this.criterios.update(id, dto);
    return this.criterios.findOneBy({ id });
  }

  async eliminarCriterio(id: number) {
    await this.asegurarEditable(await this.checklistDeCriterio(id));
    await this.criterios.delete(id);
    return { eliminado: true };
  }

  // ----- Preguntas -----
  async agregarPregunta(criterioId: number, dto: PreguntaDto) {
    await this.asegurarEditable(await this.checklistDeCriterio(criterioId));
    return this.preguntas.save(this.preguntas.create({ ...dto, criterio: { id: criterioId } }));
  }

  async actualizarPregunta(id: number, dto: ActualizarPreguntaDto) {
    const p = await this.preguntas.findOne({ where: { id }, relations: { criterio: true } });
    if (!p) throw new NotFoundException('Pregunta no encontrada');
    await this.asegurarEditable(await this.checklistDeCriterio(p.criterio.id));
    await this.preguntas.update(id, dto);
    return this.preguntas.findOneBy({ id });
  }

  async eliminarPregunta(id: number) {
    const p = await this.preguntas.findOne({ where: { id }, relations: { criterio: true } });
    if (!p) throw new NotFoundException('Pregunta no encontrada');
    await this.asegurarEditable(await this.checklistDeCriterio(p.criterio.id));
    await this.preguntas.delete(id);
    return { eliminado: true };
  }

  private async checklistDeCriterio(criterioId: number) {
    const c = await this.criterios.findOne({
      where: { id: criterioId },
      relations: { dimension: { checklist: true } },
    });
    if (!c) throw new NotFoundException('Criterio no encontrado');
    return c.dimension.checklist.id;
  }

  private async asegurarEditable(checklistId: number) {
    const usadas = await this.evaluaciones.count({ where: { checklist: { id: checklistId } } });
    if (usadas > 0) {
      throw new BadRequestException(
        'Esta versión ya tiene evaluaciones asociadas. Clónela para crear una nueva versión editable.',
      );
    }
  }
}
