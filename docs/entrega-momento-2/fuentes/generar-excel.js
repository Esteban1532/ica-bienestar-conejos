// Genera "Analisis de la norma con IA - Conejos.xlsx".
// Uso: node generar-excel.js <ruta-node_modules> <archivo-salida>
const path = require('path');
const ExcelJS = require(path.join(process.argv[2], 'exceljs'));
const { requisitos, checklistVsNorma } = require('./analisis-norma-datos');

const salida = process.argv[3];
const FUENTE = { name: 'Arial', size: 10 };
const BORDE = { style: 'thin', color: { argb: 'FF999999' } };
const BORDES = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE };
const GRIS = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7E6E6' } };

const wb = new ExcelJS.Workbook();
wb.creator = 'Grupo Conejos';
wb.created = new Date();

function tabla(ws, filaInicio, encabezados, filas, anchos) {
  ws.columns = anchos.map((w) => ({ width: w }));
  const h = ws.getRow(filaInicio);
  encabezados.forEach((t, i) => {
    const c = h.getCell(i + 1);
    c.value = t;
    c.font = { ...FUENTE, bold: true };
    c.fill = GRIS;
    c.border = BORDES;
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  h.height = 32;
  filas.forEach((f, r) => {
    const row = ws.getRow(filaInicio + 1 + r);
    f.forEach((v, i) => {
      const c = row.getCell(i + 1);
      c.value = v;
      c.font = FUENTE;
      c.border = BORDES;
      c.alignment = { vertical: 'top', wrapText: true };
    });
  });
  ws.views = [{ state: 'frozen', ySplit: filaInicio }];
  ws.autoFilter = { from: { row: filaInicio, column: 1 }, to: { row: filaInicio + filas.length, column: encabezados.length } };
}

function texto(ws, fila, valor, negrita = false, tam = 10) {
  const c = ws.getCell(`A${fila}`);
  c.value = valor;
  c.font = { ...FUENTE, bold: negrita, size: tam };
  c.alignment = { wrapText: false };
}

// ---------------------------------------------------------------- Hoja 1: Resumen (con fórmulas)
const res = wb.addWorksheet('Resumen');
const N = requisitos.length;
const rango = (col) => `'Análisis de la norma'!$${col}$2:$${col}$${N + 1}`;
res.columns = [{ width: 52 }, { width: 14 }, { width: 14 }];
texto(res, 1, 'Análisis de la norma de bienestar animal en conejos con apoyo de IA', true, 13);
texto(res, 2, 'Resolución 205 de 2022 (MinAgricultura) y Manual MN-IDP-05, versión 1 (junio de 2022)');
texto(res, 3, 'Proyecto: Aplicación ICA de Bienestar Animal · Grupo especie Conejos');

const bloques = [
  ['Requisitos analizados', [['Total de requisitos identificados', `COUNTA(${rango('A')})`]]],
  ['Por acción sobre el checklist v1', ['Mantener', 'Ajustar', 'Agregar', 'Considerar en el diseño'].map((a) => [a, `COUNTIF(${rango('M')},"${a}")`])],
  ['Por tipo de requisito', ['Obligación', 'Prohibición', 'Orientación'].map((a) => [a, `COUNTIF(${rango('G')},"${a}")`])],
  ['Por verificabilidad en la visita', ['Sí', 'Parcial', 'No'].map((a) => [a, `COUNTIF(${rango('H')},"${a}")`])],
  ['Requisitos que tocan cada libertad (un requisito puede tocar varias)', [
    ['1. Libre de hambre, sed y desnutrición', `COUNTIF(${rango('F')},"*1*")`],
    ['2. Libre de temor y angustia', `COUNTIF(${rango('F')},"*2*")`],
    ['3. Libre de molestias físicas y térmicas', `COUNTIF(${rango('F')},"*3*")`],
    ['4. Libre de dolor, lesión y enfermedad', `COUNTIF(${rango('F')},"*4*")`],
    ['5. Libre para manifestar su comportamiento natural', `COUNTIF(${rango('F')},"*5*")`],
  ]],
];
let fila = 5;
const filasPorcentaje = {};
for (const [titulo, items] of bloques) {
  const t = res.getRow(fila);
  t.getCell(1).value = titulo;
  t.getCell(2).value = 'Cantidad';
  t.getCell(3).value = '% del total';
  [1, 2, 3].forEach((i) => {
    t.getCell(i).font = { ...FUENTE, bold: true };
    t.getCell(i).fill = GRIS;
    t.getCell(i).border = BORDES;
  });
  fila++;
  for (const [nombre, formula] of items) {
    const r = res.getRow(fila);
    r.getCell(1).value = nombre;
    r.getCell(2).value = { formula };
    r.getCell(3).value = { formula: `IF($B$6=0,0,B${fila}/$B$6)` };
    r.getCell(3).numFmt = '0.0%';
    [1, 2, 3].forEach((i) => {
      r.getCell(i).font = FUENTE;
      r.getCell(i).border = BORDES;
    });
    filasPorcentaje[nombre] = fila;
    fila++;
  }
  fila++;
}
const cob = res.getRow(fila);
cob.getCell(1).value = 'Requisitos ya cubiertos por el checklist v1 (Mantener o Ajustar)';
cob.getCell(2).value = { formula: `B${filasPorcentaje['Mantener']}+B${filasPorcentaje['Ajustar']}` };
cob.getCell(3).value = { formula: `IF($B$6=0,0,B${fila}/$B$6)` };
cob.getCell(3).numFmt = '0.0%';
[1, 2, 3].forEach((i) => {
  cob.getCell(i).font = { ...FUENTE, bold: true };
  cob.getCell(i).border = BORDES;
});
fila += 2;
const conclusiones = [
  'Conclusiones principales del análisis:',
  '1. La norma exige un solo valor numérico para conejos: jaulas a mínimo 60 cm del suelo (numeral 8 f). El checklist v1 no lo evaluaba.',
  '2. La norma NO fija espacio por animal, densidad, temperatura, fotoperiodo ni edad de destete: los deja a la metodología del ICA (Res. 205 art. 4 y numeral 8 r).',
  '   Los valores del checklist v1 para esos indicadores (I1, I2, I6, I10, S4, S5, M3) son referencias técnicas y deben presentarse así.',
  '3. Hay que agregar indicadores sobre medicamentos (registro ICA, tiempos de retiro, almacenamiento), plan de contingencia,',
  '   bebederos a la sombra, alimento exclusivo para conejos, contacto con otras especies y revisión diaria de jaulas.',
  '4. El checklist se edita desde la pantalla de Parametrización: los cambios se cargan como versión 2 sin modificar código.',
];
conclusiones.forEach((c, i) => texto(res, fila + i, c, i === 0));

// ---------------------------------------------------------------- Hoja 2: Análisis de la norma
const an = wb.addWorksheet('Análisis de la norma');
tabla(
  an,
  1,
  ['ID', 'Fuente', 'Numeral', 'Tema', 'Requisito de la norma (resumen)', 'Libertad(es)', 'Tipo', 'Verificable en visita', 'Indicador propuesto', 'Tipo de respuesta', 'Crítico', 'Cobertura en checklist v1', 'Acción', 'Análisis', 'Validado por el grupo (Sí/No)'],
  requisitos.map((r, i) => [`N-${String(i + 1).padStart(2, '0')}`, ...r, '']),
  [7, 15, 10, 16, 48, 10, 12, 11, 40, 15, 8, 14, 14, 48, 13],
);

// ---------------------------------------------------------------- Hoja 3: Checklist vs norma
const cv = wb.addWorksheet('Checklist v1 vs norma');
tabla(cv, 1, ['Código', 'Indicador del checklist v1', 'Numeral de la norma', 'Respaldo normativo', 'Recomendación'], checklistVsNorma, [9, 46, 18, 24, 44]);

// ---------------------------------------------------------------- Hoja 4: Metodología
const me = wb.addWorksheet('Metodología IA');
me.columns = [{ width: 120 }];
[
  ['Metodología del análisis', true],
  ['1. Obtención de la norma: se descargaron de la página oficial del ICA la Resolución 205 de 2022 y su anexo, el Manual MN-IDP-05. El PDF oficial es una imagen escaneada, así que se convirtió a texto con OCR.', false],
  ['2. Segmentación con IA: un asistente de IA (Claude, de Anthropic) dividió el texto en requisitos individuales, conservando el artículo o numeral de origen.', false],
  ['3. Clasificación con IA: para cada requisito se propuso la libertad del animal (numeral 6 del manual), el tipo (obligación, prohibición u orientación) y si es verificable en una visita.', false],
  ['4. Cruce con el checklist v1: la IA comparó cada requisito con los 38 indicadores de la lista de chequeo de la aplicación y marcó cobertura, ajuste o indicador nuevo.', false],
  ['5. Propuesta de indicadores: para cada requisito sin cubrir se redactó una pregunta, su tipo de respuesta y si debe ser crítica.', false],
  ['6. Validación humana: la IA es un apoyo; el grupo debe revisar cada fila y marcar la columna "Validado por el grupo". Los textos son resúmenes: ante cualquier duda prevalece la norma original.', false],
  ['', false],
  ['Cómo usar este archivo', true],
  ['- La hoja "Resumen" se calcula sola con fórmulas a partir de la hoja "Análisis de la norma".', false],
  ['- Para validar, completar únicamente la última columna de "Análisis de la norma" (Sí o No). Ejemplo: N-22 (altura de jaula 60 cm) → Sí.', false],
  ['- Las filas con Acción = Agregar o Ajustar alimentan el Sprint 1 del product backlog (ajuste del checklist a la norma).', false],
  ['', false],
  ['Libertades de los animales (numeral 6 del Manual MN-IDP-05)', true],
  ['1. Libre de hambre, sed y desnutrición · 2. Libre de temor y angustia · 3. Libre de molestias físicas y térmicas · 4. Libre de dolor, de lesión y de enfermedad · 5. Libre de impedimentos de manifestar un comportamiento natural.', false],
].forEach(([t, b], i) => {
  const c = me.getCell(`A${i + 1}`);
  c.value = t;
  c.font = { ...FUENTE, bold: b, size: b ? 11 : 10 };
  c.alignment = { wrapText: true, vertical: 'top' };
});

// ---------------------------------------------------------------- Hoja 5: Fuentes
const fu = wb.addWorksheet('Fuentes');
tabla(fu, 1, ['Documento', 'Entidad', 'Enlace'], [
  ['Resolución 205 de 2022 y Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes (MN-IDP-05, v1)', 'Ministerio de Agricultura y Desarrollo Rural', 'https://www.ica.gov.co/getattachment/Areas/Pecuaria/Servicios/Inocuidad-en-las-Cadenas-Agroalimentarias/Bienestar-Animal/RESOLUCION-NO-000205-DE-2022-1.pdf.aspx?lang=es-CO'],
  ['Resolución 205 de 2022 (texto compilado)', 'SENA - Normograma', 'https://normograma.sena.edu.co/compilacion/docs/resolucion_minagricultura_0205_2022.htm'],
  ['Ley 1774 de 2016, artículo 3 literal b (principios de bienestar animal)', 'Congreso de la República', 'https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_1774_2016.pdf'],
  ['Resolución 20223040006915 de 2022 (bienestar animal en el transporte de animales en pie)', 'Ministerio de Transporte e ICA', 'Citada en el artículo 5 de la Resolución 205 de 2022'],
], [60, 30, 90]);

wb.xlsx.writeFile(salida).then(() => console.log('OK', salida, 'requisitos:', N));
