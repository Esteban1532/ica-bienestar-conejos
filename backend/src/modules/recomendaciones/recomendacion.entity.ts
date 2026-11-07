import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { EstadoRevision, OrigenRecomendacion, Prioridad } from '../../common/enums';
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

  /** Paso 2 - Numeral de la Res. 205 de 2022 / Manual MN-IDP-05 que respalda la recomendación. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  numeral: string | null;

  /** Modelo de IA que la generó (trazabilidad). */
  @Column({ type: 'varchar', length: 60, nullable: true })
  modelo: string | null;

  /** Paso 3 - Decisión del evaluador sobre la recomendación automática. */
  @Column({ type: 'varchar', length: 15, default: EstadoRevision.PENDIENTE })
  estadoRevision: EstadoRevision;

  /** Texto original generado, para comparar con la versión editada por el evaluador. */
  @Column({ type: 'text', nullable: true })
  textoOriginal: string | null;
}
