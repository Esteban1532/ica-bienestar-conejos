import { Column, Entity, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Especie } from '../catalogos/especie.entity';
import { Finca } from './finca.entity';

/** RF08 - Número de animales por especie y categoría / grupo etario. */
@Entity('inventario_animal')
export class InventarioAnimal extends BaseEntity {
  @ManyToOne(() => Finca, (f) => f.inventario, { onDelete: 'CASCADE' })
  finca: Finca;

  @ManyToOne(() => Especie, { eager: true })
  especie: Especie;

  /** Ej.: Reproductoras, Reproductores, Gazapos lactantes, Engorde... */
  @Column({ length: 80 })
  categoria: string;

  @Column({ length: 60, nullable: true })
  rangoEdad: string;

  @Column({ type: 'int', default: 0 })
  cantidad: number;
}
