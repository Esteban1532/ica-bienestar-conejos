import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogoItem } from './catalogo-item.entity';
import { CatalogosController } from './catalogos.controller';
import { CatalogosService } from './catalogos.service';
import { Especie } from './especie.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Especie, CatalogoItem])],
  controllers: [CatalogosController],
  providers: [CatalogosService],
  exports: [CatalogosService],
})
export class CatalogosModule {}
