import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { DATE_COLUMN } from '../../common/db-types';
import { Prioridad } from '../../common/enums';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { Recomendacion } from './recomendacion.entity';

/** RF27 - Acción del plan de mejora. */
@Entity('acciones_mejora')
export class AccionMejora extends BaseEntity {
  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @ManyToOne(() => Recomendacion, { nullable: true, onDelete: 'SET NULL' })
  recomendacion: Recomendacion | null;

  @Column({ type: 'text' })
  descripcion: string;

  @Column({ length: 120 })
  responsable: string;

  @Column({ type: 'varchar', length: 10, default: Prioridad.MEDIA })
  prioridad: Prioridad;

  @Column({ type: DATE_COLUMN })
  plazo: Date;

  @Column({ length: 20, default: 'PENDIENTE' })
  estado: string;
}
