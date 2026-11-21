export type RolCodigo = 'ADMIN' | 'EVALUADOR' | 'CONSULTOR';
export type EstadoEvaluacion = 'BORRADOR' | 'EN_PROCESO' | 'FINALIZADA' | 'VALIDADA' | 'CERRADA' | 'CERTIFICADA';
export type TipoRespuesta = 'SI_NO' | 'UNICA' | 'MULTIPLE' | 'ESCALA' | 'NUMERICA' | 'TEXTO' | 'EVIDENCIA';
export type Prioridad = 'ALTA' | 'MEDIA' | 'BAJA';

export interface UsuarioSesion {
  id: number;
  email: string;
  nombre: string;
  rol: RolCodigo;
}

export interface Rol {
  id: number;
  codigo: RolCodigo;
  nombre: string;
}

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  activo: boolean;
  rol: Rol;
  creadoEn: string;
}

export interface Especie {
  id: number;
  codigo: string;
  nombre: string;
  nombreCientifico?: string;
  activa: boolean;
}

export interface CatalogoItem {
  id: number;
  tipo: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  padre?: CatalogoItem | null;
}

export interface InventarioAnimal {
  id?: number;
  especie: Especie;
  categoria: string;
  rangoEdad?: string;
  cantidad: number;
}

export interface Finca {
  id: number;
  nombre: string;
  registroIca?: string;
  propietario: string;
  documentoPropietario?: string;
  telefono?: string;
  email?: string;
  departamento?: CatalogoItem | null;
  municipio?: CatalogoItem | null;
  vereda?: string;
  direccion?: string;
  latitud?: number | null;
  longitud?: number | null;
  areaHectareas?: number | null;
  tipoProductor?: CatalogoItem | null;
  sistemaProductivo?: CatalogoItem | null;
  especies: Especie[];
  inventario?: InventarioAnimal[];
}

export interface Opcion {
  valor: string;
  etiqueta: string;
  puntaje: number;
}

export interface Pregunta {
  id: number;
  codigo?: string;
  enunciado: string;
  ayuda?: string | null;
  tipo: TipoRespuesta;
  opciones?: Opcion[] | null;
  config?: { min?: number; max?: number; optimoMin?: number; optimoMax?: number; unidad?: string; estricto?: boolean } | null;
  peso: number;
  obligatoria: boolean;
  critica: boolean;
  recomendacion?: string | null;
  /** Numeral de la Res. 205 de 2022 / Manual MN-IDP-05 que respalda el indicador. */
  numeralNorma?: string | null;
  /** HU-03 - Valor sin respaldo normativo: se muestra pero no afecta el puntaje. */
  referenciaTecnica?: boolean;
  orden: number;
}

export interface Criterio {
  id: number;
  nombre: string;
  orden: number;
  peso: number;
  preguntas: Pregunta[];
}

export interface Dimension {
  id: number;
  nombre: string;
  descripcion?: string | null;
  orden: number;
  peso: number;
  criterios: Criterio[];
}

export interface Checklist {
  id: number;
  especie: Especie;
  nombre: string;
  version: number;
  fuente?: string | null;
  activa: boolean;
  umbralCertificacion: number;
  dimensiones: Dimension[];
}

export interface Respuesta {
  id: number;
  pregunta: Pregunta;
  valor: unknown;
  puntaje: number | null;
  observacion: string | null;
}

export interface Hallazgo {
  preguntaId: number;
  codigo: string;
  enunciado: string;
  dimension: string;
  puntaje: number;
  critica: boolean;
  numeral?: string | null;
}

export interface Diagnostico {
  dimensiones: { dimensionId: number; nombre: string; puntaje: number; criterios: { criterioId: number; nombre: string; puntaje: number }[] }[];
  fortalezas: string[];
  incumplimientos: Hallazgo[];
  alertasCriticas: Hallazgo[];
  oportunidadesMejora: string[];
  referenciasTecnicas?: Hallazgo[];
  resumen: string;
}

export type EstadoAnalisis = 'PENDIENTE' | 'APLICADA' | 'DESCARTADA';

/** Paso 4 - Análisis de una foto de evidencia con IA. */
export interface AnalisisEvidencia {
  descripcion: string;
  pertinente: boolean;
  /** La foto se tomó en la granja con la instalación en uso (no es una imagen de catálogo). */
  fotoDeCampo?: boolean;
  sugerencia: { valor: string | number | string[]; etiqueta: string } | null;
  justificacion: string;
  confianza: 'ALTA' | 'MEDIA' | 'BAJA';
  numeral: string | null;
  hallazgos: { codigo: string; observacion: string }[];
}

export interface Evidencia {
  id: number;
  nombreOriginal: string;
  mimeType: string;
  tamanoBytes: number;
  pregunta?: Pregunta | null;
  creadoEn: string;
  analisisIa?: AnalisisEvidencia | null;
  analisisModelo?: string | null;
  analisisEstado?: EstadoAnalisis | null;
  analizadoEn?: string | null;
}

