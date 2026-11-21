import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

/**
 * RNF24 / RNFG03 - Configuración portable de base de datos.
 *  - development: SQLite embebido (sql.js), sin instalación adicional.
 *  - test / production: PostgreSQL administrado (Cloud SQL).
 */
export function databaseConfig(config: ConfigService): TypeOrmModuleOptions {
  const comun = { autoLoadEntities: true };

  if (config.get('DB_TYPE') === 'postgres') {
    // DATABASE_URL: cadena de conexión única (Neon / Vercel Postgres). Si no está, se usan las variables DB_*.
    const url = config.get<string>('DATABASE_URL');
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
