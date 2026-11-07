import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { DATE_COLUMN } from '../../common/db-types';
import { EstadoEvaluacion } from '../../common/enums';
import { Especie } from '../catalogos/especie.entity';
import { Checklist } from '../checklists/checklist.entity';
import { Finca } from '../fincas/finca.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { Respuesta } from './respuesta.entity';

export interface ResultadoDimension {
  dimensionId: number;
  nombre: string;
  puntaje: number;
  criterios: { criterioId: number; nombre: string; puntaje: number }[];
}

export interface HallazgoDiagnostico {
  preguntaId: number;
  codigo: string;
  enunciado: string;
  dimension: string;
  puntaje: number;
  critica: boolean;
  recomendacionBase: string | null;
  /** Numeral de la norma que respalda el indicador (Res. 205/2022, Manual MN-IDP-05). */
  numeral?: string | null;
}

/** RF22 - Diagnóstico estructurado generado automáticamente. */
export interface Diagnostico {
  dimensiones: ResultadoDimension[];
  fortalezas: string[];
  incumplimientos: HallazgoDiagnostico[];
  alertasCriticas: HallazgoDiagnostico[];
  oportunidadesMejora: string[];
  /** HU-03 - Indicadores de referencia técnica fuera del rango sugerido (no afectan el puntaje). */
  referenciasTecnicas?: HallazgoDiagnostico[];
  resumen: string;
}

@Entity('evaluaciones')
export class Evaluacion extends BaseEntity {
  @ManyToOne(() => Finca, { eager: true, nullable: false, onDelete: 'CASCADE' })
  finca: Finca;

  @ManyToOne(() => Especie, { eager: true, nullable: false })
  especie: Especie;

  @ManyToOne(() => Checklist, { nullable: false })
  checklist: Checklist;

  @ManyToOne(() => Usuario, { eager: true, nullable: false })
  evaluador: Usuario;

  @Column({ type: 'varchar', length: 20, default: EstadoEvaluacion.BORRADOR })
  estado: EstadoEvaluacion;

  @Column({ type: DATE_COLUMN })
  fechaVisita: Date;

  /** RF16 - Fecha y hora del último guardado parcial. */
  @Column({ type: DATE_COLUMN, nullable: true })
  ultimoGuardado: Date | null;

  @Column({ type: DATE_COLUMN, nullable: true })
  fechaFinalizacion: Date | null;

  @Column({ type: 'int', default: 0 })
  seccionActual: number;

  @Column({ type: 'text', nullable: true })
  observacionGeneral: string | null;

  @Column({ type: 'real', nullable: true })
  puntajeTotal: number | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  nivel: string | null;

  @Column({ type: 'simple-json', nullable: true })
  diagnostico: Diagnostico | null;

  @OneToMany(() => Respuesta, (r) => r.evaluacion, { cascade: true })
  respuestas: Respuesta[];
}
