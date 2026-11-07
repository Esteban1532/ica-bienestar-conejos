import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { DATE_COLUMN } from '../../common/db-types';
import { Pregunta } from '../checklists/pregunta.entity';
import type { AnalisisEvidencia } from '../recomendaciones/vision';
import { Usuario } from '../usuarios/usuario.entity';
import { Evaluacion } from './evaluacion.entity';

/** RF19 - Evidencias (fotos, documentos, videos cortos). */
@Entity('evidencias')
export class Evidencia extends BaseEntity {
  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @ManyToOne(() => Pregunta, { nullable: true, eager: true, onDelete: 'SET NULL' })
  pregunta: Pregunta | null;

  @Column({ length: 200 })
  nombreOriginal: string;

  @Column({ length: 300 })
  ruta: string;

  @Column({ length: 80 })
  mimeType: string;

  @Column({ type: 'int' })
  tamanoBytes: number;

  @ManyToOne(() => Usuario, { nullable: true })
  subidoPor: Usuario | null;

  /** Paso 4 - Análisis de la foto con IA (descripción, respuesta sugerida, indicadores observados). */
  @Column({ type: 'simple-json', nullable: true })
  analisisIa: AnalisisEvidencia | null;

  /** Modelo de Gemini que analizó la foto. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  analisisModelo: string | null;

  /** Decisión del evaluador sobre el análisis: PENDIENTE, APLICADA o DESCARTADA. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  analisisEstado: string | null;

  @Column({ type: DATE_COLUMN, nullable: true })
  analizadoEn: Date | null;
}
