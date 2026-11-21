import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { In, Repository } from 'typeorm';
import { UsuarioActual } from '../../common/decorators';
import { EstadoEvaluacion, RolCodigo, TipoRespuesta } from '../../common/enums';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { Especie } from '../catalogos/especie.entity';
import { ChecklistsService } from '../checklists/checklists.service';
import { Pregunta } from '../checklists/pregunta.entity';
import { FincasService } from '../fincas/fincas.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { IaService } from '../recomendaciones/ia.service';
import { RecomendacionesService } from '../recomendaciones/recomendaciones.service';
import {
  EstadoAnalisis,
  MAX_BYTES_IMAGEN,
  MIME_IMAGEN,
  normalizarAnalisisGeneral,
  normalizarAnalisisPregunta,
  promptFotoGeneral,
  promptFotoPregunta,
} from '../recomendaciones/vision';
import { CambioEstadoDto, CrearEvaluacionDto, FiltroEvaluaciones, GuardarRespuestasDto } from './evaluacion.dto';
import { Evaluacion } from './evaluacion.entity';
import { guardadaEnBd, PREFIJO_BD } from './almacen-evidencias';
import { Evidencia } from './evidencia.entity';
import { MotorPuntajeService, NO_APLICA } from './motor-puntaje.service';
import { Respuesta } from './respuesta.entity';

const EDITABLES = [EstadoEvaluacion.BORRADOR, EstadoEvaluacion.EN_PROCESO];

@Injectable()
export class EvaluacionesService {
  private readonly logger = new Logger(EvaluacionesService.name);

  constructor(
    @InjectRepository(Evaluacion) private readonly repo: Repository<Evaluacion>,
    @InjectRepository(Respuesta) private readonly respuestas: Repository<Respuesta>,
    @InjectRepository(Evidencia) private readonly evidencias: Repository<Evidencia>,
    @InjectRepository(Especie) private readonly especies: Repository<Especie>,
    private readonly checklists: ChecklistsService,
    private readonly fincas: FincasService,
    private readonly motor: MotorPuntajeService,
    private readonly recomendaciones: RecomendacionesService,
    private readonly notificaciones: NotificacionesService,
    private readonly auditoria: AuditoriaService,
    private readonly ia: IaService,
  ) {}

  /** RF28 / RF33 - Historial con filtros. El alcance depende del rol (RNF07). */
  listar(filtro: FiltroEvaluaciones, user: UsuarioActual) {
    const qb = this.repo
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.finca', 'finca')
      .leftJoinAndSelect('finca.municipio', 'municipio')
      .leftJoinAndSelect('e.especie', 'especie')
      .leftJoinAndSelect('e.evaluador', 'evaluador')
      .orderBy('e.fechaVisita', 'DESC');
    if (user.rol === RolCodigo.EVALUADOR) qb.andWhere('evaluador.id = :uid', { uid: user.id });
    if (user.rol === RolCodigo.CONSULTOR) {
      qb.andWhere('e.estado IN (:...pub)', { pub: [EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA, EstadoEvaluacion.CERTIFICADA] });
    }
    if (filtro.fincaId) qb.andWhere('finca.id = :f', { f: filtro.fincaId });
    if (filtro.especieId) qb.andWhere('especie.id = :es', { es: filtro.especieId });
    if (filtro.estado) qb.andWhere('e.estado = :st', { st: filtro.estado });
    if (filtro.nivel) qb.andWhere('e.nivel = :nv', { nv: filtro.nivel });
    if (filtro.municipioId) qb.andWhere('municipio.id = :m', { m: filtro.municipioId });
    if (filtro.desde) qb.andWhere('e.fechaVisita >= :d', { d: new Date(filtro.desde) });
    if (filtro.hasta) qb.andWhere('e.fechaVisita <= :h', { h: new Date(`${filtro.hasta}T23:59:59`) });
    return qb.getMany();
  }

  async obtener(id: number, user: UsuarioActual) {
    const ev = await this.repo.findOne({
      where: { id },
      relations: { checklist: true, respuestas: true },
    });
    if (!ev) throw new NotFoundException('Evaluación no encontrada');
    this.verificarAcceso(ev, user);
    return ev;
  }

