/**
 * HU-25 - Funciones de estadística descriptiva usadas en el módulo de resultados estadísticos.
 * Son puras (sin base de datos) para poder probarlas de forma aislada.
 */

export interface Resumen {
  n: number;
  media: number | null;
  mediana: number | null;
  desviacion: number | null;
  minimo: number | null;
  maximo: number | null;
  /** Coeficiente de variación en % (desviación / media). */
  cv: number | null;
}

export const redondear = (n: number, decimales = 1) => {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
};

export function media(v: number[]): number | null {
  return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null;
}

export function mediana(v: number[]): number | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Desviación estándar muestral (n - 1). Con un solo dato es 0. */
export function desviacion(v: number[]): number | null {
  if (!v.length) return null;
  if (v.length === 1) return 0;
  const m = media(v)!;
  return Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1));
}

export function resumen(v: number[]): Resumen {
  const m = media(v);
  const d = desviacion(v);
  return {
    n: v.length,
    media: m === null ? null : redondear(m),
    mediana: mediana(v) === null ? null : redondear(mediana(v)!),
    desviacion: d === null ? null : redondear(d),
    minimo: v.length ? redondear(Math.min(...v)) : null,
    maximo: v.length ? redondear(Math.max(...v)) : null,
    cv: m && d !== null ? redondear((d / m) * 100) : null,
  };
}

/** Coeficiente de correlación de Pearson; null si no hay variación o hay menos de 3 pares. */
export function pearson(x: number[], y: number[]): number | null {
  if (x.length !== y.length || x.length < 3) return null;
  const mx = media(x)!;
  const my = media(y)!;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < x.length; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  if (!dx || !dy) return null;
  return redondear(num / Math.sqrt(dx * dy), 3);
}

/** Interpretación textual de la fuerza de una correlación. */
export function fuerzaCorrelacion(r: number | null): string {
  if (r === null) return 'sin datos suficientes';
  const a = Math.abs(r);
  const sentido = r >= 0 ? 'positiva' : 'negativa';
  if (a < 0.1) return 'nula';
  if (a < 0.3) return `débil ${sentido}`;
  if (a < 0.5) return `moderada ${sentido}`;
  return `fuerte ${sentido}`;
}

/** Histograma de puntajes 0-100 en intervalos de `ancho` (el último incluye el 100). */
export function histograma(v: number[], ancho = 10) {
  const grupos: { rango: string; cantidad: number }[] = [];
  for (let desde = 0; desde < 100; desde += ancho) {
    const hasta = desde + ancho;
    const cantidad = v.filter((x) => x >= desde && (hasta >= 100 ? x <= 100 : x < hasta)).length;
    grupos.push({ rango: `${desde}–${hasta >= 100 ? 100 : hasta - 0.1}`, cantidad });
  }
  return grupos;
}

/** Proporción (0-100) de elementos que cumplen una condición. */
export function porcentaje(parte: number, total: number) {
  return total ? redondear((parte / total) * 100) : 0;
}

// ---------------------------------------------------------------- Paso 3: métricas de la IA

export interface RecomendacionResumen {
  origen: string;
  estado: string;
  numeral: string | null;
  modelo: string | null;
}

/** Decisiones del evaluador sobre un grupo de recomendaciones automáticas. */
export function decisiones(lista: RecomendacionResumen[]) {
  const visibles = lista.filter((r) => r.estado !== 'NO_RESPALDADA');
  const cuenta = (e: string) => visibles.filter((r) => r.estado === e).length;
  const aceptadas = cuenta('ACEPTADA');
  const editadas = cuenta('EDITADA');
  const descartadas = cuenta('DESCARTADA');
  const revisadas = aceptadas + editadas + descartadas;
  return {
    generadas: visibles.length,
    pendientes: cuenta('PENDIENTE'),
    aceptadas,
    editadas,
    descartadas,
    revisadas,
    /** % de las revisadas que se aceptaron sin cambios. */
    tasaAceptacion: porcentaje(aceptadas, revisadas),
    /** % de las revisadas que fueron útiles (aceptadas o editadas). */
    tasaUtilidad: porcentaje(aceptadas + editadas, revisadas),
    /** % que cita un numeral de la norma. */
    conNumeral: porcentaje(visibles.filter((r) => r.numeral).length, visibles.length),
  };
}

/**
 * Paso 3 - Compara las recomendaciones de IA con las de reglas y resume el control de anclaje a la norma
 * (cuántas descartó el sistema por citar numerales que no corresponden a los hallazgos).
 */
export function metricasIa(lista: RecomendacionResumen[]) {
  const ia = lista.filter((r) => r.origen === 'IA');
  const noRespaldadas = ia.filter((r) => r.estado === 'NO_RESPALDADA').length;
  const modelos: Record<string, number> = {};
  ia.filter((r) => r.estado !== 'NO_RESPALDADA').forEach((r) => (modelos[r.modelo ?? 'sin dato'] = (modelos[r.modelo ?? 'sin dato'] ?? 0) + 1));
  return {
    ia: decisiones(ia),
    reglas: decisiones(lista.filter((r) => r.origen === 'REGLAS')),
    manuales: lista.filter((r) => r.origen === 'MANUAL').length,
    control: {
      propuestasIa: ia.length,
      noRespaldadas,
      /** % de lo que propuso la IA que pasó el control de numerales. */
      tasaRespaldo: porcentaje(ia.length - noRespaldadas, ia.length),
    },
    modelos,
  };
}

/** Análisis de una foto de evidencia, resumido para las métricas. */
export interface AnalisisFotoResumen {
  estado: string | null;
  conSugerencia: boolean;
  modelo: string | null;
}

/**
 * Paso 4 - Uso de la IA sobre fotos: cuántas se analizaron, en cuántas propuso una respuesta y qué decidió el
 * evaluador. La tasa de aplicación se calcula solo sobre las decididas (aplicadas + descartadas).
 */
export function metricasFotos(lista: AnalisisFotoResumen[]) {
  const aplicadas = lista.filter((f) => f.estado === 'APLICADA').length;
  const descartadas = lista.filter((f) => f.estado === 'DESCARTADA').length;
  const modelos: Record<string, number> = {};
  lista.forEach((f) => (modelos[f.modelo ?? 'sin dato'] = (modelos[f.modelo ?? 'sin dato'] ?? 0) + 1));
  return {
    analizadas: lista.length,
    conSugerencia: lista.filter((f) => f.conSugerencia).length,
    aplicadas,
    descartadas,
    pendientes: lista.length - aplicadas - descartadas,
    tasaAplicacion: porcentaje(aplicadas, aplicadas + descartadas),
    modelos,
  };
}
