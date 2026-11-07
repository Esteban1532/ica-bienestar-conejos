import { TipoRespuesta } from '../../common/enums';
import { OpcionRespuesta, Pregunta } from '../checklists/pregunta.entity';
import { clavesNorma, numeralValido, requisitosPara } from './norma';

/**
 * Paso 4 - IA sobre fotos de evidencia. Funciones puras (sin red ni base de datos) para construir el
 * prompt multimodal y validar lo que responde Gemini antes de mostrárselo al evaluador.
 */

/** Tipos de imagen que Gemini recibe como datos en línea. */
export const MIME_IMAGEN = /^image\/(jpeg|png|webp)$/;
/** Límite de tamaño para enviar la foto en línea (el máximo de la API es 20 MB por solicitud). */
export const MAX_BYTES_IMAGEN = 15 * 1024 * 1024;

export type Confianza = 'ALTA' | 'MEDIA' | 'BAJA';

/** Decisión del evaluador sobre el análisis de una foto. */
export enum EstadoAnalisis {
  PENDIENTE = 'PENDIENTE',
  APLICADA = 'APLICADA',
  DESCARTADA = 'DESCARTADA',
}

/** Respuesta sugerida para la pregunta asociada a la foto, ya validada contra su tipo y opciones. */
export interface SugerenciaRespuesta {
  valor: string | number | string[];
  etiqueta: string;
}

/** Indicador del checklist que se observa en una foto general de la visita. */
export interface HallazgoFoto {
  codigo: string;
  observacion: string;
}

export interface AnalisisEvidencia {
  /** Qué se ve en la foto, en lenguaje del evaluador. */
  descripcion: string;
  /** La foto muestra lo que el indicador evalúa (solo para fotos asociadas a una pregunta). */
  pertinente: boolean;
  /** La foto se tomó en la granja y muestra la instalación en uso (no es una imagen de catálogo o un objeto aislado). */
  fotoDeCampo: boolean;
  sugerencia: SugerenciaRespuesta | null;
  justificacion: string;
  confianza: Confianza;
  /** Numeral de la norma que respalda la sugerencia; solo se conserva si corresponde a la pregunta. */
  numeral: string | null;
  /** Fotos generales: indicadores del checklist que la imagen permite observar. */
  hallazgos: HallazgoFoto[];
}

/** Pregunta resumida para el prompt de las fotos generales. */
export interface IndicadorResumen {
  codigo: string;
  enunciado: string;
}

const OPCIONES_SI_NO: OpcionRespuesta[] = [
  { valor: 'SI', etiqueta: 'Sí', puntaje: 1 },
  { valor: 'NO', etiqueta: 'No', puntaje: 0 },
];

/** Opciones que una foto puede sustentar: se excluye "No aplica", que depende del contexto de la granja. */
export function opcionesDe(p: Pick<Pregunta, 'tipo' | 'opciones'>): OpcionRespuesta[] {
  const base = p.opciones?.length ? p.opciones : p.tipo === TipoRespuesta.SI_NO ? OPCIONES_SI_NO : [];
  return base.filter((o) => o.valor !== 'NA');
}

/** Tipos de respuesta para los que se puede sugerir un valor a partir de una foto. */
export function admiteSugerencia(tipo: TipoRespuesta): boolean {
  return [TipoRespuesta.SI_NO, TipoRespuesta.UNICA, TipoRespuesta.MULTIPLE, TipoRespuesta.ESCALA, TipoRespuesta.NUMERICA].includes(tipo);
}

function formatoRespuesta(p: Pregunta): string {
  const cfg = p.config ?? {};
  switch (p.tipo) {
    case TipoRespuesta.SI_NO:
    case TipoRespuesta.UNICA:
      return `una de estas opciones (usa el valor exacto): ${opcionesDe(p).map((o) => `"${o.valor}" = ${o.etiqueta}`).join('; ')}`;
    case TipoRespuesta.MULTIPLE:
      return `una lista con los valores que apliquen: ${opcionesDe(p).map((o) => `"${o.valor}" = ${o.etiqueta}`).join('; ')}`;
    case TipoRespuesta.ESCALA:
      return `un número entero entre ${cfg.min ?? 1} y ${cfg.max ?? 5}`;
    case TipoRespuesta.NUMERICA:
      return `un número${cfg.unidad ? ` en ${cfg.unidad}` : ''}, solo si en la foto hay una escala o medida legible; si no, null`;
    default:
      return 'null (este indicador no se responde con una foto)';
  }
}