  /** Detalle completo: evaluación, checklist con su estructura y evidencias. */
  async detalle(id: number, user: UsuarioActual) {
    const ev = await this.obtener(id, user);
    const checklist = await this.checklists.obtenerArbol(ev.checklist.id);
    const evidencias = await this.evidencias.find({ where: { evaluacion: { id } }, order: { creadoEn: 'ASC' } });
    return { ...ev, checklist, evidencias };
  }

  /** RF13 / RF14 - Crea la evaluación y le asigna la versión vigente del checklist de la especie. */
  async crear(dto: CrearEvaluacionDto, user: UsuarioActual) {
    const finca = await this.fincas.obtener(dto.fincaId);
    const especie = await this.especies.findOneBy({ id: dto.especieId });
    if (!especie?.activa) throw new BadRequestException('La especie no existe o está inactiva');
    if (!finca.especies.some((e) => e.id === especie.id)) {
      throw new BadRequestException('La especie seleccionada no está asociada a la finca');
    }
    const checklist = await this.checklists.vigente(especie.id);
    const ev = await this.repo.save(
      this.repo.create({
        finca,
        especie,
        checklist,
        evaluador: { id: user.id },
        fechaVisita: new Date(dto.fechaVisita),
        estado: EstadoEvaluacion.BORRADOR,
      }),
    );
    await this.auditoria.registrar(user.id, 'CREAR', 'Evaluacion', ev.id, {
      finca: finca.nombre,
      checklistVersion: checklist.version,
    });
    return ev;
  }

  /** RF15 / RF16 / RF18 - Guarda respuestas parciales de una sección. */
  async guardarRespuestas(id: number, dto: GuardarRespuestasDto, user: UsuarioActual) {
    const ev = await this.obtenerEditable(id, user);
    const preguntas = await this.preguntasDe(ev.checklist.id);
    for (const r of dto.respuestas) {
      const pregunta = preguntas.get(r.preguntaId);
      if (!pregunta) throw new BadRequestException(`La pregunta ${r.preguntaId} no pertenece a este checklist`);
      this.validarFormato(pregunta, r.valor);
      let respuesta = ev.respuestas.find((x) => x.pregunta.id === r.preguntaId);
      if (!respuesta) {
        respuesta = this.respuestas.create({ evaluacion: { id }, pregunta });
        ev.respuestas.push(respuesta);
      }
      if (pregunta.tipo !== TipoRespuesta.EVIDENCIA) respuesta.valor = r.valor ?? null;
      respuesta.observacion = r.observacion ?? respuesta.observacion ?? null;
      respuesta.puntaje = this.motor.puntuar(pregunta, respuesta.valor);
      await this.respuestas.save(respuesta);
    }
    ev.estado = EstadoEvaluacion.EN_PROCESO;
    ev.ultimoGuardado = new Date();
    if (dto.seccionActual !== undefined) ev.seccionActual = dto.seccionActual;
    if (dto.observacionGeneral !== undefined) ev.observacionGeneral = dto.observacionGeneral;
    const { respuestas: _r, ...cabecera } = ev;
    await this.repo.save(cabecera);
    await this.auditoria.registrar(user.id, 'GUARDAR_PARCIAL', 'Evaluacion', id, {
      respuestas: dto.respuestas.length,
      seccion: dto.seccionActual,
    });
    return { ultimoGuardado: ev.ultimoGuardado, estado: ev.estado };
  }

  /** RF17 - Lista de preguntas obligatorias sin responder. */
  async faltantes(id: number, user: UsuarioActual) {
    const ev = await this.obtener(id, user);
    const preguntas = await this.preguntasDe(ev.checklist.id);
    const respondidas = new Map(ev.respuestas.map((r) => [r.pregunta.id, r.valor]));
    return [...preguntas.values()]
      .filter((p) => p.obligatoria)
      .filter((p) => {
        const v = respondidas.get(p.id);
        if (p.tipo === TipoRespuesta.EVIDENCIA) return !(Number(v) > 0);
        return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
      })
      .map((p) => ({ preguntaId: p.id, codigo: p.codigo, enunciado: p.enunciado }));
  }

