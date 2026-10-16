import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Pregunta } from '../checklists/pregunta.entity';
import { Evaluacion } from './evaluacion.entity';

@Entity('respuestas')
@Index(['evaluacion', 'pregunta'], { unique: true })
export class Respuesta extends BaseEntity {
  @ManyToOne(() => Evaluacion, (e) => e.respuestas, { onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @ManyToOne(() => Pregunta, { eager: true, onDelete: 'CASCADE' })
  pregunta: Pregunta;

  /** Valor capturado: texto, número o arreglo según el tipo de pregunta. */
  @Column({ type: 'simple-json', nullable: true })
  valor: unknown;

  /** Puntaje normalizado 0-1 calculado por el motor de puntajes (RF20). */
  @Column({ type: 'real', nullable: true })
  puntaje: number | null;

  /** RF18 - Observación por pregunta. */
  @Column({ type: 'text', nullable: true })
  observacion: string | null;
}
