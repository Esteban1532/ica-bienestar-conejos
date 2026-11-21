import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage, memoryStorage } from 'multer';
import { evidenciasEnBd, LIMITE_BD, LIMITE_DISCO } from './almacen-evidencias';
import { extname } from 'path';
import { Especie } from '../catalogos/especie.entity';
import { ChecklistsModule } from '../checklists/checklists.module';
import { FincasModule } from '../fincas/fincas.module';
import { RecomendacionesModule } from '../recomendaciones/recomendaciones.module';
import { Certificado } from './certificado.entity';
import { EvaluacionesController } from './evaluaciones.controller';
import { EvaluacionesService } from './evaluaciones.service';
import { Evaluacion } from './evaluacion.entity';
import { Evidencia } from './evidencia.entity';
import { MotorPuntajeService } from './motor-puntaje.service';
import { Respuesta } from './respuesta.entity';

/** Tipos de archivo admitidos como evidencia: fotos, documentos y videos cortos. */
const MIME_PERMITIDOS = /^(image\/(jpeg|png|webp)|application\/pdf|video\/(mp4|webm|quicktime)|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;

@Module({
  imports: [
    TypeOrmModule.forFeature([Evaluacion, Respuesta, Evidencia, Certificado, Especie]),
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const enBd = evidenciasEnBd();
        const destino = config.get<string>('UPLOAD_DIR') ?? 'uploads';
        // En serverless el disco es de solo lectura: el archivo queda en memoria y se guarda en la base de datos.
        if (!enBd) mkdirSync(destino, { recursive: true });
        return {
          storage: enBd
            ? memoryStorage()
            : diskStorage({
                destination: destino,
                filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
              }),
          limits: { fileSize: enBd ? LIMITE_BD : LIMITE_DISCO },
          fileFilter: (_req, file, cb) =>
            MIME_PERMITIDOS.test(file.mimetype)
              ? cb(null, true)
              : cb(new BadRequestException('Tipo de archivo no permitido (use JPG, PNG, PDF, DOCX, MP4 o WEBM)'), false),
        };
      },
    }),
    ChecklistsModule,
    FincasModule,
    RecomendacionesModule,
  ],
  controllers: [EvaluacionesController],
  providers: [EvaluacionesService, MotorPuntajeService],
  exports: [EvaluacionesService, MotorPuntajeService],
})
export class EvaluacionesModule {}