  /** RF17, RF20-RF24 - Valida, calcula puntajes, diagnostica y genera recomendaciones. */
  async finalizar(id: number, user: UsuarioActual) {
    const ev = await this.obtenerEditable(id, user);
    const faltan = await this.faltantes(id, user);
    if (faltan.length) {
      throw new BadRequestException({ message: 'Hay preguntas obligatorias sin responder', faltantes: faltan });
    }
    const resultado = await this.recalcular(ev);
    ev.estado = EstadoEvaluacion.FINALIZADA;
    ev.fechaFinalizacion = new Date();
    const { respuestas: _r, ...cabecera } = ev;
    await this.repo.save(cabecera);
    await this.auditoria.registrar(user.id, 'FINALIZAR', 'Evaluacion', id, {
      puntaje: resultado.puntajeTotal,
      nivel: resultado.nivel,
    });
    // RNF26 - Si la IA falla se generan recomendaciones por reglas; nunca bloquea la evaluación.
    await this.recomendaciones.generar(id).catch((e) => this.logger.warn(`Recomendaciones: ${e.message}`));
    await this.notificaciones.notificarRol(
      RolCodigo.ADMIN,
      'Evaluación pendiente de validación',
      `La evaluación #${id} de la finca ${ev.finca.nombre} fue finalizada por ${user.nombre} y requiere validación.`,
      `/evaluaciones/${id}/resultados`,
    );
    return this.detalle(id, user);
  }

  /** RF36 - Transiciones de estado posteriores a la finalización. */
  async cambiarEstado(id: number, dto: CambioEstadoDto, user: UsuarioActual) {
    const ev = await this.obtener(id, user);
    const transiciones: Record<string, { desde: EstadoEvaluacion[]; hacia: EstadoEvaluacion }> = {
      validar: { desde: [EstadoEvaluacion.FINALIZADA], hacia: EstadoEvaluacion.VALIDADA },
      devolver: { desde: [EstadoEvaluacion.FINALIZADA, EstadoEvaluacion.VALIDADA], hacia: EstadoEvaluacion.EN_PROCESO },
      cerrar: { desde: [EstadoEvaluacion.VALIDADA], hacia: EstadoEvaluacion.CERRADA },
    };
    const t = transiciones[dto.accion];
    if (!t.desde.includes(ev.estado)) {
      throw new BadRequestException(`No se puede ${dto.accion} una evaluación en estado ${ev.estado}`);
    }
    const anterior = ev.estado;
    await this.repo.update(id, { estado: t.hacia });
    await this.auditoria.registrar(user.id, dto.accion.toUpperCase(), 'Evaluacion', id, {
      de: anterior,
      a: t.hacia,
      observacion: dto.observacion,
    });
    await this.notificaciones.notificar(
      ev.evaluador.id,
      `Evaluación #${id}: ${t.hacia.replace('_', ' ').toLowerCase()}`,
      dto.observacion
        ? `Observación del administrador: ${dto.observacion}`
        : `La evaluación de la finca ${ev.finca.nombre} cambió a estado ${t.hacia}.`,
      `/evaluaciones/${id}`,
      true,
    );
    return this.detalle(id, user);
  }

  /** RF38 - Al emitir el certificado, la evaluación pasa a Certificada (estado final) y se avisa al evaluador. */
  async marcarCertificada(id: number, codigo: string, user: UsuarioActual) {
    const ev = await this.obtener(id, user);
    const anterior = ev.estado;
    await this.repo.update(id, { estado: EstadoEvaluacion.CERTIFICADA });
    await this.auditoria.registrar(user.id, 'CERTIFICADA', 'Evaluacion', id, { de: anterior, a: EstadoEvaluacion.CERTIFICADA, codigo });
    await this.notificaciones.notificar(
      ev.evaluador.id,
      `Evaluación #${id}: certificada`,
      `La finca ${ev.finca.nombre} cumplió y recibió el certificado ${codigo}.`,
      `/evaluaciones/${id}`,
      true,
    );
  }

