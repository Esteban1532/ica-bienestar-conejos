import { TipoRespuesta } from '../../common/enums';
import { OpcionRespuesta } from '../../modules/checklists/pregunta.entity';
import { CHECKLIST_CONEJOS, DimensionSeed, PreguntaSeed } from './checklist-conejos';

/**
 * HU-01 / HU-02 / HU-03 - Lista de chequeo de conejos, versión 2, alineada con la
 * Resolución 205 de 2022 (MADR) y el Manual de Condiciones de Bienestar Animal MN-IDP-05.
 *
 * Se construye a partir de la versión 1 aplicando el resultado del análisis de la norma
 * (docs/entrega-momento-2/Analisis de la norma con IA - Conejos.xlsx):
 *  - 17 requisitos "Ajustar"  → se reformulan indicadores existentes.
 *  - 22 requisitos "Agregar"  → indicadores nuevos (A8-A11, I11-I17, S10-S15, C6-C7, M8-M10).
 *  - Valores sin respaldo normativo (I1, I2, I6, S4, S5, M3) → "referencia técnica", peso 0.
 *  - I10 (fotoperiodo de 16 h) se reformula como "iluminación suficiente" (numeral 8 n).
 */

export const FUENTE_V2 =
  'Resolución 205 de 2022 (MADR) y Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes MN-IDP-05 v1. ' +
  'Análisis de la norma con apoyo de IA: 69 requisitos (25 mantener, 17 ajustar, 22 agregar, 5 considerar en el diseño).';

export const NOMBRE_V2 = 'Lista de chequeo de bienestar animal en conejos — Res. 205 de 2022';

/** Numeral de la norma que respalda cada indicador de la versión 1 (hoja "Checklist v1 vs norma"). */
export const NUMERALES_V1: Record<string, string> = {
  A1: '9.1 b', A2: '8 i, 9.1 c', A3: '9.1 c', A4: '9.2 b, c', A5: '9.2 j, k', A6: '7 f, 9.2 b', A7: '9.2 e, h',
  I1: '8 a, 8 r', I2: '8 r', I3: '7 c, 8 k, 8 l', I4: '8 c, 8 h', I5: '8 d', I6: '12 a', I7: '8 p', I8: '8 m, 16 a',
  I9: '7 e, 8 p', I10: '8 n',
  S1: '10 a, 11 e', S2: '13 e, f', S3: '10 a', S4: '8 d', S5: '7 g', S6: '11 b', S7: '10 b, 11 f', S8: '8 s, 16', S9: '15 a, b',
  C1: 'Libertad 5 (OMSA)', C2: '7 d', C3: 'Libertades 2 y 5', C4: '7 i', C5: '—',
  M1: 'Res. 205 art. 3; 7 j', M2: '11 a, c', M3: 'Criterio técnico', M4: '14 a, b', M5: 'Res. 205 art. 5', M6: '15 c', M7: '—',
};

/** HU-03 - Indicadores cuyo valor numérico no está en la norma (numeral 8 r: lo fijará el ICA). */
export const REFERENCIA_TECNICA = ['I1', 'I2', 'I6', 'S4', 'S5', 'M3'];

const SI_NO_NA: OpcionRespuesta[] = [
  { valor: 'SI', etiqueta: 'Sí', puntaje: 1 },
  { valor: 'NO', etiqueta: 'No', puntaje: 0 },
  { valor: 'NA', etiqueta: 'No aplica', puntaje: 0 },
];

