import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { Checklist } from './checklist.entity';
import { ChecklistsController } from './checklists.controller';
import { ChecklistsService } from './checklists.service';
import { Criterio } from './criterio.entity';
import { Dimension } from './dimension.entity';
import { Pregunta } from './pregunta.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Checklist, Dimension, Criterio, Pregunta, Evaluacion])],
  controllers: [ChecklistsController],
  providers: [ChecklistsService],
  exports: [ChecklistsService],
})
export class ChecklistsModule {}
