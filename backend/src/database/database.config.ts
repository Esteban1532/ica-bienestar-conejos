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
    return {
      ...comun,
      type: 'postgres',
      host: config.get('DB_HOST'),
      port: Number(config.get('DB_PORT') ?? 5432),
      username: config.get('DB_USER'),
      password: config.get('DB_PASSWORD'),
      database: config.get('DB_NAME'),
      // En producción el esquema se gestiona con el script docs/db/schema.sql o migraciones.
      synchronize: config.get('NODE_ENV') !== 'production',
      ssl: config.get('DB_SSL') === 'true' ? { rejectUnauthorized: false } : undefined,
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
