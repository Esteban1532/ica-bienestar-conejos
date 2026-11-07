import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizarNumerales, numeralValido, requisitosPara, TOTAL_REQUISITOS } from './norma';

describe('Anclaje de la IA a la norma (paso 2)', () => {
  it('el catálogo tiene los 69 requisitos del análisis', () => {
    assert.equal(TOTAL_REQUISITOS, 69);
  });

  it('normaliza las distintas formas de escribir numerales', () => {
    assert.deepEqual(normalizarNumerales('8 c, 8 h'), ['8 c', '8 h']);
    assert.deepEqual(normalizarNumerales('9.2 e, h'), ['9.2 e', '9.2 h']);
    assert.deepEqual(normalizarNumerales('13 a, b, c'), ['13 a', '13 b', '13 c']);
    assert.deepEqual(normalizarNumerales('Res. 205 art. 3; 7 j'), ['art. 3', '7 j']);
    assert.deepEqual(normalizarNumerales('Art. 8 y 9'), ['art. 8', 'art. 9']);
    assert.deepEqual(normalizarNumerales('numeral 9.1 d'), ['9.1 d']);
    assert.deepEqual(normalizarNumerales('—'), []);
    assert.deepEqual(normalizarNumerales(null), []);
    assert.deepEqual(normalizarNumerales('Libertades 2 y 5'), [], 'las libertades no son numerales');
  });

  it('encuentra el texto de la norma de un indicador', () => {
    const r = requisitosPara(['8 f']);
    assert.equal(r.length, 1);
    assert.match(r[0].texto, /60 cm/);
    assert.equal(requisitosPara(['9.2 f, g']).length, 1, 'un requisito que agrupa dos literales no se repite');
    assert.equal(requisitosPara(['8 s, 16']).length, 2, 'un numeral sin literal abarca todo el numeral');
  });

  it('acepta solo numerales que existen en la norma', () => {
    assert.equal(numeralValido('8 f'), true);
    assert.equal(numeralValido('9.2 e, h'), true);
    assert.equal(numeralValido('8 z'), false, 'literal inexistente');
    assert.equal(numeralValido('25 a'), false, 'numeral inexistente');
    assert.equal(numeralValido(''), false, 'sin numeral');
  });

  it('con lista de permitidos, rechaza numerales reales que no corresponden a los hallazgos', () => {
    const permitidos = new Set(['8 c', '8 h', '9.1 d']);
    assert.equal(numeralValido('8 c', permitidos), true);
    assert.equal(numeralValido('8 f', permitidos), false);
  });
});
