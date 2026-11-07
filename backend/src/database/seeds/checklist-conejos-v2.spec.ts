import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TipoRespuesta } from '../../common/enums';
import { CHECKLIST_CONEJOS } from './checklist-conejos';
import { construirChecklistV2, REFERENCIA_TECNICA, RESUMEN_V2 } from './checklist-conejos-v2';

const preguntas = (dims: ReturnType<typeof construirChecklistV2>) => dims.flatMap((d) => d.criterios.flatMap((c) => c.preguntas));

describe('Checklist de conejos v2 alineado con la Res. 205 de 2022 (HU-01, HU-02, HU-03)', () => {
  const v1 = preguntas(CHECKLIST_CONEJOS);
  const v2 = preguntas(construirChecklistV2());
  const porCodigo = new Map(v2.map((p) => [p.codigo, p]));

  it('conserva los 38 indicadores de la v1 y agrega 22 nuevos (60 en total)', () => {
    assert.equal(v1.length, 38);
    assert.equal(RESUMEN_V2.nuevos, 22);
    assert.equal(v2.length, 60);
  });

  it('los códigos son únicos', () => {
    assert.equal(new Set(v2.map((p) => p.codigo)).size, v2.length);
  });

  it('no modifica la versión 1 (las evaluaciones anteriores conservan su checklist)', () => {
    const a5v1 = v1.find((p) => p.codigo === 'A5')!;
    assert.match(a5v1.enunciado, /heno/);
    assert.equal(v1.some((p) => p.referenciaTecnica), false);
  });

  it('HU-02: la altura de las jaulas exige mínimo 60 cm (numeral 8 f)', () => {
    const altura = porCodigo.get('I11')!;
    assert.equal(altura.tipo, TipoRespuesta.NUMERICA);
    assert.equal(altura.config?.optimoMin, 60);
    assert.equal(altura.config?.estricto, true);
    assert.equal(altura.numeralNorma, '8 f');
  });

  it('HU-03: los valores sin respaldo normativo son referencia técnica con peso 0 y no críticos', () => {
    for (const codigo of REFERENCIA_TECNICA) {
      const p = porCodigo.get(codigo)!;
      assert.equal(p.referenciaTecnica, true, codigo);
      assert.equal(p.peso, 0, codigo);
      assert.notEqual(p.critica, true, codigo);
    }
  });

  it('I10 se reformula como iluminación suficiente (sin las 16 horas)', () => {
    const i10 = porCodigo.get('I10')!;
    assert.doesNotMatch(i10.enunciado, /16/);
    assert.match(i10.enunciado, /iluminación/i);
  });

  it('las prohibiciones con efecto en inocuidad son críticas (medicamentos con registro ICA)', () => {
    assert.equal(porCodigo.get('S13')!.critica, true);
    assert.equal(porCodigo.get('I12')!.critica, true);
  });

  it('todo indicador que puntúa indica su numeral de la norma', () => {
    const sinNumeral = v2.filter((p) => (p.peso ?? 1) > 0 && p.tipo !== TipoRespuesta.TEXTO && !p.numeralNorma);
    assert.deepEqual(sinNumeral.map((p) => p.codigo), []);
  });

  it('las preguntas de opción tienen puntajes entre 0 y 1', () => {
    for (const p of v2) for (const o of p.opciones ?? []) assert.ok(o.puntaje >= 0 && o.puntaje <= 1, `${p.codigo} ${o.valor}`);
  });
});