  /** RF19 - Asocia un archivo de evidencia a la evaluación (y opcionalmente a una pregunta). */
  async agregarEvidencia(id: number, archivo: Express.Multer.File, preguntaId: number | undefined, user: UsuarioActual) {
    const ev = await this.obtenerEditable(id, user);
    if (preguntaId) {
      const preguntas = await this.preguntasDe(ev.checklist.id);
      if (!preguntas.has(preguntaId)) {
        throw new BadRequestException('La pregunta no pertenece al checklist de la evaluación');
      }
    }
    const evidencia = await this.evidencias.save(
      this.evidencias.create({
        evaluacion: { id },
        pregunta: preguntaId ? { id: preguntaId } : null,
        nombreOriginal: archivo.originalname,
        // Sin ruta en disco = almacenamiento en memoria (EVIDENCIAS_EN_BD): el archivo se guarda en la base de datos.
        ruta: archivo.path ?? `${PREFIJO_BD}${randomUUID()}`,
        contenido: archivo.path ? null : archivo.buffer,
        mimeType: archivo.mimetype,
        tamanoBytes: archivo.size,
        subidoPor: { id: user.id },
      }),
    );
    if (preguntaId) await this.sincronizarPreguntaEvidencia(ev, preguntaId);
    await this.auditoria.registrar(user.id, 'SUBIR_EVIDENCIA', 'Evaluacion', id, { archivo: archivo.originalname });
    // El contenido binario no viaja en la respuesta.
    const { contenido: _c, ...datos } = evidencia;
    return datos;
  }

  /** Lee el archivo de una evidencia, esté en disco o en la base de datos. */
  async leerArchivo(evidencia: Evidencia): Promise<Buffer> {
    if (guardadaEnBd(evidencia.ruta)) {
      const fila = await this.evidencias
        .createQueryBuilder('e')
        .addSelect('e.contenido')
        .where('e.id = :id', { id: evidencia.id })
        .getOne();
      if (!fila?.contenido) throw new NotFoundException('No se encontró el archivo de la evidencia');
      return Buffer.from(fila.contenido);
    }
    return fs.readFile(evidencia.ruta).catch(() => {
      throw new NotFoundException('No se encontró el archivo de la evidencia en el servidor');
    });
  }

  async obtenerEvidencia(evidenciaId: number, user: UsuarioActual) {
    const evidencia = await this.evidencias.findOne({ where: { id: evidenciaId }, relations: { evaluacion: true } });
    if (!evidencia) throw new NotFoundException('Evidencia no encontrada');
    await this.obtener(evidencia.evaluacion.id, user);
    return evidencia;
  }

  async eliminarEvidencia(evidenciaId: number, user: UsuarioActual) {
    const evidencia = await this.obtenerEvidencia(evidenciaId, user);
    const ev = await this.obtenerEditable(evidencia.evaluacion.id, user);
    await this.evidencias.delete(evidenciaId);
    if (!guardadaEnBd(evidencia.ruta)) await fs.unlink(evidencia.ruta).catch(() => undefined);
    if (evidencia.pregunta) await this.sincronizarPreguntaEvidencia(ev, evidencia.pregunta.id);
    return { eliminado: true };
  }