/** Cambios sobre indicadores existentes (requisitos "Ajustar"). */
const AJUSTES: Record<string, Partial<PreguntaSeed>> = {
  A2: {
    enunciado: 'Estado de comederos y bebederos: lisos, limpios, en buen estado y con acceso para todos los animales',
    opciones: [
      { valor: 'BUENO', etiqueta: 'Todos lisos, limpios, funcionales y accesibles', puntaje: 1 },
      { valor: 'REGULAR', etiqueta: 'Algunos sucios, con fallas o con competencia por el acceso', puntaje: 0.5 },
      { valor: 'MALO', etiqueta: 'La mayoría sucios, dañados o insuficientes', puntaje: 0 },
    ],
    recomendacion:
      'Usar comederos y bebederos de materiales lisos y fáciles de desinfectar, repararlos y asegurar que todos los animales accedan sin competencia (numerales 8 i y 9.2 h).',
  },
  A5: {
    enunciado: '¿Se suministra forraje verde a diario, seco y ubicado lejos del agua?',
    ayuda: 'El manual pide forraje verde diario según edad y etapa; debe estar seco y alejado de los bebederos.',
    recomendacion: 'Suministrar forraje verde todos los días, oreado (seco) y lejos de los bebederos para evitar fermentación (numeral 9.2 j, k).',
  },
  I4: {
    enunciado: '¿Los nidales están limpios, con material de cama adecuado y en condiciones higiénicas para la coneja y sus gazapos?',
    recomendacion: 'Limpiar y desinfectar los nidales entre partos y usar cama limpia (viruta o paja) que no sea foco de contaminación (numerales 8 c y 8 h).',
  },
  I10: {
    enunciado: '¿La iluminación (natural o artificial) es suficiente para el ritmo circadiano y permite inspeccionar a los animales de día y de noche?',
    ayuda: 'La norma no fija horas de luz; evalúa si la iluminación es suficiente (numeral 8 n).',
    recomendacion: 'Garantizar luz natural o artificial suficiente y una lámpara que permita revisar los animales en la noche (numeral 8 n).',
  },
  S1: {
    enunciado: '¿La granja tiene un plan sanitario avalado por un médico veterinario (MV o MVZ) con matrícula profesional vigente?',
    recomendacion: 'Elaborar el plan sanitario con un MV o MVZ con matrícula vigente: prevención, diagnóstico y tratamiento de las enfermedades de la zona (numerales 10 a y 11 e).',
  },
  S2: {
    enunciado: '¿Se llevan registros de tratamientos con la prescripción del médico veterinario (antimicrobianos, antiparasitarios, hormonales)?',
    recomendacion: 'Registrar cada tratamiento con fecha, producto, dosis, animal o lote y la prescripción del profesional; reducir el uso de antimicrobianos (numeral 13 e, f, g).',
  },
  C2: {
    enunciado: '¿Los animales se alojan en grupos estables y se toman medidas para prevenir el canibalismo de los adultos hacia las crías?',
    recomendacion: 'Mantener grupos estables de la misma camada y separar a los adultos agresivos de las crías para prevenir el canibalismo (numeral 7 d).',
  },
  M1: {
    enunciado: '¿El personal a cargo tiene certificado vigente (menos de 5 años) del curso de bienestar animal exigido por el ICA?',
    ayuda: 'Res. 205 art. 3: el curso lo dicta un Z, MV o MVZ y la certificación vale 5 años. Pedir el certificado.',
    recomendacion: 'Inscribir al personal en el curso de bienestar animal dictado por un Z, MV o MVZ y mantener el certificado vigente (Res. 205 de 2022, art. 3).',
  },
  M4: {
    enunciado: '¿Las prácticas dolorosas (p. ej., identificación) se justifican, minimizan el dolor y se hacen bajo indicación de un MV, Z o MVZ con matrícula?',
    recomendacion: 'Realizar la identificación y cualquier práctica dolorosa solo con indicación profesional y con métodos que minimicen el dolor (numeral 14 a, b).',
  },
  M5: {
    enunciado: 'Condiciones de transporte de animales en pie (Res. 20223040006915 de 2022 de MinTransporte e ICA)',
    opciones: [
      { valor: 'ADECUADO', etiqueta: 'Cumple el manual: guacales ventilados, sin hacinamiento, protegidos y viajes cortos', puntaje: 1 },
      { valor: 'PARCIAL', etiqueta: 'Cumple parcialmente el manual de transporte', puntaje: 0.5 },
      { valor: 'INADECUADO', etiqueta: 'Hacinamiento, sin ventilación o sin protección', puntaje: 0 },
      { valor: 'NA', etiqueta: 'No aplica (no transporta animales)', puntaje: 0 },
    ],
    recomendacion:
      'Aplicar el manual de bienestar animal en el transporte de animales en pie (Res. 20223040006915 de 2022): guacales ventilados, sin hacinamiento y en horas frescas.',
  },
};

