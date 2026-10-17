/** Tipo de columna de fecha compatible con SQLite (desarrollo) y PostgreSQL (Cloud SQL). */
export const DATE_COLUMN = process.env.DB_TYPE === 'postgres' ? 'timestamp' : 'datetime';