/** Paso 4 - Uso de la IA sobre fotos y decisión del evaluador. */
export interface MetricasFotos {
  analizadas: number;
  conSugerencia: number;
  aplicadas: number;
  descartadas: number;
  pendientes: number;
  tasaAplicacion: number;
  modelos: Record<string, number>;
}

export interface Evaluacion {
  id: number;
  finca: Finca;
  especie: Especie;
  evaluador: Usuario;
  estado: EstadoEvaluacion;
  fechaVisita: string;
  ultimoGuardado: string | null;
  fechaFinalizacion: string | null;
  seccionActual: number;
  observacionGeneral: string | null;
  puntajeTotal: number | null;
  nivel: string | null;
  diagnostico: Diagnostico | null;
  respuestas?: Respuesta[];
  checklist?: Checklist;
  evidencias?: Evidencia[];
}

export interface Recomendacion {
  id: number;
  titulo: string;
  texto: string;
  origen: 'IA' | 'REGLAS' | 'MANUAL';
  prioridad: Prioridad;
  dimension: string | null;
  revisada: boolean;
  /** Numeral de la norma que respalda la recomendación. */
  numeral?: string | null;
  /** Modelo de IA que la generó. */
  modelo?: string | null;
  estadoRevision?: 'PENDIENTE' | 'ACEPTADA' | 'EDITADA' | 'DESCARTADA' | 'NO_RESPALDADA';
}

export interface AccionMejora {
  id: number;
  descripcion: string;
  responsable: string;
  prioridad: Prioridad;
  plazo: string;
  estado: 'PENDIENTE' | 'EN_CURSO' | 'CUMPLIDA';
}

export interface Notificacion {
  id: number;
  titulo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  creadoEn: string;
}

export interface Agrupado {
  nombre: string;
  cantidad: number;
  promedio: number;
}

export interface Tablero {
  totales: {
    fincas: number;
    evaluaciones: number;
    conResultado: number;
    enProceso: number;
    pendientesValidacion: number;
    promedioGeneral: number;
    conAlertasCriticas: number;
  };
  porNivel: Agrupado[];
  porEspecie: Agrupado[];
  porMunicipio: Agrupado[];
  porFinca: Agrupado[];
  porPeriodo: Agrupado[];
  porDimension: { nombre: string; promedio: number }[];
  hallazgosFrecuentes: { codigo: string; enunciado: string; veces: number; critica: boolean }[];
  /** Uso de la IA (Gemini) en las evaluaciones filtradas. */
  ia?: { recomendaciones: MetricasIa; fotos: MetricasFotos };
}

export interface Auditoria {
  id: number;
  usuario: Usuario | null;
  accion: string;
  entidad: string;
  entidadId: number | null;
  detalle: unknown;
  fecha: string;
}

/** HU-25 - Resultados estadísticos. */
export interface ResumenEstadistico {
  n: number;
  media: number | null;
  mediana: number | null;
  desviacion: number | null;
  minimo: number | null;
  maximo: number | null;
  cv: number | null;
}

export interface IndicadorCumplimiento {
  codigo: string;
  enunciado: string;
  numeral: string | null;
  critica: boolean;
  referenciaTecnica: boolean;
  evaluadas: number;
  cumplen: number;
  porcentaje: number;
}

export interface Estadisticas {
  generado: string;
  muestra: { evaluaciones: number; fincas: number; desde: string | null; hasta: string | null };
  puntajeTotal: ResumenEstadistico;
  histograma: { rango: string; cantidad: number }[];
  niveles: { nivel: string; cantidad: number; porcentaje: number }[];
  dimensiones: ({ nombre: string } & ResumenEstadistico)[];
  libertades: ({ numero: number; nombre: string; dimensiones: string[] } & ResumenEstadistico)[];
  indicadores: {
    evaluados: number;
    cumplimientoPromedio: number;
    menorCumplimiento: IndicadorCumplimiento[];
    mayorCumplimiento: IndicadorCumplimiento[];
    referenciasTecnicas: IndicadorCumplimiento[];
    todos: IndicadorCumplimiento[];
  };
  alertasCriticas: {
    evaluacionesConAlertas: number;
    porcentaje: number;
    frecuentes: { codigo: string; enunciado: string; numeral: string | null; veces: number }[];
  };
  porTipoProductor: ({ nombre: string } & ResumenEstadistico)[];
  porSistemaProductivo: ({ nombre: string } & ResumenEstadistico)[];
  porMunicipio: ({ nombre: string } & ResumenEstadistico)[];
  correlacionInventario: { r: number | null; interpretacion: string; pares: number };
  ia: MetricasIa;
  fotos?: MetricasFotos;
}

/** Paso 3 - Decisiones del evaluador sobre recomendaciones automáticas. */
export interface DecisionesRecomendaciones {
  generadas: number;
  pendientes: number;
  aceptadas: number;
  editadas: number;
  descartadas: number;
  revisadas: number;
  tasaAceptacion: number;
  tasaUtilidad: number;
  conNumeral: number;
}

export interface MetricasIa {
  ia: DecisionesRecomendaciones;
  reglas: DecisionesRecomendaciones;
  manuales: number;
  control: { propuestasIa: number; noRespaldadas: number; tasaRespaldo: number };
  modelos: Record<string, number>;
}
