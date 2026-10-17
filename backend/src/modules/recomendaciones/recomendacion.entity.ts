import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { OrigenRecomendacion, Prioridad } from '../../common/enums';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';

/** RF24-RF26 - Recomendación generada por IA, por reglas o escrita por el evaluador. */
@Entity('recomendaciones')
export class Recomendacion extends BaseEntity {
  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @Column({ length: 200 })
  titulo: string;

  @Column({ type: 'text' })
  texto: string;

  @Column({ type: 'varchar', length: 10 })
  origen: OrigenRecomendacion;

  @Column({ type: 'varchar', length: 10, default: Prioridad.MEDIA })
  prioridad: Prioridad;

  @Column({ type: 'varchar', length: 160, nullable: true })
  dimension: string | null;

  /** true cuando el evaluador revisó o ajustó el texto (RNF25). */
  @Column({ default: false })
  revisada: boolean;
}
