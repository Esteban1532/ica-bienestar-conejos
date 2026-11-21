import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prioridad } from '../../common/enums';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';
import { clavesNorma, numeralValido, requisitosPara } from './norma';

export interface RecomendacionIa {
  titulo: string;
  texto: string;
  prioridad: Prioridad;
  dimension: string | null;
  /** Numeral de la norma que respalda la recomendación. */
  numeral: string | null;
}

/** Resultado de una llamada a la IA: recomendaciones respaldadas y las descartadas por citar mal la norma. */
export interface ResultadoIa {
  respaldadas: RecomendacionIa[];
  noRespaldadas: RecomendacionIa[];
}

/**
 * Resultado completo de una generación. Se devuelve por llamada (sin estado compartido)
 * para que dos evaluaciones concurrentes no mezclen sus recomendaciones ni sus errores.
 */
export interface ResultadoRecomendacion {
  recomendaciones: RecomendacionIa[] | null;
  noRespaldadas: RecomendacionIa[];
  modelo: string | null;
  error: string | null;
}

export type ResultadoImagen = { datos: unknown; modelo: string } | { error: string };

const MODELO_POR_DEFECTO = 'gemini-3.5-flash';
/** Respaldo si el principal está saturado; se reemplaza con GEMINI_MODELOS_RESPALDO. */
const RESPALDO_POR_DEFECTO = 'gemini-3.8-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest';
const INTENTOS_POR_MODELO = 3;

type ErrorIa = Error & { reintentable?: boolean };

/** Parte de un mensaje para Gemini: texto o imagen en línea (base64). */
type ParteContenido = { text: string } | { inlineData: { mimeType: string; data: string } };

/**
 * RF24 / RF25 / RNFG04 - Cliente del servicio de IA de Google (Gemini API).
 * Devuelve null si no hay clave configurada o el servicio falla (RNF26).
 */
