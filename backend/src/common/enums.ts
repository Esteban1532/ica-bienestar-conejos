export enum RolCodigo {
  ADMIN = 'ADMIN',
  EVALUADOR = 'EVALUADOR',
  CONSULTOR = 'CONSULTOR',
}

/** RF36 - Estados del ciclo de vida de una evaluación. */
export enum EstadoEvaluacion {
  BORRADOR = 'BORRADOR',
  EN_PROCESO = 'EN_PROCESO',
  FINALIZADA = 'FINALIZADA',
  VALIDADA = 'VALIDADA',
  CERRADA = 'CERRADA',
  /** RF38 - La finca cumplió y se emitió el certificado (estado final). */
  CERTIFICADA = 'CERTIFICADA',
}

/** RF12 - Tipos de respuesta soportados por las preguntas del checklist. */
export enum TipoRespuesta {
  SI_NO = 'SI_NO',
  UNICA = 'UNICA',
  MULTIPLE = 'MULTIPLE',
  ESCALA = 'ESCALA',
  NUMERICA = 'NUMERICA',
  TEXTO = 'TEXTO',
  EVIDENCIA = 'EVIDENCIA',
}

/** RF35 - Tipos de catálogo administrables. */
export enum TipoCatalogo {
  DEPARTAMENTO = 'DEPARTAMENTO',
  MUNICIPIO = 'MUNICIPIO',
  TIPO_PRODUCTOR = 'TIPO_PRODUCTOR',
  SISTEMA_PRODUCTIVO = 'SISTEMA_PRODUCTIVO',
  CATEGORIA_ANIMAL = 'CATEGORIA_ANIMAL',
}

export enum OrigenRecomendacion {
  IA = 'IA',
  REGLAS = 'REGLAS',
  MANUAL = 'MANUAL',
}

/**
 * Paso 3 de la IA - Qué hizo el evaluador con cada recomendación automática (para medir la utilidad de la IA).
 * NO_RESPALDADA: la IA citó un numeral que no está en los hallazgos o no existe en la norma; el sistema la descarta.
 */
export enum EstadoRevision {
  PENDIENTE = 'PENDIENTE',
  ACEPTADA = 'ACEPTADA',
  EDITADA = 'EDITADA',
  DESCARTADA = 'DESCARTADA',
  NO_RESPALDADA = 'NO_RESPALDADA',
}

export enum Prioridad {
  ALTA = 'ALTA',
  MEDIA = 'MEDIA',
  BAJA = 'BAJA',
}
