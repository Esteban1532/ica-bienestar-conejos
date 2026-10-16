import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prioridad } from '../../common/enums';
import { Evaluacion } from '../evaluaciones/evaluacion.entity';

export interface RecomendacionIa {
  titulo: string;
  texto: string;
  prioridad: Prioridad;
  dimension: string | null;
}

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

  async recomendar(ev: Evaluacion): Promise<RecomendacionIa[] | null> {
    if (!this.disponible || !ev.diagnostico) return null;
    const modelo = this.config.get<string>('GEMINI_MODEL') ?? 'gemini-2.5-flash';
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.config.get<string>('GEMINI_API_KEY')!,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: this.construirPrompt(ev) }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const texto: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
      const lista = JSON.parse(texto) as RecomendacionIa[];
      return lista
        .filter((r) => r?.titulo && r?.texto)
        .slice(0, 10)
        .map((r) => ({
          titulo: String(r.titulo).slice(0, 200),
          texto: String(r.texto),
          prioridad: Object.values(Prioridad).includes(r.prioridad) ? r.prioridad : Prioridad.MEDIA,
          dimension: r.dimension ?? null,
        }));
    } catch (err) {
      this.logger.warn(`Servicio de IA no disponible: ${(err as Error).message}`);
      return null;
    }
  }

  /** RF25 - Contexto: especie, sistema productivo, tipo de productor y resultados. */
  private construirPrompt(ev: Evaluacion): string {
    const d = ev.diagnostico!;
    const hallazgos = d.incumplimientos
      .slice(0, 15)
      .map((h) => `- [${h.critica ? 'CRÍTICO' : 'incumplimiento'}] (${h.dimension}) ${h.enunciado} → ${h.puntaje}%`)
      .join('\n');
    const dimensiones = d.dimensiones.map((x) => `- ${x.nombre}: ${x.puntaje}%`).join('\n');
    return `Eres un médico veterinario experto en bienestar animal y en la normativa del ICA (Colombia).
Genera recomendaciones técnicas, concretas y aplicables para una granja de ${ev.especie.nombre.toLowerCase()}.

Contexto de la finca:
- Sistema productivo: ${ev.finca.sistemaProductivo?.nombre ?? 'no especificado'}
- Tipo de productor: ${ev.finca.tipoProductor?.nombre ?? 'no especificado'}
- Municipio: ${ev.finca.municipio?.nombre ?? 'no especificado'}

Resultado de la evaluación: ${ev.puntajeTotal}/100 (${ev.nivel}).
Puntaje por dimensión:
${dimensiones}

Hallazgos:
${hallazgos || '- Sin incumplimientos relevantes'}

Responde SOLO un arreglo JSON (máximo 8 elementos) con objetos:
{"titulo": string corto, "texto": string con la acción recomendada y su justificación (máx. 80 palabras),
 "prioridad": "ALTA" | "MEDIA" | "BAJA", "dimension": nombre de la dimensión relacionada}.
Prioriza los hallazgos críticos. Las recomendaciones apoyan, pero no sustituyen, el criterio del evaluador.`;
  }
}
