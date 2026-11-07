import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TipoRespuesta } from '../../common/enums';
import { Pregunta } from '../checklists/pregunta.entity';
import {
  normalizarAnalisisGeneral,
  normalizarAnalisisPregunta,
  opcionesDe,
  promptFotoPregunta,
  validarSugerencia,
} from './vision';

const pregunta = (datos: Partial<Pregunta>) =>
  ({ codigo: 'X1', enunciado: 'Indicador', tipo: TipoRespuesta.SI_NO, opciones: null, config: null, numeralNorma: null, ...datos }) as Pregunta;

const estado = pregunta({
  codigo: 'A2',
  tipo: TipoRespuesta.UNICA,
  numeralNorma: '8 i, 9.1 c',
  opciones: [
    { valor: 'BUENO', etiqueta: 'Todos limpios', puntaje: 1 },
    { valor: 'REGULAR', etiqueta: 'Algunos sucios', puntaje: 0.5 },
    { valor: 'MALO', etiqueta: 'La mayoría sucios', puntaje: 0 },
  ],
});

describe('IA sobre fotos de evidencia (paso 4)', () => {
  it('una foto no puede sustentar "No aplica"', () => {
    assert.deepEqual(opcionesDe(pregunta({})).map((o) => o.valor), ['SI', 'NO']);
    const conNa = pregunta({ opciones: [{ valor: 'SI', etiqueta: 'Sí', puntaje: 1 }, { valor: 'NA', etiqueta: 'No aplica', puntaje: 0 }] });
    assert.equal(validarSugerencia(conNa, 'NA'), null);
  });

  it('acepta solo valores que existen en las opciones o en el rango de la pregunta', () => {
    assert.deepEqual(validarSugerencia(estado, 'REGULAR'), { valor: 'REGULAR', etiqueta: 'Algunos sucios' });
    assert.equal(validarSugerencia(estado, 'PESIMO'), null);
    const escala = pregunta({ tipo: TipoRespuesta.ESCALA, config: { min: 1, max: 5 } });
    assert.deepEqual(validarSugerencia(escala, 4), { valor: 4, etiqueta: '4 de 5' });
    assert.equal(validarSugerencia(escala, 7), null);
    assert.equal(validarSugerencia(escala, 2.5), null);
    assert.equal(validarSugerencia(pregunta({ tipo: TipoRespuesta.TEXTO }), 'algo'), null);
  });

  it('anula la sugerencia si la foto no muestra lo que evalúa el indicador', () => {
    const a = normalizarAnalisisPregunta({ descripcion: 'Un paisaje', pertinente: false, sugerencia: 'BUENO', confianza: 'ALTA' }, estado);
    assert.equal(a.pertinente, false);
    assert.equal(a.sugerencia, null);
  });

  it('una imagen de catálogo o un objeto aislado no recibe respuesta sugerida', () => {
    const catalogo = { descripcion: 'Bebedero de botella sobre fondo blanco', fotoDeCampo: false, pertinente: true, sugerencia: 'BUENO', confianza: 'ALTA' };
    const a = normalizarAnalisisPregunta(catalogo, estado);
    assert.equal(a.fotoDeCampo, false);
    assert.equal(a.pertinente, false);
    assert.equal(a.sugerencia, null);
    const g = normalizarAnalisisGeneral({ fotoDeCampo: false, hallazgos: [{ codigo: 'A2', observacion: 'Bebedero' }] }, [{ codigo: 'A2', enunciado: 'Bebederos' }]);
    assert.deepEqual(g.hallazgos, []);
  });

  it('solo conserva un numeral que corresponde a la pregunta', () => {
    const base = { descripcion: 'Bebederos con algas', pertinente: true, sugerencia: 'REGULAR', confianza: 'MEDIA' };
    assert.equal(normalizarAnalisisPregunta({ ...base, numeral: '9.1 c' }, estado).numeral, '9.1 c');
    assert.equal(normalizarAnalisisPregunta({ ...base, numeral: '13 e' }, estado).numeral, null);
  });

  it('una medida tomada de una foto nunca queda con confianza alta', () => {
    const altura = pregunta({ codigo: 'I11', tipo: TipoRespuesta.NUMERICA, config: { optimoMin: 60, unidad: 'cm', estricto: true } });
    const a = normalizarAnalisisPregunta({ pertinente: true, sugerencia: 45, confianza: 'ALTA' }, altura);
    assert.deepEqual(a.sugerencia, { valor: 45, etiqueta: '45 cm' });
    assert.equal(a.confianza, 'MEDIA');
  });

  it('en fotos generales descarta códigos que no existen en el checklist', () => {
    const indicadores = [
      { codigo: 'A2', enunciado: 'Comederos y bebederos' },
      { codigo: 'I3', enunciado: 'Jaulas' },
    ];
    const a = normalizarAnalisisGeneral(
      {
        descripcion: 'Galpón con jaulas',
        hallazgos: [
          { codigo: 'i3', observacion: 'Jaulas con óxido' },
          { codigo: 'Z9', observacion: 'Inventado' },
          { codigo: 'I3', observacion: 'Duplicado' },
          { codigo: 'A2', observacion: '' },
        ],
        confianza: 'otra',
      },
      indicadores,
    );
    assert.deepEqual(a.hallazgos, [{ codigo: 'I3', observacion: 'Jaulas con óxido' }]);
    assert.equal(a.confianza, 'BAJA');
  });

  it('el prompt incluye el indicador, sus opciones y el texto de la norma', () => {
    const prompt = promptFotoPregunta(estado, 'Conejos');
    assert.match(prompt, /Indicador A2/);
    assert.match(prompt, /"REGULAR" = Algunos sucios/);
    assert.match(prompt, /\[9\.1 c\]/);
  });
});
