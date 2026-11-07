import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { desviacion, fuerzaCorrelacion, histograma, media, mediana, metricasFotos, metricasIa, pearson, porcentaje, resumen } from './estadistica';

describe('Estadística descriptiva (HU-25)', () => {
  const datos = [60, 70, 80, 90, 100];

  it('media y mediana', () => {
    assert.equal(media(datos), 80);
    assert.equal(mediana(datos), 80);
    assert.equal(mediana([10, 20, 30, 40]), 25);
    assert.equal(media([]), null);
  });

  it('desviación estándar muestral', () => {
    assert.equal(Math.round(desviacion(datos)! * 1000) / 1000, 15.811);
    assert.equal(desviacion([42]), 0);
  });

  it('resumen incluye n, mínimo, máximo y coeficiente de variación', () => {
    const r = resumen(datos);
    assert.deepEqual(
      { n: r.n, media: r.media, minimo: r.minimo, maximo: r.maximo, cv: r.cv },
      { n: 5, media: 80, minimo: 60, maximo: 100, cv: 19.8 },
    );
    assert.equal(resumen([]).media, null);
  });

  it('correlación de Pearson', () => {
    assert.equal(pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1);
    assert.equal(pearson([1, 2, 3, 4], [8, 6, 4, 2]), -1);
    assert.equal(pearson([1, 2], [1, 2]), null, 'menos de 3 pares');
    assert.equal(pearson([1, 1, 1], [1, 2, 3]), null, 'sin variación');
    assert.equal(fuerzaCorrelacion(0.62), 'fuerte positiva');
    assert.equal(fuerzaCorrelacion(-0.2), 'débil negativa');
    assert.equal(fuerzaCorrelacion(null), 'sin datos suficientes');
  });

  it('histograma en intervalos de 10 incluye el 100 en el último', () => {
    const h = histograma([5, 15, 15, 99.5, 100]);
    assert.equal(h.length, 10);
    assert.equal(h[0].cantidad, 1);
    assert.equal(h[1].cantidad, 2);
    assert.equal(h[9].cantidad, 2);
    assert.equal(h.reduce((a, g) => a + g.cantidad, 0), 5);
  });

  it('porcentaje evita la división por cero', () => {
    assert.equal(porcentaje(1, 3), 33.3);
    assert.equal(porcentaje(0, 0), 0);
  });
});

describe('Métricas de utilidad de la IA (paso 3)', () => {
  const r = (origen: string, estado: string, numeral: string | null = '8 f', modelo: string | null = 'gemini-3.5-flash') => ({ origen, estado, numeral, modelo });
  const m = metricasIa([
    r('IA', 'ACEPTADA'), r('IA', 'ACEPTADA'), r('IA', 'EDITADA'), r('IA', 'DESCARTADA'), r('IA', 'PENDIENTE', null),
    r('IA', 'NO_RESPALDADA', '25 z'),
    r('REGLAS', 'ACEPTADA', '8 c', null), r('REGLAS', 'DESCARTADA', '8 c', null),
    r('MANUAL', 'ACEPTADA', null, null),
  ]);

  it('cuenta las decisiones del evaluador sin incluir las no respaldadas', () => {
    assert.deepEqual(
      { g: m.ia.generadas, a: m.ia.aceptadas, e: m.ia.editadas, d: m.ia.descartadas, p: m.ia.pendientes },
      { g: 5, a: 2, e: 1, d: 1, p: 1 },
    );
  });

  it('calcula las tasas de aceptación y utilidad sobre las revisadas', () => {
    assert.equal(m.ia.tasaAceptacion, 50);
    assert.equal(m.ia.tasaUtilidad, 75);
    assert.equal(m.reglas.tasaUtilidad, 50);
    assert.equal(m.ia.conNumeral, 80);
  });

  it('resume el control de anclaje a la norma', () => {
    assert.deepEqual(m.control, { propuestasIa: 6, noRespaldadas: 1, tasaRespaldo: 83.3 });
    assert.equal(m.manuales, 1);
    assert.deepEqual(m.modelos, { 'gemini-3.5-flash': 5 });
  });
});


describe('Métricas de la IA sobre fotos (paso 4)', () => {
  const f = (estado: string | null, conSugerencia = true) => ({ estado, conSugerencia, modelo: 'gemini-3.5-flash' });
  const m = metricasFotos([f('APLICADA'), f('APLICADA'), f('APLICADA'), f('DESCARTADA'), f('PENDIENTE', false)]);

  it('cuenta las fotos analizadas y la decisión del evaluador', () => {
    assert.deepEqual(
      { a: m.analizadas, s: m.conSugerencia, ap: m.aplicadas, d: m.descartadas, p: m.pendientes, t: m.tasaAplicacion },
      { a: 5, s: 4, ap: 3, d: 1, p: 1, t: 75 },
    );
  });
});
