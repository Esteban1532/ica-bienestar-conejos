import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Configuración común de la API. La usan el servidor normal (main.ts) y la función de Vercel (api/index.ts),
 * para que las dos formas de ejecutar la aplicación se comporten igual.
 */
export function configurarApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:4200', exposedHeaders: ['X-Certificado-Enviado-A'] });
  // RNFG06 - Cabeceras de seguridad básicas para todas las respuestas de la API.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.removeHeader('X-Powered-By');
    next();
  });
  // RNF21 - Validación de datos de entrada en todos los endpoints.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
}
