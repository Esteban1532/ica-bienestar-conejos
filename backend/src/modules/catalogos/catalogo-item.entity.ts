import { Column, Entity, Index, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { TipoCatalogo } from '../../common/enums';

/** RF35 - Catálogo genérico (municipios, tipos de productor, sistemas productivos...). */
@Entity('catalogo_items')
@Index(['tipo', 'codigo'], { unique: true })
export class CatalogoItem extends BaseEntity {
  @Column({ type: 'varchar', length: 30 })
  tipo: TipoCatalogo;

  @Column({ length: 30 })
  codigo: string;

  @Column({ length: 120 })
  nombre: string;

  /** Jerarquía opcional, p. ej. municipio -> departamento. */
  @ManyToOne(() => CatalogoItem, { nullable: true, onDelete: 'SET NULL' })
  padre: CatalogoItem | null;

  @Column({ default: true })
  activo: boolean;
}