@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);

  constructor(private readonly config: ConfigService) {}

  get disponible() {
    return !!this.config.get<string>('GEMINI_API_KEY');
  }

  /** Modelo principal y modelos de respaldo (GEMINI_MODEL y GEMINI_MODELOS_RESPALDO, separados por comas). */
  get modelos(): string[] {
    const principal = this.config.get<string>('GEMINI_MODEL') || MODELO_POR_DEFECTO;
    const respaldo = (this.config.get<string>('GEMINI_MODELOS_RESPALDO') || RESPALDO_POR_DEFECTO)
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    return [...new Set([principal, ...respaldo])];
  }

  /**
   * Pide las recomendaciones a Gemini. Si el modelo está saturado (HTTP 503) o se superó la cuota por minuto (429),
   * reintenta con espera creciente y luego prueba los modelos de respaldo. Si todo falla devuelve un resultado
   * con `recomendaciones: null` y el motivo, y el sistema usa las recomendaciones por reglas (RNF26).
   */
  async recomendar(ev: Evaluacion): Promise<ResultadoRecomendacion> {
    const sinIa = (error: string, modelo: string | null = null): ResultadoRecomendacion => ({
      recomendaciones: null,
      noRespaldadas: [],
      modelo,
      error,
    });
    if (!this.disponible) return sinIa('No hay GEMINI_API_KEY configurada');
    if (!ev.diagnostico) return sinIa('La evaluación aún no tiene diagnóstico');
    // Paso 2 - Solo se aceptan numerales que correspondan a los hallazgos enviados.
    const permitidos = clavesNorma(ev.diagnostico.incumplimientos.map((h) => h.numeral));
    const r = await this.conModelos([{ text: this.construirPrompt(ev) }], 0.3, (texto) =>
      filtrarRespaldadas(leerRecomendaciones(texto), permitidos),
    );
    if ('error' in r) return sinIa(r.error);
    if (!r.resultado.respaldadas.length) {
      return {
        recomendaciones: null,
        noRespaldadas: r.resultado.noRespaldadas,
        modelo: r.modelo,
        error: 'La IA no citó ningún numeral válido de la norma; se usan recomendaciones por reglas',
      };
    }
    return { recomendaciones: r.resultado.respaldadas, noRespaldadas: r.resultado.noRespaldadas, modelo: r.modelo, error: null };
  }

  /**
   * Paso 4 - Envía una foto de evidencia con su prompt y devuelve el JSON que responde Gemini (sin validar;
   * la validación contra la pregunta la hace quien llama). Usa la misma cadena de modelos y reintentos.
   */
  async analizarImagen(prompt: string, imagen: Buffer, mimeType: string): Promise<ResultadoImagen> {
    if (!this.disponible) return { error: 'No hay GEMINI_API_KEY configurada' };
    const partes: ParteContenido[] = [{ inlineData: { mimeType, data: imagen.toString('base64') } }, { text: prompt }];
    const r = await this.conModelos(partes, 0.2, (texto) => {
      const datos = JSON.parse(texto) as unknown;
      if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('La respuesta de la IA no es un objeto JSON');
      return datos;
    });
    return 'error' in r ? { error: r.error } : { datos: r.resultado, modelo: r.modelo };
  }

  /**
   * Recorre el modelo principal y los de respaldo. Si un modelo está saturado (HTTP 503) o se superó la cuota por
   * minuto (429), reintenta con espera creciente; si la cuota está agotada o la respuesta no se puede leer, pasa al
   * siguiente. Si ninguno responde devuelve el motivo del fallo (RNF26).
   */
  private async conModelos<T>(
    partes: ParteContenido[],
    temperatura: number,
    procesar: (texto: string) => T,
  ): Promise<{ resultado: T; modelo: string } | { error: string }> {
    const errores: string[] = [];
    for (const modelo of this.modelos) {
      for (let intento = 1; intento <= INTENTOS_POR_MODELO; intento++) {
        try {
          const resultado = procesar(await this.generar(modelo, partes, temperatura));
          return { resultado, modelo };
        } catch (err) {
          const e = err as ErrorIa;
          errores.push(`${modelo} (intento ${intento}): ${e.message}`);
          this.logger.warn(`Servicio de IA no disponible (${modelo}, intento ${intento}): ${e.message}`);
          if (!e.reintentable || intento === INTENTOS_POR_MODELO) break;
          await new Promise((r) => setTimeout(r, 2000 * intento));
        }
      }
    }
    return { error: errores.join(' | ').slice(0, 600) };
  }

  /** Diagnóstico: modelos de Gemini que la clave puede usar para generar contenido. */
  async modelosDisponibles(): Promise<{ configurados: string[]; disponibles: string[]; error?: string }> {
    if (!this.disponible) return { configurados: this.modelos, disponibles: [], error: 'No hay GEMINI_API_KEY configurada' };
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
        headers: { 'x-goog-api-key': this.config.get<string>('GEMINI_API_KEY')! },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw await this.errorDeRespuesta(res);
      const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
      const disponibles = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''));
      return { configurados: this.modelos, disponibles };
    } catch (err) {
      return { configurados: this.modelos, disponibles: [], error: (err as Error).message };
    }
  }

  /** Llama a generateContent y devuelve el texto de la respuesta (JSON). */
  private async generar(modelo: string, partes: ParteContenido[], temperatura: number): Promise<string> {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.config.get<string>('GEMINI_API_KEY')!,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: partes }],
        generationConfig: { responseMimeType: 'application/json', temperature: temperatura },
      }),
      signal: AbortSignal.timeout(60000), // los modelos recientes razonan antes de responder
    });
    if (!res.ok) throw await this.errorDeRespuesta(res);
    const data = await res.json();
    const texto: string | undefined = data?.candidates?.[0]?.content?.parts?.find((x: { text?: string }) => x?.text)?.text;
    if (!texto) throw new Error('La IA no devolvió contenido');
    return texto;
  }

  /** Convierte una respuesta de error de Google en un mensaje legible (nunca incluye la clave). */
  private async errorDeRespuesta(res: Response): Promise<ErrorIa> {
    const detalle = await res.text().catch(() => '');
    let mensaje = detalle;
    try {
      mensaje = JSON.parse(detalle)?.error?.message ?? detalle;
    } catch {
      // la respuesta no era JSON
    }
    const error = new Error(`HTTP ${res.status} - ${String(mensaje).slice(0, 300)}`) as ErrorIa;
    // Una cuota agotada (429 "quota") no se recupera reintentando el mismo modelo: se pasa al siguiente.
    const cuotaAgotada = res.status === 429 && /quota/i.test(String(mensaje));
    error.reintentable = !cuotaAgotada && (res.status === 503 || res.status === 429 || res.status === 500);
    return error;
  }

  /** RF25 - Contexto: especie, sistema productivo, tipo de productor y resultados. */
  private construirPrompt(ev: Evaluacion): string {
    const d = ev.diagnostico!;
    const hallazgos = d.incumplimientos
      .slice(0, 15)
      .map(
        (h) =>
          `- [${h.critica ? 'CRÍTICO' : 'incumplimiento'}] (${h.dimension}) ${h.enunciado} → ${h.puntaje}%` +
          (h.numeral ? ` [numeral ${h.numeral}]` : ''),
      )
      .join('\n');
    const dimensiones = d.dimensiones.map((x) => `- ${x.nombre}: ${x.puntaje}%`).join('\n');
    // Paso 2 - Texto de la norma que respalda cada hallazgo (recuperado del catálogo de 69 requisitos).
    const norma = requisitosPara(d.incumplimientos.slice(0, 15).map((h) => h.numeral))
      .map((r) => `- [${r.numeral}] ${r.tema}: ${r.texto}`)
      .join('\n');
    return `Eres un médico veterinario experto en bienestar animal y en la normativa del ICA (Colombia).
Genera recomendaciones técnicas, concretas y aplicables para una granja de ${ev.especie.nombre.toLowerCase()}.
Norma de referencia: Resolución 205 de 2022 del MADR y Manual de Condiciones de Bienestar Animal MN-IDP-05.
Basa cada recomendación ÚNICAMENTE en el texto de la norma que aparece abajo. No inventes exigencias
que no estén en ese texto. Cada recomendación debe indicar el numeral exacto que la respalda, tomado de la
lista "Texto de la norma aplicable"; si una acción no tiene respaldo en esa lista, no la incluyas.

Contexto de la finca:
- Sistema productivo: ${ev.finca.sistemaProductivo?.nombre ?? 'no especificado'}
- Tipo de productor: ${ev.finca.tipoProductor?.nombre ?? 'no especificado'}
- Municipio: ${ev.finca.municipio?.nombre ?? 'no especificado'}

Resultado de la evaluación: ${ev.puntajeTotal}/100 (${ev.nivel}).
Puntaje por dimensión:
${dimensiones}

Hallazgos:
${hallazgos || '- Sin incumplimientos relevantes'}

Texto de la norma aplicable (Res. 205 de 2022 y Manual MN-IDP-05):
${norma || '- No hay numerales asociados a los hallazgos'}

Responde SOLO un arreglo JSON (máximo 8 elementos) con objetos:
{"titulo": string corto, "texto": string con la acción recomendada y su justificación (máx. 80 palabras),
 "prioridad": "ALTA" | "MEDIA" | "BAJA", "dimension": nombre de la dimensión relacionada,
 "numeral": numeral de la lista anterior que respalda la recomendación, por ejemplo "8 f" o "9.2 e"}.
Prioriza los hallazgos críticos. Las recomendaciones apoyan, pero no sustituyen, el criterio del evaluador.`;
  }
}

