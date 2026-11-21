/**
 * Dónde se guardan los archivos de evidencia.
 *  - En disco (UPLOAD_DIR), por defecto: desarrollo local y contenedores con volumen.
 *  - En la base de datos, con EVIDENCIAS_EN_BD=true: plataformas serverless como Vercel, donde el disco
 *    no es permanente. Vercel limita el cuerpo de cada petición a 4,5 MB, por eso el límite es menor.
 */
export const PREFIJO_BD = 'bd://';

export const evidenciasEnBd = () => process.env.EVIDENCIAS_EN_BD === 'true';

export const LIMITE_DISCO = 25 * 1024 * 1024;
export const LIMITE_BD = 4 * 1024 * 1024;

export const guardadaEnBd = (ruta: string) => ruta.startsWith(PREFIJO_BD);
