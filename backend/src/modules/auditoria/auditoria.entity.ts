import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity';

/** RF34 / RNF08 - Bitácora de auditoría. */
@Entity('auditoria')
export class Auditoria {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Usuario, { nullable: true, eager: true, onDelete: 'SET NULL' })
  usuario: Usuario | null;

  @Column({ length: 40 })
  accion: string;

  @Column({ length: 40 })
  entidad: string;

  @Column({ type: 'int', nullable: true })
  entidadId: number | null;

  @Column({ type: 'simple-json', nullable: true })
  detalle: unknown;

  @CreateDateColumn()
  fecha: Date;
}
