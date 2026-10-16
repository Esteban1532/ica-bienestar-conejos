import { Column, Entity, JoinTable, ManyToMany, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/base.entity';
import { Especie } from '../catalogos/especie.entity';
import { CatalogoItem } from '../catalogos/catalogo-item.entity';
import { Usuario } from '../usuarios/usuario.entity';
import { InventarioAnimal } from './inventario-animal.entity';

@Entity('fincas')
export class Finca extends BaseEntity {
  @Column({ length: 120 })
  nombre: string;

  @Column({ length: 30, nullable: true })
  registroIca: string;

  @Column({ length: 120 })
  propietario: string;

  @Column({ length: 20, nullable: true })
  documentoPropietario: string;

  @Column({ length: 30, nullable: true })
  telefono: string;

  @Column({ length: 120, nullable: true })
  email: string;

  // RF06 - Ubicación geográfica
  @ManyToOne(() => CatalogoItem, { eager: true, nullable: true })
  departamento: CatalogoItem | null;

  @ManyToOne(() => CatalogoItem, { eager: true, nullable: true })
  municipio: CatalogoItem | null;

  @Column({ length: 120, nullable: true })
  vereda: string;

  @Column({ length: 200, nullable: true })
  direccion: string;

  @Column({ type: 'real', nullable: true })
  latitud: number | null;

  @Column({ type: 'real', nullable: true })
  longitud: number | null;

  @Column({ type: 'real', nullable: true })
  areaHectareas: number | null;

  @ManyToOne(() => CatalogoItem, { eager: true, nullable: true })
  tipoProductor: CatalogoItem | null;

  @ManyToOne(() => CatalogoItem, { eager: true, nullable: true })
  sistemaProductivo: CatalogoItem | null;

  // RF07 - Especies asociadas
  @ManyToMany(() => Especie, { eager: true })
  @JoinTable({ name: 'finca_especies' })
  especies: Especie[];

  // RF08 - Inventario
  @OneToMany(() => InventarioAnimal, (i) => i.finca, { cascade: true, eager: true })
  inventario: InventarioAnimal[];

  @ManyToOne(() => Usuario, { nullable: true })
  creadoPor: Usuario | null;
}
