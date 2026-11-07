import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { TipoRespuesta } from '../../common/enums';
import { Criterio } from './criterio.entity';

export interface OpcionRespuesta {
  valor: string;
  etiqueta: string;
  /** Puntaje normalizado entre 0 y 1. */
  puntaje: number;
}

/** Configuración propia del tipo de respuesta (escala, rango numérico óptimo...). */
export interface ConfigRespuesta {
  min?: number;
  max?: number;
  optimoMin?: number;
  optimoMax?: number;
  unidad?: string;
  /** Mínimo o máximo normativo: fuera del rango la respuesta puntúa 0 (sin penalización proporcional). */
  estricto?: boolean;
}

/** RF10 / RF12 - Indicador evaluable (pregunta) con su tipo de respuesta. */
@Entity('preguntas')
export class Pregunta extends BaseEntity {
  @ManyToOne(() => Criterio, (c) => c.preguntas, { onDelete: 'CASCADE' })
  criterio: Criterio;

  @Column({ length: 20, nullable: true })
  codigo: string;

  @Column({ type: 'text' })
  enunciado: string;

  @Column({ type: 'text', nullable: true })
  ayuda: string | null;

  @Column({ type: 'varchar', length: 20 })
  tipo: TipoRespuesta;

  @Column({ type: 'simple-json', nullable: true })
  opciones: OpcionRespuesta[] | null;

  @Column({ type: 'simple-json', nullable: true })
  config: ConfigRespuesta | null;

  @Column({ type: 'real', default: 1 })
  peso: number;

  @Column({ default: true })
  obligatoria: boolean;

  /** RF23 - Si se incumple genera una alerta crítica. */
  @Column({ default: false })
  critica: boolean;

  /** Numeral de la Resolución 205 de 2022 / Manual MN-IDP-05 que respalda el indicador. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  numeralNorma: string | null;

  /**
   * HU-03 - Valor técnico sin respaldo normativo (la norma deja el valor a la metodología del ICA).
   * Se muestra en el diagnóstico como referencia, pero no afecta el puntaje ni genera alertas.
   */
  @Column({ default: false })
  referenciaTecnica: boolean;

  /** Recomendación base usada cuando la IA no está disponible (RNF26). */
  @Column({ type: 'text', nullable: true })
  recomendacion: string | null;

  @Column({ type: 'int', default: 0 })
  orden: number;
}
