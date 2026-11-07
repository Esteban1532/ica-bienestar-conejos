import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Prioridad } from '../../common/enums';
import { filtrarRespaldadas, RecomendacionIa } from './ia.service';
import { clavesNorma } from './norma';

const rec = (numeral: string | null): RecomendacionIa => ({ titulo: 't', texto: 'x', prioridad: Prioridad.MEDIA, dimension: null, numeral });

describe('Control de las recomendaciones de la IA (paso 2)', () => {
  // Hallazgos de una evaluación: nidal sucio (8 c, 8 h) y bebederos al sol (9.1 d).
  const permitidos = clavesNorma(['8 c, 8 h', '9.1 d']);

  it('acepta las recomendaciones que citan numerales de los hallazgos', () => {
    const r = filtrarRespaldadas([rec('8 c'), rec('8 h'), rec('9.1 d'), rec('numeral 8 c, 8 h')], permitidos);
    assert.equal(r.respaldadas.length, 4);
    assert.equal(r.noRespaldadas.length, 0);
  });

  it('descarta las que no citan numeral, citan uno inexistente o uno que no corresponde a los hallazgos', () => {
    const r = filtrarRespaldadas([rec(null), rec('8 z'), rec('8 f'), rec('9.1 d')], permitidos);
    assert.deepEqual(r.respaldadas.map((x) => x.numeral), ['9.1 d']);
    assert.equal(r.noRespaldadas.length, 3);
  });
});
