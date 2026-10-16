import { Column, Entity, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Checklist } from './checklist.entity';
import { Criterio } from './criterio.entity';

/** Dimensión de bienestar animal = sección/etapa de la evaluación (RF15). */
@Entity('dimensiones')
export class Dimension extends BaseEntity {
  @ManyToOne(() => Checklist, (c) => c.dimensiones, { onDelete: 'CASCADE' })
  checklist: Checklist;

  @Column({ length: 160 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ type: 'int', default: 0 })
  orden: number;

  /** RF11 - Ponderación de la dimensión dentro del puntaje total. */
  @Column({ type: 'real', default: 1 })
  peso: number;

  @OneToMany(() => Criterio, (c) => c.dimension, { cascade: true })
  criterios: Criterio[];
}