/** Indicadores nuevos (requisitos "Agregar"), agrupados por dimensión y criterio de destino. */
const NUEVAS: { dimension: string; criterio: string; preguntas: PreguntaSeed[] }[] = [
  {
    dimension: 'Alimentación y agua',
    criterio: 'Suministro de agua',
    preguntas: [
      {
        codigo: 'A8',
        enunciado: '¿Los bebederos están ubicados en lugares sombreados, sin exposición directa al sol?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '9.1 d',
        recomendacion: 'Reubicar o sombrear los bebederos para que el agua no se caliente con el sol (numeral 9.1 d).',
      },
    ],
  },
  {
    dimension: 'Alimentación y agua',
    criterio: 'Alimentación',
    preguntas: [
      {
        codigo: 'A9',
        enunciado: '¿El alimento balanceado tiene registro ICA vigente (verificar la etiqueta del bulto)?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '9.2 a',
        recomendacion: 'Comprar únicamente alimento balanceado con registro ICA y conservar las etiquetas (numeral 9.2 a).',
      },
      {
        codigo: 'A10',
        enunciado: '¿El alimento balanceado es de uso exclusivo para conejos (no de otras especies)?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '9.2 i',
        recomendacion: 'Usar solo concentrado formulado para conejos; el de otras especies causa trastornos digestivos (numeral 9.2 i).',
      },
      {
        codigo: 'A11',
        enunciado: '¿Los comederos manuales o semiautomáticos tienen capacidad para varios días?',
        tipo: TipoRespuesta.UNICA,
        opciones: SI_NO_NA,
        ayuda: 'Marcar "No aplica" si el sistema de alimentación es automático.',
        numeralNorma: '9.2 d',
        peso: 0.5,
        recomendacion: 'Instalar comederos tipo tolva con capacidad para varios días (numeral 9.2 d).',
      },
    ],
  },
  {
    dimension: 'Instalaciones y ambiente',
    criterio: 'Alojamiento',
    preguntas: [
      {
        codigo: 'I11',
        enunciado: 'Altura de las jaulas sobre el suelo',
        tipo: TipoRespuesta.NUMERICA,
        config: { optimoMin: 60, unidad: 'cm', estricto: true },
        ayuda: 'Único valor numérico obligatorio del manual para conejos: mínimo 60 cm (30 cm para cuyes).',
        numeralNorma: '8 f',
        peso: 1.5,
        recomendacion: 'Elevar las jaulas a una altura mínima de 60 cm sobre el suelo (numeral 8 f del Manual MN-IDP-05).',
      },
      {
        codigo: 'I12',
        enunciado: '¿Los conejos pueden echarse, descansar y levantarse libremente dentro de la jaula?',
        tipo: TipoRespuesta.SI_NO,
        critica: true,
        numeralNorma: '8 b',
        ayuda: 'Indicador basado en el animal: observar si pueden estirarse y levantarse sin tocar el techo.',
        recomendacion: 'Ajustar el tamaño de las jaulas o la cantidad de animales para que puedan echarse y levantarse libremente (numeral 8 b).',
      },
      {
        codigo: 'I13',
        enunciado: '¿El material de jaulas y pozas da confort, permite limpieza y desinfección y aísla de la humedad?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '8 e',
        recomendacion: 'Usar materiales lavables y que aíslen de la humedad (malla galvanizada, plástico); evitar madera sin tratar en contacto con orina (numeral 8 e).',
      },
      {
        codigo: 'I14',
        enunciado: '¿Existe un plan o registro de mantenimiento preventivo y correctivo de jaulas y pozas?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '10 d',
        peso: 0.5,
        recomendacion: 'Llevar un registro de mantenimiento de jaulas, comederos y bebederos (numeral 10 d).',
      },
    ],
  },
  {
    dimension: 'Instalaciones y ambiente',
    criterio: 'Condiciones ambientales',
    preguntas: [
      {
        codigo: 'I15',
        enunciado: '¿Hay acceso a la luz del sol y lugares con abundante sombra dentro de las jaulas?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '8 q',
        recomendacion: 'Permitir entrada de luz natural y garantizar zonas de sombra en cada jaula (numeral 8 q).',
      },
      {
        codigo: 'I16',
        enunciado: 'Estrategias para mitigar temperaturas extremas',
        tipo: TipoRespuesta.MULTIPLE,
        numeralNorma: '12 b',
        opciones: [
          { valor: 'CORTINAS', etiqueta: 'Cortinas o cerramientos ajustables', puntaje: 0.35 },
          { valor: 'VENTILACION', etiqueta: 'Ventilación natural o forzada', puntaje: 0.35 },
          { valor: 'SOMBRA', etiqueta: 'Sombra, aislamiento del techo o nebulización', puntaje: 0.3 },
        ],
        recomendacion: 'Implementar cortinas, ventilación y aislamiento del techo para enfrentar calor o frío extremo (numeral 12 b).',
      },
    ],
  },
  {
    dimension: 'Sanidad',
    criterio: 'Estado de salud del lote',
    preguntas: [
      {
        codigo: 'S10',
        enunciado: '¿Se revisan diariamente todas las jaulas o pozas para verificar el estado de los animales (con registro)?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '10 c',
        recomendacion: 'Establecer una ronda diaria de revisión de jaulas y registrar las novedades (numeral 10 c).',
      },
    ],
  },
  {
    dimension: 'Sanidad',
    criterio: 'Bioseguridad',
    preguntas: [
      {
        codigo: 'S11',
        enunciado: '¿Los conejos están aislados del contacto directo con perros, gatos o aves de corral?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '8 s',
        recomendacion: 'Impedir el ingreso de perros, gatos y aves al galpón para evitar contaminación cruzada y estrés (numeral 8 s).',
      },
      {
        codigo: 'S12',
        enunciado: '¿Se limpian y desinfectan jaulas, pozas y comederos antes de ingresar cada nuevo lote?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '9.2 f, g',
        recomendacion: 'Hacer vacío sanitario: lavar y desinfectar jaulas y comederos antes de cada nuevo lote (numeral 9.2 f, g).',
      },
    ],
  },
  {
    dimension: 'Sanidad',
    criterio: 'Medicamentos',
    preguntas: [
      {
        codigo: 'S13',
        enunciado: '¿Todos los medicamentos tienen registro ICA, están vigentes y no hay sustancias prohibidas?',
        tipo: TipoRespuesta.SI_NO,
        critica: true,
        numeralNorma: '13 a, b, c',
        ayuda: 'Prohibición expresa del manual con efectos en la inocuidad de la carne.',
        recomendacion: 'Retirar los medicamentos vencidos o sin registro ICA y usar solo productos autorizados (numeral 13 a, b, c).',
      },
      {
        codigo: 'S14',
        enunciado: '¿Se respetan y registran los tiempos de retiro indicados en el rótulo de los medicamentos?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '13 d',
        recomendacion: 'Registrar la fecha de cada tratamiento y no sacrificar animales antes de cumplir el tiempo de retiro (numeral 13 d).',
      },
      {
        codigo: 'S15',
        enunciado: 'Condiciones de almacenamiento y desecho de medicamentos y material veterinario',
        tipo: TipoRespuesta.MULTIPLE,
        numeralNorma: '13 h, i, j, k',
        opciones: [
          { valor: 'AREA', etiqueta: 'Área limpia, organizada y fresca', puntaje: 0.25 },
          { valor: 'ROTULO', etiqueta: 'Almacenados según el rótulo y clasificados', puntaje: 0.25 },
          { valor: 'FRIO', etiqueta: 'Refrigeración cuando el producto lo requiere', puntaje: 0.25 },
          { valor: 'AGUJAS', etiqueta: 'Agujas en buen estado y desecho seguro', puntaje: 0.25 },
        ],
        recomendacion: 'Destinar un botiquín limpio y fresco, clasificar los productos y desechar agujas en guardián (numeral 13 h, i, j, k).',
      },
    ],
  },
  {
    dimension: 'Comportamiento',
    criterio: 'Comportamiento natural',
    preguntas: [
      {
        codigo: 'C6',
        enunciado: '¿Los animales se agrupan según su fase productiva?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '11 h',
        recomendacion: 'Organizar los grupos por fase productiva (reproductoras, engorde, reemplazos) (numeral 11 h).',
      },
    ],
  },
  {
    dimension: 'Comportamiento',
    criterio: 'Relación humano-animal',
    preguntas: [
      {
        codigo: 'C7',
        enunciado: '¿El manejo se hace sin movimientos bruscos ni ruidos excesivos?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '11 g',
        ayuda: 'Observar la práctica del operario durante la visita (C4 mide la reacción del animal).',
        recomendacion: 'Capacitar a los operarios en manejo tranquilo: movimientos lentos y sin gritos ni golpes (numeral 11 g).',
      },
    ],
  },
  {
    dimension: 'Manejo, transporte y sacrificio',
    criterio: 'Personal y manejo',
    preguntas: [
      {
        codigo: 'M8',
        enunciado: '¿La selección de reproductores considera criterios de sanidad y bienestar, no solo productividad?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '7 a',
        peso: 0.5,
        recomendacion: 'Incluir criterios de salud y bienestar (aplomos, pododermatitis, temperamento) al seleccionar reproductores (numeral 7 a).',
      },
    ],
  },
  {
    dimension: 'Manejo, transporte y sacrificio',
    criterio: 'Transporte y sacrificio',
    preguntas: [
      {
        codigo: 'M9',
        enunciado: '¿El transporte dentro del predio protege a los animales de la lluvia y el sol y es higiénico?',
        tipo: TipoRespuesta.UNICA,
        opciones: SI_NO_NA,
        numeralNorma: '11 d',
        peso: 0.5,
        recomendacion: 'Mover los animales dentro del predio en guacales limpios y cubiertos (numeral 11 d).',
      },
      {
        codigo: 'M10',
        enunciado: '¿Los sacrificios registrados obedecen solo a causas sanitarias o productivas permitidas?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '15 d',
        ayuda: 'No son motivo de sacrificio la crisis económica, la muerte del propietario ni la imposibilidad de atender a los animales.',
        recomendacion: 'Documentar la causa de cada sacrificio; buscar alternativas (venta, donación) en lugar de sacrificar por causas no permitidas (numeral 15 d).',
      },
    ],
  },
  {
    dimension: 'Manejo, transporte y sacrificio',
    criterio: 'Contingencia y emergencia',
    preguntas: [
      {
        codigo: 'M11',
        enunciado: '¿La granja tiene un plan de contingencia documentado (agua, alimento, depredadores, enfermedades, desastres)?',
        tipo: TipoRespuesta.SI_NO,
        numeralNorma: '16 a, b, c',
        recomendacion: 'Elaborar un plan de contingencia para fallas de agua o alimento, depredadores, enfermedades de control oficial y desastres naturales (numeral 16).',
      },
    ],
  },
];

