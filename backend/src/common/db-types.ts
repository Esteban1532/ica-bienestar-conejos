import { readFileSync } from 'fs';

/**
 * Motor de base de datos. Los decoradores de las entidades se evalúan al importar los archivos, antes de que
 * ConfigModule cargue el .env; por eso, si DB_TYPE no está en el entorno, se lee directamente del archivo .env.
 */
function tipoBd(): string | undefined {
  if (process.env.DB_TYPE) return process.env.DB_TYPE;
  try {
    return readFileSync('.env', 'utf8').match(/^\s*DB_TYPE\s*=\s*["']?(\w+)/m)?.[1];
  } catch {
    return undefined;
  }
}

const ES_POSTGRES = tipoBd() === 'postgres';

/** Tipo de columna de fecha compatible con SQLite (desarrollo) y PostgreSQL. */
export const DATE_COLUMN = ES_POSTGRES ? 'timestamp' : 'datetime';

/** Tipo de columna binaria (archivos guardados en la base de datos) compatible con SQLite y PostgreSQL. */
export const BLOB_COLUMN = ES_POSTGRES ? 'bytea' : 'blob';
