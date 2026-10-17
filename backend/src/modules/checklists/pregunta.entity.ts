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

  /** Recomendación base usada cuando la IA no está disponible (RNF26). */
  @Column({ type: 'text', nullable: true })
  recomendacion: string | null;

  @Column({ type: 'int', default: 0 })
  orden: number;
}
