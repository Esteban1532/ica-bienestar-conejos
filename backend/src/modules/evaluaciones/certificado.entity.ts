import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Evaluacion } from './evaluacion.entity';

/** RF38 - Certificado de bienestar animal emitido a una finca. */
@Entity('certificados')
export class Certificado extends BaseEntity {
  @ManyToOne(() => Evaluacion, { eager: true, onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @Column({ length: 40, unique: true })
  codigo: string;

  @Column({ type: 'real' })
  puntaje: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  enviadoA: string | null;
}