  /**
   * Paso 4 - Analiza una foto de evidencia con Gemini. Si la foto está asociada a un indicador, la IA describe lo
   * que se ve y sugiere la respuesta (validada contra las opciones de la pregunta); si es una foto general, señala
   * qué indicadores del checklist se observan. El resultado queda PENDIENTE hasta que el evaluador decide.
   */
  async analizarEvidencia(evidenciaId: number, user: UsuarioActual) {
    const evidencia = await this.obtenerEvidencia(evidenciaId, user);
    const ev = await this.obtenerEditable(evidencia.evaluacion.id, user);
    if (!MIME_IMAGEN.test(evidencia.mimeType)) throw new BadRequestException('Solo se pueden analizar fotos (JPG, PNG o WEBP)');
    if (evidencia.tamanoBytes > MAX_BYTES_IMAGEN) throw new BadRequestException('La foto supera 15 MB; reduzca su tamaño para analizarla');
    if (!this.ia.disponible) throw new ServiceUnavailableException('La IA no está configurada (falta GEMINI_API_KEY)');
    const imagen = await this.leerArchivo(evidencia);
    const preguntas = await this.preguntasDe(ev.checklist.id);
    const pregunta = evidencia.pregunta ? (preguntas.get(evidencia.pregunta.id) ?? evidencia.pregunta) : null;
    const indicadores = [...preguntas.values()]
      .filter((p) => p.codigo)
      .map((p) => ({ codigo: p.codigo, enunciado: p.enunciado }));
    const prompt = pregunta ? promptFotoPregunta(pregunta, ev.especie.nombre) : promptFotoGeneral(indicadores, ev.especie.nombre);
    const r = await this.ia.analizarImagen(prompt, imagen, evidencia.mimeType);
    if ('error' in r) throw new ServiceUnavailableException(`No fue posible analizar la foto: ${r.error || 'sin respuesta de la IA'}`);
    evidencia.analisisIa = pregunta ? normalizarAnalisisPregunta(r.datos, pregunta) : normalizarAnalisisGeneral(r.datos, indicadores);
    evidencia.analisisModelo = r.modelo;
    evidencia.analisisEstado = EstadoAnalisis.PENDIENTE;
    evidencia.analizadoEn = new Date();
    const { evaluacion: _e, ...datos } = evidencia;
    await this.evidencias.save(datos);
    await this.auditoria.registrar(user.id, 'ANALIZAR_EVIDENCIA_IA', 'Evaluacion', ev.id, {
      evidencia: evidencia.id,
      modelo: r.modelo,
      sugerencia: evidencia.analisisIa.sugerencia?.valor ?? null,
    });
    return datos;
  }

  /**
   * Paso 4 - El evaluador aplica o descarta el análisis. Al aplicarlo, la respuesta sugerida se guarda en la
   * pregunta como si la hubiera registrado él (el evaluador puede cambiarla después).
   */
  async decidirAnalisis(evidenciaId: number, estado: EstadoAnalisis, user: UsuarioActual) {
    if (![EstadoAnalisis.APLICADA, EstadoAnalisis.DESCARTADA].includes(estado)) {
      throw new BadRequestException('La decisión debe ser APLICADA o DESCARTADA');
    }
    const evidencia = await this.obtenerEvidencia(evidenciaId, user);
    const ev = await this.obtenerEditable(evidencia.evaluacion.id, user);
    if (!evidencia.analisisIa) throw new BadRequestException('La foto no tiene un análisis de IA');
    const sugerencia = evidencia.analisisIa.sugerencia;
    if (estado === EstadoAnalisis.APLICADA && evidencia.pregunta && sugerencia) {
      await this.guardarRespuestas(ev.id, { respuestas: [{ preguntaId: evidencia.pregunta.id, valor: sugerencia.valor }] }, user);
    }
    evidencia.analisisEstado = estado;
    const { evaluacion: _e, ...datos } = evidencia;
    await this.evidencias.save(datos);
    await this.auditoria.registrar(user.id, 'DECIDIR_ANALISIS_IA', 'Evaluacion', ev.id, { evidencia: evidencia.id, estado });
    return datos;
  }

  /** RF29 - Comparación de varias evaluaciones (misma finca) por dimensión. */
  async comparar(ids: number[], user: UsuarioActual) {
    const evaluaciones = await this.repo.find({ where: { id: In(ids) }, order: { fechaVisita: 'ASC' } });
    evaluaciones.forEach((e) => this.verificarAcceso(e, user));
    if (new Set(evaluaciones.map((e) => e.finca.id)).size > 1) {
      throw new BadRequestException('Solo se pueden comparar evaluaciones de la misma finca');
    }
    const dimensiones = [...new Set(evaluaciones.flatMap((e) => e.diagnostico?.dimensiones.map((d) => d.nombre) ?? []))];
    return {
      finca: evaluaciones[0]?.finca,
      evaluaciones: evaluaciones.map((e) => ({
        id: e.id,
        fechaVisita: e.fechaVisita,
        estado: e.estado,
        puntajeTotal: e.puntajeTotal,
        nivel: e.nivel,
        alertasCriticas: e.diagnostico?.alertasCriticas.length ?? 0,
      })),
      dimensiones: dimensiones.map((nombre) => ({
        nombre,
        puntajes: evaluaciones.map((e) => e.diagnostico?.dimensiones.find((d) => d.nombre === nombre)?.puntaje ?? null),
      })),
    };
  }

