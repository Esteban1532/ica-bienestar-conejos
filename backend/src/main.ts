import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:4200', exposedHeaders: ['X-Certificado-Enviado-A'] });
  // RNF21 - Validación de datos de entrada en todos los endpoints.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  Logger.log(`API ICA Bienestar Animal escuchando en http://localhost:${port}/api`, 'Bootstrap');
}
bootstrap();
