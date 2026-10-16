import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { RolCodigo } from '../../common/enums';

@Entity('roles')
export class Rol {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', unique: true, length: 20 })
  codigo: RolCodigo;

  @Column({ length: 60 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;
}
