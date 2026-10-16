import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Certificado } from '../evaluaciones/certificado.entity';
import { EvaluacionesModule } from '../evaluaciones/evaluaciones.module';
import { Finca } from '../fincas/finca.entity';
import { RecomendacionesModule } from '../recomendaciones/recomendaciones.module';
import { PdfService } from './pdf.service';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Certificado, Finca]), EvaluacionesModule, RecomendacionesModule],
  controllers: [ReportesController],
  providers: [ReportesService, PdfService],
})
export class ReportesModule {}
