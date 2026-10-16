import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Pregunta } from '../checklists/pregunta.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { Evaluacion } from './evaluacion.entity';

/** RF19 - Evidencias (fotos, documentos, videos cortos). */
@Entity('evidencias')
export class Evidencia extends BaseEntity {
  @ManyToOne(() => Evaluacion, { onDelete: 'CASCADE' })
  evaluacion: Evaluacion;

  @ManyToOne(() => Pregunta, { nullable: true, eager: true, onDelete: 'SET NULL' })
  pregunta: Pregunta | null;

  @Column({ length: 200 })
  nombreOriginal: string;

  @Column({ length: 300 })
  ruta: string;

  @Column({ length: 80 })
  mimeType: string;

  @Column({ type: 'int' })
  tamanoBytes: number;

  @ManyToOne(() => Usuario, { nullable: true })
  subidoPor: Usuario | null;
}