/** Construye la versión 2 a partir de la versión 1 (sin modificar la versión 1). */
export function construirChecklistV2(base: DimensionSeed[] = CHECKLIST_CONEJOS): DimensionSeed[] {
  const v2: DimensionSeed[] = structuredClone(base);
  for (const dim of v2) {
    for (const crit of dim.criterios) {
      crit.preguntas = crit.preguntas.map((p) => {
        const ajustada: PreguntaSeed = { ...p, ...(AJUSTES[p.codigo] ?? {}), numeralNorma: NUMERALES_V1[p.codigo] ?? null };
        if (REFERENCIA_TECNICA.includes(p.codigo)) {
          ajustada.referenciaTecnica = true;
          ajustada.peso = 0;
          ajustada.critica = false;
          ajustada.ayuda = `${p.ayuda ? p.ayuda + ' · ' : ''}Referencia técnica: la norma no fija este valor (numeral 8 r); no afecta el puntaje.`;
        }
        return ajustada;
      });
    }
  }
  for (const grupo of NUEVAS) {
    const dim = v2.find((d) => d.nombre === grupo.dimension);
    if (!dim) throw new Error(`Dimensión no encontrada: ${grupo.dimension}`);
    let crit = dim.criterios.find((c) => c.nombre === grupo.criterio);
    if (!crit) {
      crit = { nombre: grupo.criterio, preguntas: [] };
      dim.criterios.push(crit);
    }
    crit.preguntas.push(...structuredClone(grupo.preguntas));
  }
  return v2;
}

/** Totales usados en pruebas y documentación. */
export const RESUMEN_V2 = {
  ajustados: Object.keys(AJUSTES).length,
  nuevos: NUEVAS.reduce((a, g) => a + g.preguntas.length, 0),
  referenciaTecnica: REFERENCIA_TECNICA.length,
};
