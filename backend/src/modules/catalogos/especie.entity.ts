import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';

/** RF38 - Especies que pueden activarse o desactivarse en la plataforma. */
@Entity('especies')
export class Especie extends BaseEntity {
  @Column({ length: 30, unique: true })
  codigo: string;

  @Column({ length: 80 })
  nombre: string;

  @Column({ length: 120, nullable: true })
  nombreCientifico: string;

  @Column({ default: true })
  activa: boolean;
}
