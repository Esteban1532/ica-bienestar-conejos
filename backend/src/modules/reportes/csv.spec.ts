import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aCsv } from './csv';

describe('Exportación CSV', () => {
  it('es compatible con Excel: BOM, punto y coma y comillas escapadas', () => {
    const csv = aCsv(['Finca', 'Nota'], [['El "Edén"', 87.7]]);
    assert.equal(csv, '﻿"Finca";"Nota"\r\n"El ""Edén""";"87.7"');
  });

  it('neutraliza celdas que Excel ejecutaría como fórmula', () => {
    const csv = aCsv(['Texto'], [['=HYPERLINK("http://x")'], ['+1'], ['@SUM(A1)'], ['normal']]);
    assert.match(csv, /"'=HYPERLINK/);
    assert.match(csv, /"'\+1"/);
    assert.match(csv, /"'@SUM/);
    assert.match(csv, /"normal"/);
  });
});
