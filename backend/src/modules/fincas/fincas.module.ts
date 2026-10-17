import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Finca } from './finca.entity';
import { FincasController } from './fincas.controller';
import { FincasService } from './fincas.service';
import { InventarioAnimal } from './inventario-animal.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Finca, InventarioAnimal])],
  controllers: [FincasController],
  providers: [FincasService],
  exports: [FincasService],
})
export class FincasModule {}
