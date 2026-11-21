import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import type { Request, Response } from 'express';
import { AppModule } from '../src/app.module';
import { configurarApp } from '../src/app.setup';

/**
 * Despliegue en Vercel: la API se ejecuta como una función serverless.
 * La aplicación NestJS se crea una sola vez por instancia y se reutiliza en las siguientes peticiones
 * (arranque en frío solo en la primera). vercel.json envía todas las rutas a esta función.
 */
const servidor = express();
let lista: Promise<void> | null = null;

async function crear() {
  const app = await NestFactory.create(AppModule, new ExpressAdapter(servidor), { logger: ['error', 'warn', 'log'] });
  configurarApp(app);
  await app.init();
}

export default async function handler(req: Request, res: Response) {
  lista ??= crear().catch((e) => {
    lista = null; // si falla el arranque, el siguiente intento vuelve a crearla
    throw e;
  });
  await lista;
  servidor(req, res);
}