/** Prompt para una foto asociada a un indicador: describe, juzga pertinencia y sugiere la respuesta. */
export function promptFotoPregunta(p: Pregunta, especie: string): string {
  const norma = requisitosPara([p.numeralNorma])
    .map((r) => `- [${r.numeral}] ${r.tema}: ${r.texto}`)
    .join('\n');
  return `Eres un médico veterinario que apoya a un evaluador de bienestar animal del ICA (Colombia) en una granja de ${especie.toLowerCase()}.
El evaluador tomó la foto adjunta como evidencia del siguiente indicador de la lista de chequeo:

Indicador ${p.codigo ?? ''}: ${p.enunciado}
${p.ayuda ? `Ayuda del indicador: ${p.ayuda}\n` : ''}Texto de la norma aplicable (Res. 205 de 2022 y Manual MN-IDP-05):
${norma || '- El indicador no tiene numeral asociado'}

Analiza SOLO lo que se ve en la imagen. No supongas lo que no se observa. Si la foto no muestra lo que el
indicador evalúa, o no permite decidir, marca "pertinente": false o deja "sugerencia" en null.
Una foto sirve como evidencia solo si se tomó en la granja y muestra la instalación en uso (instalada en la
jaula o el galpón, con o sin animales). Si es una imagen de catálogo, un producto sobre fondo neutro, un
dibujo o un objeto aislado, marca "fotoDeCampo": false: no prueba cómo está la granja.

Responde SOLO un objeto JSON:
{"descripcion": qué se observa en la foto (máx. 50 palabras),
 "fotoDeCampo": true si la foto se tomó en la granja con la instalación en uso,
 "pertinente": true si la foto muestra lo que evalúa el indicador,
 "sugerencia": ${formatoRespuesta(p)},
 "justificacion": qué elementos visibles sustentan la sugerencia (máx. 60 palabras),
 "confianza": "ALTA" | "MEDIA" | "BAJA",
 "numeral": numeral de la lista anterior que respalda la sugerencia, o null}.
La sugerencia apoya, pero no reemplaza, el criterio del evaluador, que decide si la aplica.`;
}

