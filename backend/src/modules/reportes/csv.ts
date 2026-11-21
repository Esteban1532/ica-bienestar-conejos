/**
 * CSV compatible con Excel (UTF-8 con BOM y separador ';'). Las celdas que empiezan por = + - @ se anteponen con
 * un apóstrofo para que Excel no las ejecute como fórmulas (inyección CSV, RNFG06).
 */
export function aCsv(encabezado: unknown[], filas: unknown[][]): string {
  const celda = (v: unknown) => {
    const texto = String(v ?? '');
    const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  return '﻿' + [encabezado, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
}
