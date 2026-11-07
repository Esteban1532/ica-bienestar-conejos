import { NORMA_CONEJOS, RequisitoNorma } from './norma-conejos';

/**
 * Paso 2 de la IA - Anclaje a la norma.
 * Convierte la forma en que se escriben los numerales ("8 c, 8 h", "9.2 e, h", "13 a, b, c",
 * "Res. 205 art. 3", "Art. 8 y 9") en claves individuales ("8 c", "8 h", "9.2 e", "art. 3"...)
 * para buscar el texto de la norma que respalda un indicador y verificar los numerales que cita la IA.
 */
export function normalizarNumerales(texto: string | null | undefined): string[] {
  if (!texto || /libertad|criterio técnico/i.test(texto)) return [];
  const claves: string[] = [];
  for (const parte of String(texto).toLowerCase().split(/[;,]|\sy\s/)) {
    const p = parte.replace(/numerales|numeral|num\./g, ' ').replace(/\s+/g, ' ').trim();
    if (!p) continue;
    const art = p.match(/art(?:ículo|\.)?\s*(\d+)/);
    if (art) {
      claves.push(`art. ${art[1]}`);
      continue;
    }
    // "9.2 e" o "8 c" (numeral con literal)
    const completo = p.match(/^(\d+(?:\.\d+)?)\s*([a-z])$/);
    if (completo) {
      claves.push(`${completo[1]} ${completo[2]}`);
      continue;
    }
    // solo el literal ("h" en "9.2 e, h"): hereda el numeral anterior
    const literal = p.match(/^([a-z])$/);
    const anterior = claves.at(-1);
    if (literal && anterior && !anterior.startsWith('art.')) {
      claves.push(`${anterior.split(' ')[0]} ${literal[1]}`);
      continue;
    }
    // "art 9" que quedó como número suelto después de "Art. 8 y 9"
    const numero = p.match(/^(\d+)$/);
    if (numero && anterior?.startsWith('art.')) claves.push(`art. ${numero[1]}`);
    else if (numero) claves.push(numero[1]);
  }
  return [...new Set(claves)];
}

/** Índice clave de numeral → requisito de la norma. */
const INDICE = new Map<string, RequisitoNorma>();
for (const r of NORMA_CONEJOS) for (const clave of normalizarNumerales(r.numeral)) INDICE.set(clave, r);

/** Requisitos de una clave; un numeral sin literal ("16") abarca todos sus literales ("16 a", "16 b"...). */
function buscar(clave: string): RequisitoNorma[] {
  const exacto = INDICE.get(clave);
  if (exacto) return [exacto];
  if (/^\d+(\.\d+)?$/.test(clave)) return [...INDICE.entries()].filter(([k]) => k.startsWith(`${clave} `)).map(([, r]) => r);
  return [];
}

/** Requisitos de la norma (sin repetir) que corresponden a los numerales indicados. */
export function requisitosPara(numerales: (string | null | undefined)[]): RequisitoNorma[] {
  const vistos = new Set<RequisitoNorma>();
  for (const n of numerales) for (const clave of normalizarNumerales(n)) buscar(clave).forEach((r) => vistos.add(r));
  return [...vistos];
}

/** Claves de la norma que abarca un numeral (expande "16" a "16 a", "16 b"...). */
export function clavesNorma(numerales: (string | null | undefined)[]): Set<string> {
  const claves = new Set<string>();
  for (const r of requisitosPara(numerales)) normalizarNumerales(r.numeral).forEach((c) => claves.add(c));
  return claves;
}

/**
 * Un numeral citado es válido si todas sus claves existen en la norma y, cuando se da la lista de
 * numerales permitidos (los de los hallazgos enviados a la IA), todas pertenecen a esa lista.
 */
export function numeralValido(cita: string | null | undefined, permitidos?: Set<string>): boolean {
  const claves = normalizarNumerales(cita);
  if (!claves.length) return false;
  return claves.every((c) => buscar(c).length > 0 && (!permitidos || permitidos.has(c) || [...clavesNorma([c])].every((k) => permitidos.has(k))));
}

export const TOTAL_REQUISITOS = NORMA_CONEJOS.length;
