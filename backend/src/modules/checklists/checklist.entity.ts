import { Column, Entity, Index, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Especie } from '../catalogos/especie.entity';
import { Dimension } from './dimension.entity';

/**
 * RF09 / RNF28 - Lista de verificación versionada por especie.
 * Solo una versión por especie puede estar vigente (activa) a la vez.
 */
@Entity('checklists')
@Index(['especie', 'version'], { unique: true })
export class Checklist extends BaseEntity {
  @ManyToOne(() => Especie, { eager: true, nullable: false })
  especie: Especie;

  @Column({ length: 160 })
  nombre: string;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'text', nullable: true })
  fuente: string | null;

  @Column({ default: false })
  activa: boolean;

  /** Puntaje mínimo (0-100) para que la finca pueda certificarse (RF38). */
  @Column({ type: 'real', default: 80 })
  umbralCertificacion: number;

  @OneToMany(() => Dimension, (d) => d.checklist, { cascade: true })
  dimensiones: Dimension[];
}
