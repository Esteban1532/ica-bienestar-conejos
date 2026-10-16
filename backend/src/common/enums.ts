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

export enum Prioridad {
  ALTA = 'ALTA',
  MEDIA = 'MEDIA',
  BAJA = 'BAJA',
}
