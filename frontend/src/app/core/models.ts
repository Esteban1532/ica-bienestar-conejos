export type RolCodigo = 'ADMIN' | 'EVALUADOR' | 'CONSULTOR';
export type EstadoEvaluacion = 'BORRADOR' | 'EN_PROCESO' | 'FINALIZADA' | 'VALIDADA' | 'CERRADA';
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
  config?: { min?: number; max?: number; optimoMin?: number; optimoMax?: number; unidad?: string } | null;
  peso: number;
  obligatoria: boolean;
  critica: boolean;
  recomendacion?: string | null;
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
}

export interface Diagnostico {
  dimensiones: { dimensionId: number; nombre: string; puntaje: number; criterios: { criterioId: number; nombre: string; puntaje: number }[] }[];
  fortalezas: string[];
  incumplimientos: Hallazgo[];
  alertasCriticas: Hallazgo[];
  oportunidadesMejora: string[];
  resumen: string;
}

export interface Evidencia {
  id: number;
  nombreOriginal: string;
  mimeType: string;
  tamanoBytes: number;
  pregunta?: Pregunta | null;
  creadoEn: string;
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
