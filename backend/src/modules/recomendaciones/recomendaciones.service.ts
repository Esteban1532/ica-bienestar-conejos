import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { UsuarioActual } from '../../common/decorators';
import { EstadoEvaluacion, EstadoRevision, OrigenRecomendacion, Prioridad, RolCodigo } from '../../common/enums';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Pregunta } from '../checklists/pregunta.entity';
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
    @InjectRepository(Pregunta) private readonly preguntas: Repository<Pregunta>,
    private readonly ia: IaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Diagnóstico del servicio de IA: modelos configurados y modelos que la clave puede usar. */
  estadoIa() {
    return this.ia.modelosDisponibles();
  }

  /** Recomendaciones visibles (las descartadas y las no respaldadas se conservan solo para las estadísticas). */
  async listar(evaluacionId: number, user?: UsuarioActual) {
    if (user) await this.verificarLectura(evaluacionId, user);
    return this.repo.find({
      where: { evaluacion: { id: evaluacionId }, estadoRevision: Not(In([EstadoRevision.DESCARTADA, EstadoRevision.NO_RESPALDADA])) },
      order: { prioridad: 'ASC', id: 'ASC' },
    });
  }

  /**
   * RF24 / RNF26 - Genera recomendaciones con IA; si no está disponible usa las
   * recomendaciones base parametrizadas en cada pregunta incumplida.
   * Conserva las recomendaciones manuales o ya revisadas por el evaluador.
   */
  async generar(evaluacionId: number, user?: UsuarioActual) {
    if (user) await this.verificarAcceso(evaluacionId, user);
    const ev = await this.evaluaciones.findOneBy({ id: evaluacionId });
    if (!ev?.diagnostico) throw new NotFoundException('La evaluación aún no tiene diagnóstico');
    await this.completarNumerales(ev);

    const deIa = await this.ia.recomendar(ev);
    const origen = deIa ? OrigenRecomendacion.IA : OrigenRecomendacion.REGLAS;
    const generadas = deIa ?? this.porReglas(ev);

    // Se reemplazan solo las automáticas que el evaluador no ha revisado (pendientes y no respaldadas).
    await this.repo.delete({
      evaluacion: { id: evaluacionId },
      origen: In([OrigenRecomendacion.IA, OrigenRecomendacion.REGLAS]),
      estadoRevision: In([EstadoRevision.PENDIENTE, EstadoRevision.NO_RESPALDADA]),
      revisada: false,
    });
    const modelo = deIa ? this.ia.ultimoModelo : null;
    await this.repo.save([
      ...generadas.map((r) =>
        this.repo.create({ ...r, origen, modelo, textoOriginal: r.texto, estadoRevision: EstadoRevision.PENDIENTE, evaluacion: { id: evaluacionId } }),
      ),
      // Paso 2 - Las que citaron mal la norma se guardan como evidencia del control, pero no se muestran.
      ...this.ia.ultimasNoRespaldadas.map((r) =>
        this.repo.create({ ...r, origen: OrigenRecomendacion.IA, modelo: this.ia.ultimoModelo, textoOriginal: r.texto, estadoRevision: EstadoRevision.NO_RESPALDADA, evaluacion: { id: evaluacionId } }),
      ),
    ]);
    return {
      origen,
      modelo,
      motivo: deIa ? null : this.ia.ultimoError,
      noRespaldadas: this.ia.ultimasNoRespaldadas.length,
      recomendaciones: await this.listar(evaluacionId),
    };
  }

  async crear(evaluacionId: number, dto: CrearRecomendacionDto, user: UsuarioActual) {
    await this.verificarAcceso(evaluacionId, user);
    return this.repo.save(
      this.repo.create({ ...dto, origen: OrigenRecomendacion.MANUAL, revisada: true, estadoRevision: EstadoRevision.ACEPTADA, evaluacion: { id: evaluacionId } }),
    );
  }

  /** RF26 - El evaluador ajusta o complementa la recomendación. */
  async actualizar(id: number, dto: ActualizarRecomendacionDto, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    await this.verificarAcceso(rec.evaluacion.id, user);
    const original = rec.textoOriginal ?? rec.texto;
    Object.assign(rec, dto, { revisada: true });
    // Paso 3 - Si el texto cambió es EDITADA; si se guardó igual, el evaluador la ACEPTÓ.
    if (rec.origen !== OrigenRecomendacion.MANUAL) {
      rec.estadoRevision = rec.texto.trim() !== original.trim() ? EstadoRevision.EDITADA : EstadoRevision.ACEPTADA;
    }
    await this.auditoria.registrar(user.id, 'EDITAR', 'Recomendacion', id);
    return this.repo.save(rec);
  }

  /** Paso 3 - El evaluador acepta la recomendación automática sin cambios. */
  async aceptar(id: number, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    await this.verificarAcceso(rec.evaluacion.id, user);
    rec.revisada = true;
    if (rec.estadoRevision === EstadoRevision.PENDIENTE) rec.estadoRevision = EstadoRevision.ACEPTADA;
    await this.auditoria.registrar(user.id, 'ACEPTAR', 'Recomendacion', id);
    return this.repo.save(rec);
  }

  /**
   * Paso 3 - Las automáticas se marcan como DESCARTADAS (no se borran) para medir cuántas rechaza el evaluador.
   * Las manuales sí se eliminan.
   */
  async eliminar(id: number, user: UsuarioActual) {
    const rec = await this.repo.findOne({ where: { id }, relations: { evaluacion: true } });
    if (!rec) throw new NotFoundException('Recomendación no encontrada');
    await this.verificarAcceso(rec.evaluacion.id, user);
    if (rec.origen === OrigenRecomendacion.MANUAL) await this.repo.delete(id);
    else await this.repo.update(id, { estadoRevision: EstadoRevision.DESCARTADA, revisada: true });
    await this.auditoria.registrar(user.id, 'DESCARTAR', 'Recomendacion', id);
    return { eliminado: true };
  }

  // ----- RF27 Plan de mejora -----
  async listarAcciones(evaluacionId: number, user?: UsuarioActual) {
    if (user) await this.verificarLectura(evaluacionId, user);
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
    // Paso 3 - Llevar una recomendación pendiente al plan de mejora equivale a aceptarla.
    if (rec.estadoRevision === EstadoRevision.PENDIENTE) await this.repo.update(rec.id, { estadoRevision: EstadoRevision.ACEPTADA, revisada: true });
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
  /**
   * Las evaluaciones finalizadas antes de que existieran los numerales guardaron un diagnóstico sin ellos.
   * Se completan desde la pregunta (sin modificar el diagnóstico guardado) para poder anclar la IA a la norma.
   */
  private async completarNumerales(ev: Evaluacion) {
    const sinNumeral = ev.diagnostico!.incumplimientos.filter((h) => !h.numeral);
    if (!sinNumeral.length) return;
    const preguntas = await this.preguntas.find({ where: { id: In(sinNumeral.map((h) => h.preguntaId)) } });
    const numerales = new Map<number, string | null>(preguntas.map((p: Pregunta): [number, string | null] => [p.id, p.numeralNorma]));
    sinNumeral.forEach((h) => (h.numeral = numerales.get(h.preguntaId) ?? null));
  }

  private porReglas(ev: Evaluacion): RecomendacionIa[] {
    return ev
      .diagnostico!.incumplimientos.filter((h) => h.recomendacionBase)
      .slice(0, 10)
      .map((h) => ({
        titulo: `${h.codigo ? h.codigo + ' · ' : ''}${h.enunciado}`.slice(0, 200),
        texto: h.recomendacionBase!,
        prioridad: h.critica ? Prioridad.ALTA : h.puntaje < 25 ? Prioridad.MEDIA : Prioridad.BAJA,
        dimension: h.dimension,
        numeral: h.numeral ?? null,
      }));
  }

  /** Mismas reglas de visibilidad que usa el módulo de evaluaciones (RNF07). */
  private async verificarLectura(evaluacionId: number, user: UsuarioActual) {
    const ev = await this.evaluaciones.findOneBy({ id: evaluacionId });
    if (!ev) throw new NotFoundException('Evaluación no encontrada');
    if (user.rol === RolCodigo.EVALUADOR && ev.evaluador.id !== user.id) {
      throw new ForbiddenException('Solo puede acceder a sus propias evaluaciones');
    }
    if (user.rol === RolCodigo.CONSULTOR && ![EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA].includes(ev.estado)) {
      throw new ForbiddenException('El consultor solo puede ver evaluaciones validadas');
    }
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