/**
 * Paso 2 - Separa las recomendaciones que citan un numeral válido (existe en la norma y corresponde a los
 * hallazgos enviados) de las que no tienen respaldo. Es una función pura para poder probarla.
 */
export function filtrarRespaldadas(lista: RecomendacionIa[], permitidos: Set<string>): ResultadoIa {
  const respaldadas: RecomendacionIa[] = [];
  const noRespaldadas: RecomendacionIa[] = [];
  for (const r of lista) (numeralValido(r.numeral, permitidos) ? respaldadas : noRespaldadas).push(r);
  return { respaldadas, noRespaldadas };
}

/** Lee la lista de recomendaciones que devuelve Gemini y la ajusta a los campos esperados. */
export function leerRecomendaciones(texto: string): RecomendacionIa[] {
  const lista = JSON.parse(texto) as RecomendacionIa[];
  if (!Array.isArray(lista)) throw new Error('La respuesta de la IA no es una lista de recomendaciones');
  return lista
    .filter((r) => r?.titulo && r?.texto)
    .slice(0, 10)
    .map((r) => ({
      titulo: String(r.titulo).slice(0, 200),
      texto: String(r.texto),
      prioridad: Object.values(Prioridad).includes(r.prioridad) ? r.prioridad : Prioridad.MEDIA,
      dimension: r.dimension ?? null,
      numeral: r.numeral ? String(r.numeral).slice(0, 60) : null,
    }));
}
