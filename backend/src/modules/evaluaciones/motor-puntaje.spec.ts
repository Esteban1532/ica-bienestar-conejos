import 'reflect-metadata';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TipoRespuesta } from '../../common/enums';
import { Checklist } from '../checklists/checklist.entity';
import { Pregunta } from '../checklists/pregunta.entity';
import { MotorPuntajeService } from './motor-puntaje.service';

const motor = new MotorPuntajeService();

function pregunta(id: number, tipo: TipoRespuesta, extra: Partial<Pregunta> = {}): Pregunta {
  return { id, codigo: `P${id}`, enunciado: `Pregunta ${id}`, tipo, peso: 1, critica: false, obligatoria: true, ...extra } as Pregunta;
}

describe('MotorPuntajeService.puntuar', () => {
  it('SI_NO: Sí = 1, No = 0, No aplica = excluida', () => {
    const p = pregunta(1, TipoRespuesta.SI_NO);
    assert.equal(motor.puntuar(p, 'SI'), 1);
    assert.equal(motor.puntuar(p, 'NO'), 0);
    assert.equal(motor.puntuar(p, 'NA'), null);
    assert.equal(motor.puntuar(p, null), null);
  });

  it('UNICA y MULTIPLE usan el puntaje de las opciones (máximo 1)', () => {
    const opciones = [
      { valor: 'A', etiqueta: 'A', puntaje: 0.6 },
      { valor: 'B', etiqueta: 'B', puntaje: 0.6 },
    ];
    assert.equal(motor.puntuar(pregunta(2, TipoRespuesta.UNICA, { opciones }), 'A'), 0.6);
    assert.equal(motor.puntuar(pregunta(3, TipoRespuesta.MULTIPLE, { opciones }), ['A', 'B']), 1);
  });

  it('ESCALA se normaliza entre min y max', () => {
    assert.equal(motor.puntuar(pregunta(4, TipoRespuesta.ESCALA, { config: { min: 1, max: 5 } }), 3), 0.5);
  });

  it('NUMERICA: 1 dentro del rango óptimo y penaliza fuera', () => {
    const p = pregunta(5, TipoRespuesta.NUMERICA, { config: { optimoMin: 15, optimoMax: 25 } });
    assert.equal(motor.puntuar(p, 20), 1);
    assert.equal(motor.puntuar(p, 30), 0.8);
    assert.equal(motor.puntuar(p, 60), 0);
  });

  it('TEXTO no puntúa; EVIDENCIA requiere al menos un archivo', () => {
    assert.equal(motor.puntuar(pregunta(6, TipoRespuesta.TEXTO), 'obs'), null);
    assert.equal(motor.puntuar(pregunta(7, TipoRespuesta.EVIDENCIA), 2), 1);
    assert.equal(motor.puntuar(pregunta(7, TipoRespuesta.EVIDENCIA), 0), 0);
  });
});

describe('MotorPuntajeService.calcular', () => {
  const critica = pregunta(10, TipoRespuesta.SI_NO, { critica: true, peso: 2 });
  const normal = pregunta(11, TipoRespuesta.SI_NO);
  const checklist = {
    dimensiones: [
      { id: 1, nombre: 'Sanidad', peso: 1, criterios: [{ id: 1, nombre: 'Plan', peso: 1, preguntas: [critica, normal] }] },
      { id: 2, nombre: 'Alimentación', peso: 1, criterios: [{ id: 2, nombre: 'Agua', peso: 1, preguntas: [pregunta(12, TipoRespuesta.SI_NO)] }] },
    ],
  } as unknown as Checklist;

  it('promedia ponderadamente y clasifica', () => {
    const r = motor.calcular(checklist, new Map([[10, 1], [11, 1], [12, 1]]));
    assert.equal(r.puntajeTotal, 100);
    assert.equal(r.nivel, 'Excelente');
    assert.equal(r.diagnostico.alertasCriticas.length, 0);
  });

  it('una alerta crítica limita el nivel a Aceptable', () => {
    const r = motor.calcular(checklist, new Map([[10, 0], [11, 1], [12, 1]]));
    // Sanidad = (0*2 + 1*1)/3 = 33.3 ; Alimentación = 100 → total 66.7
    assert.equal(r.puntajeTotal, 66.7);
    assert.equal(r.nivel, 'Aceptable');
    assert.deepEqual(r.diagnostico.alertasCriticas.map((a) => a.codigo), ['P10']);
    assert.equal(r.diagnostico.incumplimientos[0].critica, true);
  });

  it('las preguntas "No aplica" se excluyen del cálculo', () => {
    const r = motor.calcular(checklist, new Map<number, number | null>([[10, null], [11, 1], [12, 1]]));
    assert.equal(r.puntajeTotal, 100);
  });

  it('clasificar respeta los umbrales', () => {
    assert.equal(motor.clasificar(92, false), 'Excelente');
    assert.equal(motor.clasificar(80, false), 'Bueno');
    assert.equal(motor.clasificar(80, true), 'Aceptable');
    assert.equal(motor.clasificar(45, false), 'Deficiente');
    assert.equal(motor.clasificar(10, false), 'Crítico');
  });
});

describe('MotorPuntajeService - referencias técnicas (HU-03)', () => {
  const referencia = pregunta(20, TipoRespuesta.NUMERICA, {
    referenciaTecnica: true,
    critica: true,
    peso: 0,
    config: { optimoMin: 0, optimoMax: 16 },
    numeralNorma: '8 r',
  });
  const altura = pregunta(21, TipoRespuesta.NUMERICA, { config: { optimoMin: 60, estricto: true }, numeralNorma: '8 f' });
  const checklist = {
    dimensiones: [{ id: 1, nombre: 'Instalaciones', peso: 1, criterios: [{ id: 1, nombre: 'Alojamiento', peso: 1, preguntas: [referencia, altura] }] }],
  } as unknown as Checklist;

  it('un valor de referencia fuera de rango no baja el puntaje ni genera alerta', () => {
    const r = motor.calcular(checklist, new Map([[20, 0], [21, 1]]));
    assert.equal(r.puntajeTotal, 100);
    assert.equal(r.diagnostico.alertasCriticas.length, 0);
    assert.equal(r.diagnostico.incumplimientos.length, 0);
    assert.deepEqual(r.diagnostico.referenciasTecnicas?.map((h) => h.codigo), ['P20']);
  });

  it('HU-02: una jaula a menos de 60 cm es incumplimiento e informa el numeral', () => {
    assert.equal(motor.puntuar(altura, 70), 1);
    assert.equal(motor.puntuar(altura, 60), 1);
    // Mínimo normativo: estricto, cualquier valor menor puntúa 0 (sin penalización proporcional).
    assert.equal(motor.puntuar(altura, 58), 0);
    const r = motor.calcular(checklist, new Map([[20, 1], [21, 0]]));
    assert.equal(r.diagnostico.incumplimientos[0].numeral, '8 f');
  });
});