/** Prompt para una foto general de la visita: qué indicadores del checklist se pueden observar en ella. */
export function promptFotoGeneral(indicadores: IndicadorResumen[], especie: string): string {
  const lista = indicadores.map((i) => `- ${i.codigo}: ${i.enunciado}`).join('\n');
  return `Eres un médico veterinario que apoya a un evaluador de bienestar animal del ICA (Colombia) en una granja de ${especie.toLowerCase()}.
La foto adjunta es una evidencia general de la visita. Estos son los indicadores de la lista de chequeo:
${lista}

Analiza SOLO lo que se ve en la imagen. Indica qué indicadores de la lista permite observar la foto y qué
se ve sobre cada uno (por ejemplo, suciedad, hacinamiento, animales lesionados, estado de jaulas o bebederos).
No incluyas indicadores que la foto no muestre. Si es una imagen de catálogo, un producto sobre fondo neutro o
un objeto aislado (no tomada en la granja), marca "fotoDeCampo": false y deja "hallazgos" vacío.

Responde SOLO un objeto JSON:
{"descripcion": qué se observa en la foto (máx. 50 palabras),
 "fotoDeCampo": true si la foto se tomó en la granja,
 "hallazgos": [{"codigo": código exacto de la lista, "observacion": lo que se ve sobre ese indicador (máx. 30 palabras)}] (máximo 6),
 "confianza": "ALTA" | "MEDIA" | "BAJA"}.`;
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function confianzaValida(v: unknown): Confianza {
  return v === 'ALTA' || v === 'MEDIA' || v === 'BAJA' ? v : 'BAJA';
}

/** Valida el valor sugerido contra el tipo y las opciones de la pregunta; devuelve null si no es válido. */
export function validarSugerencia(p: Pregunta, valor: unknown): SugerenciaRespuesta | null {
  if (valor === null || valor === undefined || valor === '' || !admiteSugerencia(p.tipo)) return null;
  const cfg = p.config ?? {};
  switch (p.tipo) {
    case TipoRespuesta.SI_NO:
    case TipoRespuesta.UNICA: {
      const o = opcionesDe(p).find((x) => x.valor === String(valor).trim());
      return o ? { valor: o.valor, etiqueta: o.etiqueta } : null;
    }
    case TipoRespuesta.MULTIPLE: {
      const lista = (Array.isArray(valor) ? valor : [valor]).map((v) => String(v).trim());
      const elegidas = opcionesDe(p).filter((o) => lista.includes(o.valor));
      if (!elegidas.length || elegidas.length !== new Set(lista).size) return null;
      return { valor: elegidas.map((o) => o.valor), etiqueta: elegidas.map((o) => o.etiqueta).join(', ') };
    }
    case TipoRespuesta.ESCALA: {
      const v = Number(valor);
      const min = cfg.min ?? 1;
      const max = cfg.max ?? 5;
      if (!Number.isInteger(v) || v < min || v > max) return null;
      return { valor: v, etiqueta: `${v} de ${max}` };
    }
    case TipoRespuesta.NUMERICA: {
      const v = Number(valor);
      if (!Number.isFinite(v) || v < 0) return null;
      if ((cfg.min !== undefined && v < cfg.min) || (cfg.max !== undefined && v > cfg.max)) return null;
      return { valor: v, etiqueta: `${v}${cfg.unidad ? ` ${cfg.unidad}` : ''}` };
    }
    default:
      return null;
  }
}

/**
 * Normaliza la respuesta de Gemini para una foto asociada a una pregunta. Descarta una sugerencia que no
 * corresponde a las opciones, la anula si la foto no es pertinente y solo conserva un numeral de la pregunta.
 */
export function normalizarAnalisisPregunta(raw: unknown, p: Pregunta): AnalisisEvidencia {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  // Una imagen de catálogo o un objeto aislado no prueba cómo está la granja: no se sugiere respuesta.
  const fotoDeCampo = r.fotoDeCampo !== false;
  const pertinente = r.pertinente === true && fotoDeCampo;
  const sugerencia = pertinente ? validarSugerencia(p, r.sugerencia) : null;
  const numeral = texto(r.numeral, 60) || null;
  return {
    descripcion: texto(r.descripcion, 600),
    pertinente,
    fotoDeCampo,
    sugerencia,
    justificacion: texto(r.justificacion, 800),
    // Una medida tomada de una foto nunca es de confianza alta: debe verificarse en campo.
    confianza: p.tipo === TipoRespuesta.NUMERICA && confianzaValida(r.confianza) === 'ALTA' ? 'MEDIA' : confianzaValida(r.confianza),
    numeral: sugerencia && numeral && numeralValido(numeral, clavesNorma([p.numeralNorma])) ? numeral : null,
    hallazgos: [],
  };
}

/** Normaliza la respuesta de Gemini para una foto general: solo conserva códigos que existen en el checklist. */
export function normalizarAnalisisGeneral(raw: unknown, indicadores: IndicadorResumen[]): AnalisisEvidencia {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const codigos = new Set(indicadores.map((i) => i.codigo.toUpperCase()));
  const vistos = new Set<string>();
  const hallazgos: HallazgoFoto[] = [];
  for (const h of Array.isArray(r.hallazgos) && r.fotoDeCampo !== false ? r.hallazgos : []) {
    const codigo = texto((h as Record<string, unknown>)?.codigo, 20).toUpperCase();
    const observacion = texto((h as Record<string, unknown>)?.observacion, 300);
    if (!codigos.has(codigo) || vistos.has(codigo) || !observacion) continue;
    vistos.add(codigo);
    hallazgos.push({ codigo, observacion });
    if (hallazgos.length === 6) break;
  }
  return {
    descripcion: texto(r.descripcion, 600),
    pertinente: hallazgos.length > 0,
    fotoDeCampo: r.fotoDeCampo !== false,
    sugerencia: null,
    justificacion: '',
    confianza: confianzaValida(r.confianza),
    numeral: null,
    hallazgos,
  };
}
