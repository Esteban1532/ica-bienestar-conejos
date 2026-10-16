import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UsuarioActual } from '../../common/decorators';
import { OrigenRecomendacion, Prioridad, RolCodigo } from '../../common/enums';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { AccionMejora } from './accion-mejora.entity';
import { IaService, RecomendacionIa } from './ia.service';
import { ActualizarAccionDto, ActualizarRecomendacionDto, CrearAccionDto, CrearRecomendacionDto } from './recomendacion.dto';
import { Recomendacion } from './recomendacion.entity';

const DIAS_POR_PRIORIDAD: Record<Prioridad, number> = { ALTA: 15, MEDIA: 45, BAJA: 90 };

@Injectable()
export class RecomendacionesService {
  constructor(
    @InjectRepository(Recomendacion) private readonly repo: Repository<Recomendacion>,
    @InjectRepository(AccionMejora) private readonly acciones: Repository<AccionMejora>,
    @InjectRepository(Evaluacion) private readonly evaluaciones: Repository<Evaluacion>,
    private readonly ia: IaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  listar(evaluacionId: number) {
    return this.repo.find({ where: { evaluacion: { id: evaluacionId } }, order: { prioridad: 'ASC', id: 'ASC' } });
  }

  /**
   * RF24 / RNF26 - Genera recomendaciones con IA; si no está disponible usa las
   * recomendaciones base parametrizadas en cada pregunta incumplida.
   * Conserva las recomendaciones manuales o ya revisadas por el evaluador.
   */
  async generar(evaluacionId: number) {
    const ev = await this.evaluaciones.findOneBy({ id: evaluacionId });
    if (!ev?.diagnostico) throw new NotFoundException('La evaluación aún no tiene diagnóstico');

    const deIa = await this.ia.recomendar(ev);
    const origen = deIa ? OrigenRecomendacion.IA : OrigenRecomendacion.REGLAS;
    const generadas = deIa ?? this.porReglas(ev);

    await this.repo.delete({
      evaluacion: { id: evaluacionId },
      origen: In([OrigenRecomendacion.IA, OrigenRecomendacion.REGLAS]),
      revisada: false,
    });
    await this.repo.save(
      generadas.map((r) => this.repo.create({ ...r, origen, evaluacion: { id: evaluacionId } })),
    );
    return { origen, recomendaciones: await this.listar(evaluacionId) };
  }

  async crear(evaluacionId: number, dto: CrearRecomendacionDto, user: UsuarioActual) {
    await this.verificarAcceso(evaluacionId, user);
    return this.repo.save(
      this.repo.create({ ...dto, origen: OrigenRecomendacion.MANUAL, revisada: true, evaluacion: { id: evaluacionId } }),
    );
  }

  /** RF26 - El evaluador ajusta o complementa la recomendación. */
  async actualizar(id: number, dto: ActualizarRecomendacionDto, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    await this.verificarAcceso(rec.evaluacion.id, user);
    Object.assign(rec, dto, { revisada: true });
    await this.auditoria.registrar(user.id, 'EDITAR', 'Recomendacion', id);
    return this.repo.save(rec);
  }

  async eliminar(id: number, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    await this.verificarAcceso(rec.evaluacion.id, user);
    await this.repo.delete(id);
    return { eliminado: true };
  }

  // ----- RF27 Plan de mejora -----
  listarAcciones(evaluacionId: number) {
    return this.acciones.find({
      where: { evaluacion: { id: evaluacionId } },
      relations: { recomendacion: true },
      order: { plazo: 'ASC' },
    });
  }

  async crearAccion(evaluacionId: number, dto: CrearAccionDto, user: UsuarioActual) {
    await this.verificarAcceso(evaluacionId, user);
    const { recomendacionId, plazo, ...datos } = dto;
    const accion = await this.acciones.save(
      this.acciones.create({
        ...datos,
        plazo: new Date(plazo),
        evaluacion: { id: evaluacionId },
        recomendacion: recomendacionId ? { id: recomendacionId } : null,
      }),
    );
    await this.auditoria.registrar(user.id, 'CREAR', 'AccionMejora', accion.id);
    return accion;
  }

  /** Convierte una recomendación en acción de mejora con plazo según prioridad. */
  async convertirEnAccion(recomendacionId: number, responsable: string, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id: recomendacionId }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    const plazo = new Date(Date.now() + DIAS_POR_PRIORIDAD[rec.prioridad] * 86400000);
    return this.crearAccion(
      rec.evaluacion.id,
      {
        recomendacionId,
        descripcion: `${rec.titulo}: ${rec.texto}`,
        responsable,
        prioridad: rec.prioridad,
        plazo: plazo.toISOString(),
      },
      user,
    );
  }

  async actualizarAccion(id: number, dto: ActualizarAccionDto, user: UsuarioActual) {
    const accion = await this.acciones.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!accion) throw new NotFoundException('Acción no encontrada');
    await this.verificarAcceso(accion.evaluacion.id, user);
    const { recomendacionId: _r, plazo, ...datos } = dto;
    Object.assign(accion, datos);
    if (plazo) accion.plazo = new Date(plazo);
    return this.acciones.save(accion);
  }

  async eliminarAccion(id: number, user: UsuarioActual) {
    const accion = await this.acciones.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!accion) throw new NotFoundException('Acción no encontrada');
    await this.verificarAcceso(accion.evaluacion.id, user);
    await this.acciones.delete(id);
    return { eliminado: true };
  }

  // ---------------------------------------------------------------- helpers
  private porReglas(ev: Evaluacion): RecomendacionIa[] {
    return ev
      .diagnostico!.incumplimientos.filter((h) => h.recomendacionBase)
      .slice(0, 10)
      .map((h) => ({
        titulo: `${h.codigo ? h.codigo + ' · ' : ''}${h.enunciado}`.slice(0, 200),
        texto: h.recomendacionBase!,
        prioridad: h.critica ? Prioridad.ALTA : h.puntaje < 25 ? Prioridad.MEDIA : Prioridad.BAJA,
        dimension: h.dimension,
      }));
  }

  private async verificarAcceso(evaluacionId: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.findOneBy({ id: evaluacionId });
    if (!ev) throw new NotFoundException('Evaluación no encontrada');
    if (user.rol === RolCodigo.CONSULTOR) throw new ForbiddenException('Acceso de solo lectura');
    if (user.rol === RolCodigo.EVALUADOR && ev.evaluador.id !== user.id) {
      throw new ForbiddenException('Solo puede modificar sus propias evaluaciones');
    }
  }
}
