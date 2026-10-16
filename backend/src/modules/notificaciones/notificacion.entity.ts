import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Usuario } from '../usuarios/usuario.entity';

/** RF40 - Notificación dentro de la plataforma. */
@Entity('notificaciones')
export class Notificacion extends BaseEntity {
  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  usuario: Usuario;

  @Column({ length: 160 })
  titulo: string;

  @Column({ type: 'text' })
  mensaje: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  enlace: string | null;

  @Column({ default: false })
  leida: boolean;
}
