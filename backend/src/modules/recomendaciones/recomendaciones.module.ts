import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pregunta } from '../checklists/pregunta.entity';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { AccionMejora } from './accion-mejora.entity';
import { IaService } from './ia.service';
import { RecomendacionesController } from './recomendaciones.controller';
import { RecomendacionesService } from './recomendaciones.service';
import { Recomendacion } from './recomendacion.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Recomendacion, AccionMejora, Evaluacion, Pregunta])],
  controllers: [RecomendacionesController],
  providers: [RecomendacionesService, IaService],
  exports: [RecomendacionesService, IaService],
})
export class RecomendacionesModule {}
