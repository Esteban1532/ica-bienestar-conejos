import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Rol } from './rol.entity';
import { DATE_COLUMN } from '../../common/db-types';

@Entity('usuarios')
export class Usuario extends BaseEntity {
  @Column({ length: 120 })
  nombre: string;

  @Column({ length: 120, unique: true })
  email: string;

  @Column({ select: false })
  passwordHash: string;

  @ManyToOne(() => Rol, { eager: true, nullable: false })
  rol: Rol;

  @Column({ default: true })
  activo: boolean;

  @Column({ type: 'varchar', nullable: true, select: false })
  resetToken: string | null;

  @Column({ type: DATE_COLUMN, nullable: true, select: false })
  resetExpira: Date | null;
}
