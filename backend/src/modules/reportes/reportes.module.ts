import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Certificado } from '../evaluaciones/certificado.entity';
import { Evidencia } from '../evaluaciones/evidencia.entity';
import { EvaluacionesModule } from '../evaluaciones/evaluaciones.module';
import { Respuesta } from '../evaluaciones/respuesta.entity';
import { Recomendacion } from '../recomendaciones/recomendacion.entity';
import { Finca } from '../fincas/finca.entity';
import { RecomendacionesModule } from '../recomendaciones/recomendaciones.module';
import { PdfService } from './pdf.service';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Certificado, Finca, Respuesta, Recomendacion, Evidencia]), EvaluacionesModule, RecomendacionesModule],
  controllers: [ReportesController],
  providers: [ReportesService, PdfService],
})
export class ReportesModule {}
