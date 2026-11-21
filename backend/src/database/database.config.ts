import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

/**
 * RNF24 / RNFG03 - Configuración portable de base de datos.
 *  - development: SQLite embebido (sql.js), sin instalación adicional.
 *  - test / production: PostgreSQL administrado (Cloud SQL).
 */
/**
 * PostgreSQL guarda las fechas en columnas "timestamp" sin zona horaria. Para que la hora no se corra
 * (el servidor de la base está en UTC y el de la aplicación puede estar en Bogotá), se escriben y se leen
 * siempre en UTC; el navegador las muestra luego en la hora local del usuario.
 */
function fechasEnUtc() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pg = require('pg') as {
    types: { setTypeParser(oid: number, parser: (valor: string) => unknown): void };
    defaults: Record<string, unknown>;
  };
  const TIMESTAMP_SIN_ZONA = 1114;
  pg.types.setTypeParser(TIMESTAMP_SIN_ZONA, (valor) => new Date(`${valor.replace(' ', 'T')}Z`));
  pg.defaults.parseInputDatesAsUTC = true;
}

export function databaseConfig(config: ConfigService): TypeOrmModuleOptions {
  const comun = { autoLoadEntities: true };

  if (config.get('DB_TYPE') === 'postgres') {
    // DATABASE_URL: cadena de conexión única (Neon / Vercel Postgres). Si no está, se usan las variables DB_*.
    fechasEnUtc();
    const url = config.get<string>('DATABASE_URL');
    // Indica a qué servidor se conecta (sin usuario ni contraseña) para diagnosticar la configuración.
    let servidor = config.get<string>('DB_HOST') ?? 'sin DB_HOST';
    try {
      if (url) servidor = new URL(url).hostname;
    } catch {
      servidor = 'DATABASE_URL con formato inválido';
    }
    Logger.log(`PostgreSQL: ${url ? 'DATABASE_URL' : 'variables DB_*'} → ${servidor}`, 'BaseDeDatos');
    return {
      ...comun,
      type: 'postgres',
      ...(url
        ? { url }
        : {
            host: config.get<string>('DB_HOST'),
            port: Number(config.get<string>('DB_PORT') ?? 5432),
            username: config.get<string>('DB_USER'),
            password: config.get<string>('DB_PASSWORD'),
            database: config.get<string>('DB_NAME'),
          }),
      // En producción el esquema se gestiona con el script docs/db/schema.sql o migraciones;
      // DB_SYNCHRONIZE=true lo fuerza (solo para crear las tablas la primera vez).
      synchronize: config.get('DB_SYNCHRONIZE') === 'true' || config.get('NODE_ENV') !== 'production',
      ssl: config.get('DB_SSL') === 'true' ? { rejectUnauthorized: false } : undefined,
      // En serverless cada instancia abre su propio pool: pocas conexiones por instancia.
      extra: { max: Number(config.get('DB_POOL_MAX') ?? 10) },
    };
  }

  const ruta = config.get<string>('DB_SQLITE_PATH') ?? 'data/ica.sqlite';
  mkdirSync(dirname(ruta), { recursive: true });
  return {
    ...comun,
    type: 'sqljs',
    location: ruta,
    autoSave: true,
    synchronize: true,
  };
}
