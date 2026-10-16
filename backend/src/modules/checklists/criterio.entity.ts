import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Dimension } from './dimension.entity';
import { Pregunta } from './pregunta.entity';

/** RF10 - Criterio de evaluación (agrupa indicadores/preguntas). */
@Entity('criterios')
export class Criterio extends BaseEntity {
  @ManyToOne(() => Dimension, (d) => d.criterios, { onDelete: 'CASCADE' })
  dimension: Dimension;

  @Column({ length: 160 })
  nombre: string;

  @Column({ type: 'int', default: 0 })
  orden: number;

  @Column({ type: 'real', default: 1 })
  peso: number;

  @OneToMany(() => Pregunta, (p) => p.criterio, { cascade: true })
  preguntas: Pregunta[];
}