  // ---------------------------------------------------------------- helpers
  private async recalcular(ev: Evaluacion) {
    const checklist = await this.checklists.obtenerArbol(ev.checklist.id);
    const puntajes = new Map(ev.respuestas.map((r) => [r.pregunta.id, r.puntaje]));
    const resultado = this.motor.calcular(checklist, puntajes);
    ev.puntajeTotal = resultado.puntajeTotal;
    ev.nivel = resultado.nivel;
    ev.diagnostico = resultado.diagnostico;
    return resultado;
  }

  private async sincronizarPreguntaEvidencia(ev: Evaluacion, preguntaId: number) {
    const cantidad = await this.evidencias.count({ where: { evaluacion: { id: ev.id }, pregunta: { id: preguntaId } } });
    const preguntas = await this.preguntasDe(ev.checklist.id);
    const pregunta = preguntas.get(preguntaId);
    if (pregunta?.tipo !== TipoRespuesta.EVIDENCIA) return;
    let r = await this.respuestas.findOne({ where: { evaluacion: { id: ev.id }, pregunta: { id: preguntaId } } });
    r ??= this.respuestas.create({ evaluacion: { id: ev.id }, pregunta });
    r.valor = cantidad;
    r.puntaje = this.motor.puntuar(pregunta, cantidad);
    await this.respuestas.save(r);
  }

  private async preguntasDe(checklistId: number) {
    const checklist = await this.checklists.obtenerArbol(checklistId);
    const mapa = new Map<number, Pregunta>();
    checklist.dimensiones.forEach((d) => d.criterios.forEach((c) => c.preguntas.forEach((p) => mapa.set(p.id, p))));
    return mapa;
  }

  /** RNF21 - Validación de formato según el tipo de respuesta. */
  private validarFormato(p: Pregunta, valor: unknown) {
    if (valor === null || valor === undefined || valor === '' || valor === NO_APLICA) return;
    const error = (msg: string) => new BadRequestException(`Pregunta ${p.codigo ?? p.id}: ${msg}`);
    const valores = (p.opciones ?? []).map((o) => o.valor);
    switch (p.tipo) {
      case TipoRespuesta.SI_NO:
        if (!['SI', 'NO'].includes(String(valor))) throw error('debe ser SI, NO o NA');
        break;
      case TipoRespuesta.UNICA:
        if (!valores.includes(String(valor))) throw error('opción no válida');
        break;
      case TipoRespuesta.MULTIPLE:
        if (!Array.isArray(valor) || valor.some((v) => !valores.includes(v))) throw error('opciones no válidas');
        break;
      case TipoRespuesta.ESCALA:
      case TipoRespuesta.NUMERICA: {
        const n = Number(valor);
        if (Number.isNaN(n)) throw error('debe ser numérico');
        if (p.tipo === TipoRespuesta.ESCALA && (n < (p.config?.min ?? 1) || n > (p.config?.max ?? 5))) {
          throw error('fuera del rango de la escala');
        }
        break;
      }
    }
  }

  private async obtenerEditable(id: number, user: UsuarioActual) {
    const ev = await this.obtener(id, user);
    if (!EDITABLES.includes(ev.estado)) {
      throw new BadRequestException(`La evaluación está en estado ${ev.estado} y no puede modificarse`);
    }
    if (user.rol === RolCodigo.CONSULTOR) throw new ForbiddenException('El consultor solo tiene acceso de lectura');
    return ev;
  }

  private verificarAcceso(ev: Evaluacion, user: UsuarioActual) {
    if (user.rol === RolCodigo.EVALUADOR && ev.evaluador.id !== user.id) {
      throw new ForbiddenException('Solo puede acceder a sus propias evaluaciones');
    }
    if (user.rol === RolCodigo.CONSULTOR && ![EstadoEvaluacion.VALIDADA, EstadoEvaluacion.CERRADA, EstadoEvaluacion.CERTIFICADA].includes(ev.estado)) {
      throw new ForbiddenException('El consultor solo puede ver evaluaciones validadas');
    }
  }
}
