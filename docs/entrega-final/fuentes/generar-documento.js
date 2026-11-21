// Genera el documento de la entrega final (Word).
// Uso: node generar-documento.js [ruta-node_modules-con-docx] [archivo-salida]
// Los resultados de las pruebas se leen de resultados-pruebas.json (si existe).
const fs = require('fs');
const path = require('path');
const d = require(process.argv[2] ? path.join(process.argv[2], 'docx') : 'docx');
const { historias, epicas } = require('../../entrega-momento-2/fuentes/scrum-datos');
const AQUI = __dirname;
const IMG = path.join(AQUI, '..', 'imagenes');
const IMG_M2 = path.join(AQUI, '..', '..', 'entrega-momento-2', 'imagenes');
const IMG_F2 = path.join(AQUI, '..', '..', 'entrega-fase-2', 'imagenes');
const SALIDA = process.argv[3] ?? path.join(AQUI, '..', 'Documento final - Aplicacion ICA de Bienestar Animal - Conejos.docx');
const E = JSON.parse(fs.readFileSync(path.join(AQUI, 'estadisticas-demo.json'), 'utf8'));
const archivoPruebas = path.join(AQUI, 'resultados-pruebas.json');
const PR = fs.existsSync(archivoPruebas)
  ? JSON.parse(fs.readFileSync(archivoPruebas, 'utf8'))
  : { fecha: '[[PENDIENTE]]', automaticas: '[[PENDIENTE: ejecutar npm test]]', buildBackend: '[[PENDIENTE]]', buildFrontend: '[[PENDIENTE]]', detalle: [] };

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, HeadingLevel, AlignmentType,
  LevelFormat, TableOfContents, Footer, PageNumber, BorderStyle, HighlightColor, ImageRun,
} = d;

const W = 9360;
const FONT = 'Arial';
const ACCENT = '1F4E79';
const coma = (n) => (n === null || n === undefined ? '—' : String(n).replace('.', ','));

// ---------------------------------------------------------------- utilidades
function runs(text, base = {}) {
  return String(text)
    .split(/(\[\[.*?\]\]|\*\*.*?\*\*|`.*?`)/)
    .filter(Boolean)
    .map((p) => {
      if (p.startsWith('[[')) return new TextRun({ ...base, text: p.slice(2, -2), highlight: HighlightColor.YELLOW, font: FONT });
      if (p.startsWith('**')) return new TextRun({ ...base, text: p.slice(2, -2), bold: true, font: FONT });
      if (p.startsWith('`')) return new TextRun({ ...base, text: p.slice(1, -1), font: 'Consolas', size: (base.size ?? 22) - 2 });
      return new TextRun({ ...base, text: p, font: FONT });
    });
}
const P = (t, o = {}) => new Paragraph({ children: runs(t), spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED, ...o });
const H1 = (t, salto = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: salto, children: [new TextRun({ text: t, font: FONT })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, children: [new TextRun({ text: t, font: FONT })] });
const B = (t) => new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: runs(t), spacing: { after: 80 } });
let listas = 0;
const NUMS = [];
function N(items) {
  const ref = `n${listas++}`;
  NUMS.push(ref);
  return items.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 80 } }));
}
const CODE = (lines) =>
  lines.map((l) => new Paragraph({ spacing: { after: 0 }, shading: { type: ShadingType.CLEAR, fill: 'F2F2F2' }, children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17 })] }));
const SP = () => new Paragraph({ spacing: { after: 100 }, children: [] });
const CAP = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 220 }, children: [new TextRun({ text: t, italics: true, size: 19, font: FONT })] });

function tamano(buf) {
  if (buf[0] === 0x89) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: 'png' };
  let i = 2;
  while (i < buf.length) {
    const m = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), type: 'jpg' };
    i += 2 + len;
  }
  throw new Error('Formato de imagen no reconocido');
}
function FIG(archivo, titulo, ancho = 600) {
  if (!fs.existsSync(archivo)) return [P(`[[Falta la imagen: ${path.basename(archivo)}]]`), CAP(titulo)];
  const buf = fs.readFileSync(archivo);
  const t = tamano(buf);
  const w = Math.min(ancho, t.w);
  const h = Math.round((t.h * w) / t.w);
  const max = 760;
  const [fw, fh] = h > max ? [Math.round((w * max) / h), max] : [w, h];
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [new ImageRun({ data: buf, type: t.type, transformation: { width: fw, height: fh } })] }),
    CAP(titulo),
  ];
}
function T(headers, rows, widths) {
  const sum = widths.reduce((a, b) => a + b, 0);
  widths = widths.map((w) => Math.round((w * W) / sum));
  widths[widths.length - 1] += W - widths.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (txt, i, head) =>
    new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      borders,
      shading: head ? { type: ShadingType.CLEAR, fill: ACCENT } : undefined,
      margins: { top: 50, bottom: 50, left: 80, right: 80 },
      children: [new Paragraph({ children: runs(String(txt ?? ''), head ? { bold: true, color: 'FFFFFF', size: 17 } : { size: 17 }) })],
    });
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }), ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) }))],
  });
}

// ---------------------------------------------------------------- datos
const RF = [
  ['RF01', 'Gestión de autenticación', 'Debe', 'Login con JWT y contraseñas con bcrypt'],
  ['RF02', 'Gestión de roles', 'Debe', 'Administrador, evaluador y consultor externo; RolesGuard'],
  ['RF03', 'Registro de usuarios', 'Debe', 'Crear, editar, activar e inactivar'],
  ['RF04', 'Recuperación de acceso', 'Debería', 'Enlace por correo válido 1 hora'],
  ['RF05', 'Gestión de fincas', 'Debe', 'CRUD con búsqueda'],
  ['RF06', 'Ubicación de la finca', 'Debe', 'Departamento, municipio, vereda, dirección y coordenadas'],
  ['RF07', 'Especies de la finca', 'Debe', 'Relación finca_especies'],
  ['RF08', 'Inventario animal', 'Debe', 'Por categoría y grupo etario'],
  ['RF09', 'Parametrización de especies', 'Debe', 'Checklist versionado por especie'],
  ['RF10', 'Criterios de evaluación', 'Debe', 'Dimensiones → criterios → preguntas'],
  ['RF11', 'Ponderaciones', 'Debe', 'Peso en cada nivel'],
  ['RF12', 'Tipos de respuesta', 'Debe', 'Sí/No, única, múltiple, escala, numérica, texto y evidencia'],
  ['RF13', 'Creación de evaluación', 'Debe', 'Finca + especie + fecha'],
  ['RF14', 'Checklist por especie', 'Debe', 'Carga la versión vigente y la guarda en la evaluación'],
  ['RF15', 'Registro secuencial', 'Debe', 'Pasos por dimensión'],
  ['RF16', 'Guardado parcial', 'Debe', 'Botón y autoguardado con fecha y hora'],
  ['RF17', 'Validación de obligatorios', 'Debe', 'Lista de faltantes; bloqueo al finalizar'],
  ['RF18', 'Observaciones', 'Debería', 'Por pregunta y general'],
  ['RF19', 'Carga de evidencias', 'Debería', 'Fotos, PDF, DOCX y video'],
  ['RF20', 'Cálculo de puntajes', 'Debe', 'MotorPuntajeService'],
  ['RF21', 'Nivel de bienestar', 'Debe', 'Excelente a Crítico'],
  ['RF22', 'Diagnóstico', 'Debe', 'Fortalezas, incumplimientos, alertas y oportunidades'],
  ['RF23', 'Hallazgos críticos', 'Debe', 'Preguntas críticas; orden por riesgo'],
  ['RF24', 'Recomendaciones con IA', 'Debería', 'Gemini con respaldo por reglas'],
  ['RF25', 'Recomendaciones contextualizadas', 'Debería', 'Especie, sistema, productor, resultados y numerales'],
  ['RF26', 'Edición de recomendaciones', 'Debería', 'Editar, marcar revisada, agregar manual'],
  ['RF27', 'Plan de mejora', 'Debería', 'Responsable, prioridad, plazo y estado'],
  ['RF28', 'Historial', 'Debe', 'Por finca y especie'],
  ['RF29', 'Comparación', 'Podría', 'Por dimensión entre visitas'],
  ['RF30', 'Tablero de indicadores', 'Debería', 'Por finca, especie, municipio y periodo'],
  ['RF31', 'Reporte PDF', 'Debería', 'Resumen, diagnóstico con numerales y recomendaciones'],
  ['RF32', 'Exportación de datos', 'Podría', 'CSV compatible con Excel'],
  ['RF33', 'Búsqueda y filtrado', 'Debe', 'Filtros en fincas y evaluaciones'],
  ['RF34', 'Trazabilidad', 'Debe', 'Bitácora de auditoría'],
  ['RF35', 'Catálogos', 'Debe', 'Municipios, tipos de productor, sistemas, categorías'],
  ['RF36', 'Estados de evaluación', 'Debe', 'Borrador → En proceso → Finalizada → Validada → Cerrada o Certificada (al emitir el certificado)'],
  ['RF38', 'Certificación', 'Podría', 'PDF con código y envío por correo'],
  ['RF38*', 'Módulo multi-especie', 'Debería', 'Activar o desactivar especies'],
  ['RF40', 'Notificaciones', 'Podría', 'En la plataforma y por correo'],
];
const AJUSTE_HU = {
  'HU-01': 'Versión 2 del checklist con 22 indicadores nuevos y los ajustes del análisis de la norma (60 indicadores). Cada pregunta indica su numeral.',
  'HU-03': 'I1, I2, I6, S4, S5 y M3 marcadas como "Referencia técnica" con peso 0; I10 reformulada como "iluminación suficiente".',
};
const HU_NUEVAS = [
  ['HU-25', 'E7', 'Como equipo queremos resultados estadísticos de las evaluaciones para analizar el bienestar de las fincas.', 'Estadística descriptiva por dimensión, cumplimiento por indicador y por libertad, niveles, histograma y correlación.', 'Alta', 5, 'Sprint 2'],
  ['HU-26', 'E9', 'Como equipo queremos documentar las pruebas para demostrar que el sistema cumple los criterios de aceptación.', 'Pruebas automáticas, casos funcionales e informe (sección 14).', 'Alta', 3, 'Sprint 3'],
  ['HU-27', 'E2', 'Como equipo queremos datos de prueba para la demostración y el análisis estadístico.', '8 fincas y 12 evaluaciones con el checklist v2, cargadas por la API.', 'Alta', 3, 'Sprint 2'],
  ['HU-28', 'E7', 'Como evaluador quiero buscar y filtrar fincas y evaluaciones (RF33).', 'Filtros por nombre, municipio, estado, nivel y fechas.', 'Alta', 2, 'Sprint 1'],
];
const HU = [...historias.map((h) => [h[0], h[1], h[2], AJUSTE_HU[h[0]] ?? h[3], h[4], h[5], h[6]]), ...HU_NUEVAS];
const ESTADO_HU = Object.fromEntries(HU.map((h) => [h[0], h[0] === 'HU-24' ? 'Preparada (cloudbuild.yaml); falta desplegar' : h[0] === 'HU-26' ? 'En curso' : 'Terminada']));

const ENDPOINTS = [
  ['POST /api/auth/login · /recuperar · /restablecer', 'Sesión y recuperación de acceso', 'Público'],
  ['GET/POST/PATCH /api/usuarios', 'Gestión de usuarios y roles', 'Administrador'],
  ['GET/POST/PATCH /api/catalogos/items · /especies', 'Catálogos y especies', 'Administrador (lectura: todos)'],
  ['GET/POST/PATCH/DELETE /api/fincas', 'Fincas, ubicación e inventario', 'Evaluador, administrador'],
  ['GET /api/checklists/vigente/:especieId', 'Checklist vigente de la especie', 'Todos'],
  ['POST /api/checklists/:id/clonar · /activar', 'Versionado del checklist', 'Administrador'],
  ['POST/PATCH/DELETE /api/checklists/dimensiones|criterios|preguntas', 'Parametrización', 'Administrador'],
  ['POST /api/evaluaciones', 'Crear evaluación con el checklist vigente', 'Evaluador'],
  ['PATCH /api/evaluaciones/:id/respuestas', 'Guardado parcial por sección', 'Evaluador'],
  ['GET /api/evaluaciones/:id/faltantes', 'Preguntas obligatorias sin responder', 'Evaluador'],
  ['POST /api/evaluaciones/:id/finalizar', 'Calcular puntaje, diagnóstico y recomendaciones', 'Evaluador'],
  ['POST /api/evaluaciones/:id/estado', 'Validar, devolver o cerrar', 'Administrador'],
  ['POST /api/evaluaciones/:id/evidencias', 'Cargar evidencias', 'Evaluador'],
  ['POST /api/evaluaciones/evidencias/:id/analizar', 'Analizar una foto con IA (respuesta sugerida)', 'Evaluador'],
  ['POST /api/evaluaciones/evidencias/:id/analisis', 'Aplicar o descartar el análisis de la foto', 'Evaluador'],
  ['GET /api/evaluaciones/comparar?ids=', 'Comparación entre visitas', 'Todos'],
  ['POST /api/evaluaciones/:id/recomendaciones/generar', 'Recomendaciones con IA o reglas', 'Evaluador'],
  ['GET/POST/PATCH /api/evaluaciones/:id/plan-mejora', 'Plan de mejora', 'Evaluador'],
  ['GET /api/reportes/tablero', 'Tablero de indicadores', 'Todos'],
  ['GET /api/reportes/estadisticas', 'Resultados estadísticos', 'Todos'],
  ['GET /api/reportes/evaluaciones/:id/pdf · evaluaciones.csv', 'Reporte PDF y exportación', 'Todos'],
  ['POST /api/reportes/evaluaciones/:id/certificado', 'Certificado', 'Administrador'],
  ['GET /api/auditoria · /api/notificaciones', 'Bitácora y avisos', 'Administrador / usuario'],
];
const TABLAS = [
  ['roles, usuarios', 'Usuarios, rol, contraseña cifrada y estado activo'],
  ['especies, catalogo_items', 'Especies habilitadas y catálogos jerárquicos (departamento → municipio, tipos de productor, sistemas, categorías)'],
  ['fincas, finca_especies, inventario_animal', 'Predio, ubicación, propietario, especies e inventario por categoría'],
  ['checklists, dimensiones, criterios, preguntas', 'Lista de chequeo versionada; la pregunta guarda tipo, opciones, peso, obligatoria, crítica, **numeralNorma** y **referenciaTecnica**'],
  ['evaluaciones, respuestas, evidencias', 'Visita, versión del checklist usada, estado, puntaje, nivel, diagnóstico (JSON), respuestas puntuadas y archivos'],
  ['recomendaciones, acciones_mejora', 'Recomendaciones con origen (IA, reglas o manual) y plan de mejora'],
  ['certificados, auditoria, notificaciones', 'Certificados emitidos, bitácora de acciones y avisos'],
];

// ---------------------------------------------------------------- contenido
const C = [];
const add = (...x) => x.flat().forEach((e) => C.push(e));
const libertades = ['1. Libre de hambre, sed y desnutrición', '2. Libre de temor y angustia', '3. Libre de molestias físicas y térmicas', '4. Libre de dolor, lesión y enfermedad', '5. Libre para manifestar su comportamiento natural'];
const tot = E.total;

add(
  new Paragraph({ spacing: { before: 2200, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'APLICACIÓN ICA DE BIENESTAR ANIMAL', bold: true, size: 40, color: ACCENT, font: FONT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: 'Especie: conejos (Oryctolagus cuniculus)', size: 26, font: FONT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: 'Documento del proyecto — Entrega final', size: 26, bold: true, font: FONT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1100 }, children: [new TextRun({ text: 'Sistema desarrollado, base de datos, aplicación de inteligencia artificial, resultados estadísticos, informe de pruebas y manuales', size: 21, font: FONT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Docente: PhD. Paola Andrea Valencia A.', font: FONT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Aplicación de la inteligencia — Ingeniería de sistemas — Universidad Cooperativa de Colombia', font: FONT })] }),
  new Paragraph({ pageBreakBefore: true, children: [new TextRun({ text: 'Contenido', bold: true, size: 32, color: ACCENT, font: FONT })], spacing: { after: 200 } }),
  new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2' }),
);

add(
  H1('1. Introducción'),
  P('Este documento presenta el sistema construido para el ICA: una aplicación web que evalúa el bienestar animal en granjas de conejos con una lista de chequeo parametrizable, calcula automáticamente el puntaje y el nivel de bienestar, genera un diagnóstico, propone recomendaciones con inteligencia artificial y permite convertirlas en un plan de mejora, con reportes, estadísticas y certificación.'),
  P('El proyecto se desarrolló con Scrum. La lista de chequeo se alineó con la **Resolución 205 de 2022** del Ministerio de Agricultura y el **Manual de Condiciones de Bienestar Animal MN-IDP-05**, a partir de un análisis de la norma hecho con apoyo de IA y validado por el equipo. Este documento complementa el documento consolidado de las fases 1 y 2 (requerimientos, UML y planeación), y se centra en lo construido, cómo se usa la IA, los resultados y las pruebas.'),
  H2('1.1 Objetivo general'),
  P('Desarrollar una aplicación web que permita evaluar las condiciones de bienestar animal en granjas de conejos según la Resolución 205 de 2022, y que genere un diagnóstico, recomendaciones y un plan de mejora para cada finca.'),
  H2('1.2 Objetivos específicos'),
  B('Registrar las fincas con su ubicación, especies e inventario animal.'),
  B('Parametrizar una lista de chequeo para conejos con respaldo en el Manual MN-IDP-05.'),
  B('Diligenciar evaluaciones por secciones y calcular automáticamente el puntaje, el nivel y el diagnóstico.'),
  B('Generar recomendaciones con IA que el evaluador revisa y convierte en un plan de mejora.'),
  B('Analizar estadísticamente los resultados y generar reportes, tableros y certificados.'),
  H2('1.3 Estado del sistema'),
  P(`El sistema implementa los **39 requerimientos funcionales** del documento del curso (sección 3) y ${HU.filter((h) => ESTADO_HU[h[0]] === 'Terminada').length} de las ${HU.length} historias de usuario. Queda pendiente el despliegue en el proyecto de Google Cloud del curso (HU-24): la configuración está lista en \`cloudbuild.yaml\` y los Dockerfile, y la demostración se hace en el ambiente local.`),
);

add(
  H1('2. Arquitectura y tecnologías'),
  T(['Componente', 'Tecnología'], [
    ['Frontend', 'Angular 22 (componentes independientes, señales, carga diferida por ruta)'],
    ['API (backend)', 'Node.js con NestJS 11 y TypeORM'],
    ['Base de datos', 'PostgreSQL en Cloud SQL; SQLite (sql.js) en desarrollo'],
    ['Archivos de evidencia', 'Carpeta local en desarrollo; Google Cloud Storage en la nube'],
    ['Autenticación', 'JWT con contraseñas cifradas con bcrypt; guardas por rol'],
    ['Inteligencia artificial', 'API de Gemini (gemini-3.5-flash) con recomendaciones por reglas si no está disponible'],
    ['Reportes', 'PDFKit (reporte y certificado) y CSV compatible con Excel'],
    ['Despliegue', 'Docker, Cloud Run, Cloud Build y Secret Manager'],
    ['Calidad', 'Pruebas con el test runner de Node.js; GitHub Actions'],
  ], [3, 6]),
  SP(),
  P('El navegador carga la aplicación Angular, que consume la API REST de NestJS con un token JWT. La API valida el rol en cada petición, guarda los datos con TypeORM, calcula el puntaje en el MotorPuntajeService y consulta a Gemini desde el IaService. Las claves se leen de variables de entorno (Secret Manager en la nube) y nunca llegan al navegador.'),
  FIG(path.join(IMG_F2, 'f2-arquitectura.png'), 'Figura 1. Arquitectura de la solución.', 560),
  FIG(path.join(IMG_F2, 'f2-despliegue.png'), 'Figura 2. Despliegue en Google Cloud.', 560),
  H2('2.1 API'),
  P('La API expone 65 endpoints bajo el prefijo `/api`. Los principales:'),
  T(['Método y ruta', 'Uso', 'Rol'], ENDPOINTS, [4.2, 3.6, 2]),
);

add(
  H1('3. Requerimientos'),
  P('Todos los requerimientos funcionales del documento del curso están implementados. La matriz completa requerimiento → código está en `docs/05-trazabilidad.md` del repositorio y la matriz requerimiento → historia → prueba en la sección 15.'),
  T(['ID', 'Requerimiento', 'Prioridad', 'Cómo se implementó', 'Estado'], RF.map((r) => [...r, 'Implementado']), [0.9, 2.6, 1.1, 3.6, 1.3]),
  SP(),
  P('Requerimientos no funcionales relevantes: seguridad por rol y contraseñas cifradas (RNF05–RNF07), bitácora de auditoría (RNF08), cálculo en memoria en menos de 50 ms (RNF10), diseño responsivo y accesible (RNF12–RNF14), checklist configurable y versionado (RNF17, RNF28), validación de entrada con class-validator (RNF21), integración continua (RNF23), configuración por variables de entorno (RNF24) e IA como apoyo con respaldo por reglas (RNF25, RNF26).'),
);

add(
  H1('4. Análisis de la norma y checklist v2'),
  P('La norma que aplica es la **Resolución 205 del 8 de julio de 2022** (MADR), que adopta el **Manual MN-IDP-05**. El ICA hace la inspección, vigilancia y control, y el plazo de 36 meses para cumplirla venció en julio de 2025.'),
  P('Con apoyo de IA se identificaron **69 requisitos**: 25 ya cubiertos por el checklist v1, 17 que requerían ajuste, 22 que necesitaban un indicador nuevo y 5 orientaciones que se tuvieron en cuenta en el diseño. El resultado es la **versión 2 del checklist**, que queda vigente al iniciar la API y conserva la versión 1 para las evaluaciones anteriores.'),
  T(['', 'Versión 1', 'Versión 2'], [
    ['Indicadores', '38', '60 (38 + 22 nuevos)'],
    ['Indicadores con numeral de la norma', '0', 'Todos los que puntúan'],
    ['Referencias técnicas (peso 0)', '0', '6 (I1, I2, I6, S4, S5, M3)'],
    ['Preguntas críticas', '7', '9 (se suman I12 y S13)'],
    ['Dimensiones', '5', '5 (se agregan los criterios Medicamentos y Contingencia)'],
  ], [3.5, 2, 4]),
  SP(),
  H2('4.1 Decisiones principales'),
  B('**Altura de las jaulas ≥ 60 cm (numeral 8 f, HU-02).** Es el único valor numérico obligatorio para conejos. Se evalúa como mínimo estricto: cualquier valor menor puntúa 0 y aparece como incumplimiento con su numeral.'),
  B('**Referencias técnicas (HU-03).** La norma no fija espacio por animal, densidad, temperatura ni edad de destete (numeral 8 r). Esos indicadores se conservan como orientación, con peso 0, sin alerta crítica y en una sección aparte del diagnóstico y del PDF.'),
  B('**Fotoperiodo (I10).** Las 16 horas de luz no son normativas: la pregunta se reformuló como "iluminación suficiente" (numeral 8 n).'),
  B('**Medicamentos (numeral 13).** Se agregó el criterio Medicamentos con registro ICA (crítico), tiempos de retiro y almacenamiento.'),
  B('**Numeral por pregunta.** Cada indicador muestra su numeral al evaluador, en el diagnóstico, en el PDF y en el prompt de la IA, que lo cita en las recomendaciones.'),
  P('El detalle de los 10 indicadores ajustados y los 22 nuevos está en `docs/06-checklist-v2-norma.md`. **Validación del grupo:** [[PENDIENTE: número de filas del Excel validadas de 69 y cambios hechos por el grupo]].'),
);

add(
  H1('5. Diseño de clases'),
  P('La lista de chequeo es una composición Checklist → Dimension → Criterio → Pregunta. Cada Evaluacion queda ligada a la versión del checklist con la que se hizo, para que los cambios en la parametrización no alteren las evaluaciones anteriores. Los servicios MotorPuntajeService e IaService concentran el cálculo y la integración con la IA.'),
  FIG(path.join(IMG_M2, 'diagrama-clases.png'), 'Figura 3. Diagrama de clases del sistema.', 600),
);

add(
  H1('6. Base de datos'),
  P('La base de datos es relacional, con 19 tablas. El script completo para PostgreSQL está en `docs/db/schema.sql` y las consultas de apoyo en `docs/db/consultas.sql`. En desarrollo, TypeORM crea el esquema en SQLite al iniciar la API.'),
  T(['Tablas', 'Contenido'], TABLAS, [3.4, 6]),
  SP(),
  H2('6.1 Cambios de la entrega final'),
  B('`preguntas.numeralNorma`: numeral de la norma que respalda el indicador.'),
  B('`preguntas.referenciaTecnica`: valor sin respaldo normativo; no puntúa ni genera alertas.'),
  B('`preguntas.config.estricto`: mínimo normativo; fuera del rango la respuesta puntúa 0.'),
  H2('6.2 Datos de prueba'),
  P('Al iniciar por primera vez, la API crea los usuarios de cada rol, los catálogos de Colombia, la especie Conejos con los checklists v1 y v2 y dos fincas. Luego, en segundo plano, carga **6 fincas más y 12 evaluaciones** diligenciadas con el checklist v2 (finalizadas, validadas y cerradas), usando los mismos servicios de la aplicación. Las respuestas se generan con un perfil de calidad por finca y un generador pseudoaleatorio con semilla fija, por lo que los datos son idénticos en cualquier instalación. Se desactivan con `SEED_DEMO=false`.'),
);

add(
  H1('7. Motor de puntaje y diagnóstico'),
  P('Cada respuesta se convierte en un valor entre 0 y 1: Sí/No vale 1 o 0; las opciones tienen su propio puntaje; las escalas se normalizan; las numéricas valen 1 dentro del rango óptimo y se penalizan en proporción a la desviación (o valen 0 si el rango es normativo estricto). El puntaje de cada criterio, dimensión y el total son promedios ponderados:'),
  CODE(['Puntaje = Σ (valor_i × peso_i) / Σ peso_i   (× 100)']),
  SP(),
  B('Las preguntas "No aplica" se excluyen del numerador y del denominador.'),
  B('Las referencias técnicas tienen peso 0: se informan pero no afectan el puntaje.'),
  B('Un indicador con puntaje menor a 50 % es incumplimiento; un criterio con 85 % o más es fortaleza.'),
  T(['Nivel', 'Puntaje total'], [['Excelente', '90 a 100'], ['Bueno', '75 a 89,9'], ['Aceptable', '60 a 74,9'], ['Deficiente', '40 a 59,9'], ['Crítico', 'Menos de 40']], [4, 5]),
  SP(),
  P('**Regla de alerta crítica:** si se incumple una pregunta marcada como crítica, se genera una alerta y el nivel no puede superar *Aceptable*. Para certificar, la finca necesita la evaluación validada, un puntaje igual o mayor al umbral del checklist (80) y ninguna alerta crítica.'),
);

add(
  H1('8. Aplicación de la inteligencia artificial'),
  P('La IA se usa en tres momentos y en todos es un apoyo a la decisión: el grupo valida el análisis de la norma, el evaluador revisa cada recomendación y decide si aplica la respuesta que la IA sugiere a partir de una foto de evidencia (RNF25).'),
  H2('8.1 Análisis de la norma (diseño del checklist)'),
  ...N([
    'El PDF oficial de la Resolución 205 y el Manual MN-IDP-05 (escaneado) se convirtió a texto con OCR.',
    'Un asistente de IA (Claude, de Anthropic) dividió el texto en requisitos individuales con su numeral.',
    'Clasificó cada requisito por libertad del animal, tipo (obligación, prohibición, orientación) y si es verificable en una visita.',
    'Lo comparó con los 38 indicadores del checklist v1 y propuso mantener, ajustar o agregar.',
    'Para cada requisito sin cubrir redactó la pregunta, el tipo de respuesta y si debe ser crítica.',
    'El grupo revisó cada fila; el resultado se cargó como checklist v2 (sección 4).',
  ]),
  P('El aporte de la IA fue acelerar la lectura de una norma larga y escaneada, y sobre todo detectar que varios valores del checklist (densidad de 16 conejos/m², fotoperiodo de 16 h) no tenían respaldo legal, mientras que la única exigencia numérica de la norma (60 cm) no se estaba evaluando.'),
  H2('8.2 Recomendaciones con Gemini (dentro de la aplicación)'),
  P('Al finalizar una evaluación, o con el botón "Regenerar con IA", el sistema arma un prompt con el contexto de la finca, el puntaje por dimensión, hasta 15 hallazgos y el texto de la norma que respalda cada hallazgo, y lo envía a la API de Gemini de Google pidiendo la respuesta en JSON. El modelo principal es `gemini-3.5-flash`. Si Google responde que el modelo está saturado (HTTP 503) el sistema reintenta hasta tres veces con espera creciente, y si la cuota diaria del modelo se agotó (HTTP 429) pasa a los modelos de respaldo `gemini-3.8-flash`, `gemini-3.5-flash-lite` y `gemini-flash-lite-latest`. Si ninguno responde, usa las recomendaciones por reglas, de modo que la evaluación nunca se bloquea por la IA (RNF26). La respuesta de la API informa qué modelo respondió o por qué se usaron reglas, y un endpoint de diagnóstico lista los modelos que puede usar la clave.'),
  P('A Gemini solo se envían datos técnicos de la evaluación: especie, sistema productivo, tipo de productor, municipio, puntajes y hallazgos. No se envían el nombre del propietario, su documento, correo ni teléfono (Ley 1581 de 2012, RNF27).'),
  H2('8.3 Anclaje de las recomendaciones a la norma'),
  P('Un modelo de lenguaje puede inventar exigencias o citar numerales que no existen. Para evitarlo se implementó una recuperación de contexto por numeral, una forma sencilla de RAG en la que el numeral de la norma es la clave de búsqueda. El sistema guarda los 69 requisitos de la Resolución 205 de 2022 y del Manual MN-IDP-05 con su texto; por cada hallazgo recupera el texto de su numeral y lo incluye en el prompt, con la instrucción de basar cada recomendación únicamente en ese texto e indicar el numeral que la respalda.'),
  P('Después, el sistema verifica cada recomendación: solo la acepta si el numeral que cita existe en la norma y corresponde a los hallazgos de esa evaluación. Las que no cumplen se guardan con el estado "no respaldada", no se muestran al evaluador y se cuentan en las estadísticas como evidencia del control. Si ninguna queda respaldada, se usan las recomendaciones por reglas.'),
  CODE([
    'Basa cada recomendación ÚNICAMENTE en el texto de la norma que aparece abajo. No inventes exigencias',
    'que no estén en ese texto. Cada recomendación debe indicar el numeral exacto que la respalda...',
    '',
    'Hallazgos:',
    '- [CRÍTICO] (Instalaciones y ambiente) ¿Los nidales están limpios...? → 0% [numeral 8 c, 8 h]',
    '- [incumplimiento] (Alimentación y agua) ¿Los bebederos están en lugares sombreados...? → 0% [numeral 9.1 d]',
    '',
    'Texto de la norma aplicable (Res. 205 de 2022 y Manual MN-IDP-05):',
    '- [8 c] Alojamiento: ...',
    '- [9.1 d] Agua: los bebederos deben ubicarse en lugares sombreados...',
    '',
    'Responde SOLO un arreglo JSON con {titulo, texto, prioridad, dimension, numeral}.',
  ]),
  SP(),
  P('El efecto se ve en la evaluación 9 de los datos de demostración, que tiene el nidal sin higiene (alerta crítica, numerales 8 c y 8 h), los bebederos al sol (9.1 d) y el alimento mal almacenado (9.2 e, h). Antes del anclaje, Gemini propuso, entre otras, un "Programa de inspección de rutinas de agua" que no se apoya en ningún numeral. Con el anclaje, las cinco recomendaciones citan exactamente 8 c, 8 h, 9.1 d, 9.2 e y 9.2 h. Una de ellas dice: "Garantizar la adecuada higiene y confort en las zonas de parto (nidales) para la hembra y sus gazapos, asegurando que se encuentren limpios y en condiciones higiénicas óptimas" (numeral 8 c).'),
  P('Al regenerar las 14 evaluaciones con resultado, la IA propuso 90 recomendaciones; todas citaron un numeral válido de sus hallazgos, por lo que el control no tuvo que descartar ninguna. 82 las generó `gemini-3.5-flash-lite` y 8 `gemini-3.5-flash`, porque la cuota gratuita del modelo principal se agotó durante las pruebas.'),
  H2('8.4 Medición de la IA'),
  P('Cada recomendación automática registra lo que hace con ella el evaluador: la acepta sin cambios, la edita (se conserva el texto original para comparar) o la descarta, que ya no la borra sino que la marca. La pantalla de Estadísticas compara las recomendaciones de IA con las de reglas mediante la tasa de aceptación (aceptadas sobre revisadas), la tasa de utilidad (aceptadas más editadas sobre revisadas) y el porcentaje que cita numeral, y muestra el control de anclaje y los modelos que respondieron.'),
  P('**Resultado de la revisión del evaluador:** [[PENDIENTE: revisar las recomendaciones de varias evaluaciones (aceptar, editar o descartar) y copiar aquí la tasa de aceptación y de utilidad que muestra Estadísticas]].'),
  P('**Limitaciones.** La IA puede proponer recomendaciones genéricas o citar mal un numeral; por eso cada una queda como "no revisada" hasta que el evaluador la confirma, y no reemplaza el criterio del médico veterinario en temas sanitarios.'),
  H2('8.5 Análisis de fotos de evidencia'),
  P('Durante la visita, el evaluador puede adjuntar una foto a cualquier indicador del checklist y pulsar "Analizar con IA". El backend envía la imagen a Gemini, que es un modelo multimodal, junto con el enunciado del indicador, sus opciones de respuesta y el texto de la norma de su numeral. Gemini describe lo que se ve, indica si la foto muestra lo que el indicador evalúa, sugiere una respuesta, la justifica con los elementos visibles y dice qué tan segura está. Se usa la misma cadena de modelos, reintentos y respaldo de las recomendaciones.'),
  P('Como en el anclaje, el sistema no confía a ciegas en la respuesta. La sugerencia solo se acepta si es una de las opciones de la pregunta o un número dentro de su rango; nunca se sugiere "No aplica", porque eso depende del contexto de la granja y no de una foto; si la IA dice que la foto no es pertinente, o que no se tomó en la granja con la instalación en uso (una imagen de catálogo o un objeto aislado), la sugerencia se anula y se le explica al evaluador por qué; el numeral citado solo se conserva si corresponde al indicador, y una medida tomada de una foto, como la altura de una jaula, nunca queda con confianza alta porque debe verificarse en campo.'),
  P('La sugerencia no cambia la evaluación por sí sola: el evaluador elige "Aplicar respuesta", que la guarda en la pregunta y puede modificarse después, o "Descartar". En las fotos generales de la visita, la IA señala qué indicadores del checklist se observan y el evaluador salta a cada uno. El análisis, el modelo que respondió y la decisión se guardan con la evidencia y en la auditoría, y la pantalla de Estadísticas muestra las fotos analizadas, las que tuvieron respuesta sugerida, las aplicadas, las descartadas y la tasa de aplicación. A Gemini solo se envía la imagen y el indicador; se recomienda no fotografiar personas ni documentos.'),
  P('**Ejemplo real.** En la primera prueba se adjuntó al indicador A1 ("¿Los animales tienen acceso permanente a agua limpia y fresca?", crítico, numeral 9.1 b) una imagen de catálogo de un bebedero de botella sobre fondo blanco. Gemini (`gemini-3.5-flash-lite`) describió con precisión el objeto: "dos bebederos automáticos de botella de plástico transparente para conejos", con boquilla metálica. Pero sugirió "Sí" con confianza alta, citando el numeral 9.1 b, cuando una foto de un producto suelto no prueba nada sobre el acceso de los animales en la granja. El caso mostró dos cosas: que la revisión del evaluador es indispensable, porque la sugerencia no se aplicó sola, y que hacía falta un control más. Desde entonces el prompt pide indicar si la foto se tomó en la granja con la instalación en uso, y si no es así el sistema no sugiere respuesta y explica por qué.'),
);

add(
  H1('9. Seguimiento Scrum'),
  T(['Rol', 'Responsable'], [
    ['Product Owner', 'PhD. Paola Andrea Valencia A.'],
    ['Scrum Master', '[[PENDIENTE: integrante del equipo que cumple el rol]]'],
    ['Equipo de desarrollo', 'Dos integrantes del grupo'],
  ], [3, 6]),
  SP(),
  P(`El backlog tiene ${HU.length} historias (${HU.reduce((a, h) => a + h[5], 0)} puntos) en 9 épicas. HU-25 a HU-28 se agregaron para cubrir lo que pide la entrega final: resultados estadísticos, informe de pruebas, datos de prueba y búsqueda (RF33).`),
  T(['ID', 'Historia de usuario', 'Criterios de aceptación', 'Pts.', 'Estado'], HU.map((h) => [h[0], h[2], h[3], h[5], ESTADO_HU[h[0]]]), [0.9, 3.6, 3.4, 0.6, 1.5]),
  SP(),
  H2('9.1 Sprints'),
  T(['Sprint', 'Fechas', 'Objetivo', 'Resultado'], [
    ['Sprint 1', '19 – 30 oct.', 'Checklist alineado con la norma y base del sistema', '[[PENDIENTE: puntos terminados]]'],
    ['Sprint 2', '3 – 14 nov.', 'Evaluación completa, checklist v2 en la aplicación, estadísticas y datos de prueba', 'Funcionalidad terminada el 2 de noviembre'],
    ['Sprint 3', '15 – 22 nov.', 'Pruebas, despliegue, documentación y exposición', 'En curso'],
  ], [1.2, 1.5, 4.2, 2.4]),
  SP(),
  P('**Retrospectiva:** [[PENDIENTE: qué funcionó, qué no y qué se cambió]].'),
);

add(
  H1('10. Pantallas del sistema'),
  P('El diseño usa un menú lateral con las opciones según el rol, se adapta a celulares y tabletas y sigue una misma línea gráfica. [[PENDIENTE: reemplazar por capturas de la versión final y agregar la pantalla de Estadísticas]].'),
  FIG(path.join(IMG_M2, 'mockup-1-login.jpg'), 'Figura 4. Inicio de sesión.', 420),
  FIG(path.join(IMG_M2, 'mockup-2-tablero.jpg'), 'Figura 5. Tablero de indicadores.'),
  FIG(path.join(IMG_M2, 'mockup-3-finca.jpg'), 'Figura 6. Detalle de la finca.'),
  FIG(path.join(IMG_M2, 'mockup-4-evaluacion.jpg'), 'Figura 7. Diligenciamiento por secciones.'),
  FIG(path.join(IMG_M2, 'mockup-5-resultados.jpg'), 'Figura 8. Resultados y diagnóstico.'),
  FIG(path.join(IMG_M2, 'mockup-6-parametrizacion.jpg'), 'Figura 9. Parametrización del checklist.'),
);

const norm = E.cumpl.filter((c) => !c.ref);
add(
  H1('11. Resultados estadísticos'),
  P('El módulo **Estadísticas** (menú lateral; `GET /api/reportes/estadisticas`) analiza las evaluaciones con resultado y acepta filtros por especie, municipio y fechas. Calcula estadística descriptiva del puntaje total y por dimensión (media, mediana, desviación estándar muestral, mínimo, máximo y coeficiente de variación), distribución por nivel, histograma, cumplimiento por indicador y por libertad, alertas críticas, comparación por tipo de productor y sistema productivo, y la correlación de Pearson entre el tamaño del inventario y el puntaje.'),
  P('Los resultados siguientes corresponden a los **datos de demostración** (sección 6.2): 12 evaluaciones de 8 fincas entre el 12 de agosto y el 30 de octubre de 2026. Ilustran el funcionamiento del módulo; no representan la situación real de las granjas cunícolas del país.'),
  H2('11.1 Puntaje total'),
  T(['n', 'Media', 'Mediana', 'Desv. estándar', 'Mínimo', 'Máximo', 'CV'], [[tot.n, coma(tot.media), coma(tot.mediana), coma(tot.desviacion), coma(tot.minimo), coma(tot.maximo), `${coma(tot.cv)} %`]], [1, 1.3, 1.3, 1.6, 1.3, 1.3, 1.2]),
  SP(),
  FIG(path.join(IMG, 'g4-histograma.png'), 'Figura 10. Distribución del puntaje total.', 560),
  H2('11.2 Por dimensión'),
  T(['Dimensión', 'Media', 'Mediana', 'Desv. est.', 'Mín.', 'Máx.'], E.dims.map((x) => [x.nombre, coma(x.media), coma(x.mediana), coma(x.desviacion), coma(x.minimo), coma(x.maximo)]), [3.4, 1.1, 1.1, 1.1, 1, 1]),
  SP(),
  FIG(path.join(IMG, 'g1-dimensiones.png'), 'Figura 11. Puntaje promedio por dimensión.', 560),
  H2('11.3 Por nivel y por libertad'),
  T(['Nivel', 'Evaluaciones', '%'], E.niveles.map((x) => [x.nv, x.c, `${coma(Math.round((x.c * 1000) / 12) / 10)} %`]), [4, 2.5, 2.5]),
  SP(),
  T(['Libertad (numeral 6)', 'Media'], E.libertades.map((x, i) => [libertades[i], coma(x.media)]), [7, 2]),
  SP(),
  FIG(path.join(IMG, 'g2-libertades.png'), 'Figura 12. Puntaje promedio por libertad.', 560),
  H2('11.4 Cumplimiento por indicador'),
  P(`Cumplimiento promedio de los ${E.nNorm} indicadores normativos: **${coma(Math.round(E.cumplProm * 10) / 10)} %**. Un indicador se considera cumplido si su puntaje normalizado es de 50 % o más.`),
  T(['Código', 'Indicador', 'Numeral', '% cumple'], norm.slice(0, 10).map((c) => [c.codigo, c.enunciado, c.numeral, `${coma(c.pct)} % (${c.ok}/${c.ev})`]), [0.9, 5.6, 1.4, 1.6]),
  SP(),
  FIG(path.join(IMG, 'g5-indicadores.png'), 'Figura 13. Indicadores con menor cumplimiento.', 560),
  H2('11.5 Alertas críticas, grupos y correlación'),
  P(`${E.conAlertas} de 12 evaluaciones (${coma(Math.round((E.conAlertas * 1000) / 12) / 10)} %) tienen al menos una alerta crítica. La correlación entre el número de animales y el puntaje es **r = ${coma(E.r)}** (nula): el tamaño de la granja no determina su nivel de bienestar.`),
  T(['Tipo de productor', 'n', 'Media'], E.tipos.map((x) => [x.k, x.n, coma(x.media)]), [5, 2, 2]),
  SP(),
  H2('11.6 Interpretación'),
  B(`El puntaje promedio (${coma(tot.media)}) cae en el nivel Aceptable con una dispersión alta (CV ${coma(tot.cv)} %): conviven granjas excelentes y deficientes, por lo que el plan de mejora debe ser por finca.`),
  B('La dimensión más débil es Comportamiento (66,5): enriquecimiento ambiental y agrupación por fase productiva son los puntos a reforzar.'),
  B('Dos evaluaciones con puntaje alto (94,5 y 88,7) quedaron limitadas a Aceptable por una alerta crítica (nidal sin higiene y jaulas donde los conejos no pueden echarse). La regla hace visible que un incumplimiento grave pesa más que el promedio.'),
  B('Los indicadores nuevos de la versión 2 (bebederos a la sombra, tiempos de retiro, mantenimiento de jaulas, limpieza entre lotes) están entre los de menor cumplimiento: son exigencias de la norma que el checklist anterior no medía.'),
);

const autos = [
  ['Motor de puntaje', 'Puntuación por tipo de respuesta (Sí/No, única, múltiple, escala, numérica, texto, evidencia)', '5', 'HU-13'],
  ['Motor de puntaje', 'Promedio ponderado, "No aplica", umbrales de nivel y alerta crítica', '4', 'HU-13, HU-14'],
  ['Referencias técnicas', 'Valor de referencia no afecta el puntaje; jaula < 60 cm es incumplimiento con numeral', '2', 'HU-02, HU-03'],
  ['Checklist v2', '60 indicadores, códigos únicos, v1 intacta, 60 cm, referencias técnicas, I10, críticos, numerales, puntajes válidos', '9', 'HU-01 a HU-03'],
  ['Estadística', 'Media, mediana, desviación, resumen, Pearson, histograma, porcentaje', '6', 'HU-25'],
  ['Anclaje a la norma', '69 requisitos, normalización de numerales, recuperación del texto y validación de citas', '5', 'HU-15'],
  ['Control de la IA', 'Solo se aceptan recomendaciones que citan numerales de los hallazgos', '2', 'HU-15'],
  ['Métricas de la IA', 'Aceptación, utilidad y control de anclaje', '3', 'HU-15, HU-25'],
  ['IA sobre fotos', 'Respuesta sugerida válida para la pregunta, sin "No aplica", anulación si la foto no es pertinente o no es de campo, numeral del indicador, confianza de medidas, códigos de fotos generales y prompt', '8', 'HU-15'],
  ['Métricas de fotos', 'Fotos analizadas, aplicadas, descartadas y tasa de aplicación', '1', 'HU-15, HU-25'],
];
const CASOS = [
  ['CP-01', 'HU-04', 'Inicio de sesión válido', 'Ingresa y ve el menú del rol'],
  ['CP-02', 'HU-04', 'Contraseña incorrecta', 'Mensaje de error; no ingresa'],
  ['CP-04', 'HU-05', 'Usuario inactivo', 'Acceso denegado'],
  ['CP-05', 'HU-05', 'Evaluador entra a Usuarios', 'Opción oculta y acceso bloqueado'],
  ['CP-06', 'HU-07', 'Finca sin municipio', 'No guarda; marca el campo'],
  ['CP-09', 'HU-09', 'Crear evaluación de conejos', 'Carga la v2 (60 indicadores)'],
  ['CP-10', 'HU-01', 'Evaluación hecha con v1', 'Conserva la v1'],
  ['CP-11', 'HU-02', 'Jaula a 45 cm', 'Incumplimiento con numeral 8 f'],
  ['CP-12', 'HU-03', 'Densidad 25 conejos/m²', 'No baja el puntaje; aparece como referencia técnica'],
  ['CP-13', 'HU-10', 'Guardar y retomar', 'Abre en la última sección'],
  ['CP-14', 'HU-12', 'Finalizar con obligatorias vacías', 'Lista de faltantes; no finaliza'],
  ['CP-16', 'HU-13', 'Transporte "No aplica"', 'No cuenta en el puntaje'],
  ['CP-17', 'HU-14', 'Incumplir S13 con puntaje alto', 'Nivel máximo Aceptable y alerta'],
  ['CP-18', 'HU-15', 'Finalizar con clave de Gemini', 'Recomendaciones "IA" con numerales'],
  ['CP-19', 'HU-15', 'Finalizar sin clave de Gemini', 'Recomendaciones "Reglas"; no se bloquea'],
  ['CP-20', 'HU-16', 'Convertir recomendación en acción', 'Acción con responsable, prioridad y plazo'],
  ['CP-21', 'HU-19', 'Descargar PDF', 'Diagnóstico con numerales y recomendaciones'],
  ['CP-22', 'HU-19', 'Exportar CSV', 'Abre en Excel con tildes'],
  ['CP-23', 'HU-28', 'Filtrar por municipio y estado', 'Solo las que cumplen'],
  ['CP-24', 'HU-25', 'Abrir Estadísticas', `12 evaluaciones, media ${coma(tot.media)}`],
  ['CP-26', 'HU-17', 'Validar y cerrar', 'Cambia de estado y queda en auditoría'],
];
add(
  H1('12. Informe de pruebas'),
  H2('12.1 Estrategia'),
  T(['Nivel', 'Qué se prueba', 'Herramienta'], [
    ['Unitarias', 'Motor de puntajes, reglas de nivel y alertas, referencias técnicas, checklist v2 y estadística', 'Node.js test runner + ts-node (`npm test`)'],
    ['Compilación', 'Tipos y plantillas del backend y del frontend', '`nest build`, `ng build`'],
    ['Integración continua', 'Compilación y pruebas en cada push', 'GitHub Actions'],
    ['Funcionales', 'Casos derivados de los criterios de aceptación', 'Ejecución manual con los usuarios de prueba'],
  ], [1.8, 4.6, 3]),
  SP(),
  H2('12.2 Pruebas automáticas'),
  P(`Fecha de ejecución: ${PR.fecha}. Resultado de \`npm test\`: **${PR.automaticas}**. Compilación del backend: **${PR.buildBackend}**. Compilación del frontend: **${PR.buildFrontend}**.`),
  T(['Suite', 'Qué verifica', 'Pruebas', 'Historias'], autos, [2, 5, 1, 1.6]),
  SP(),
  H2('12.3 Casos funcionales'),
  P('La lista completa (26 casos) está en `docs/08-pruebas.md`. Principales:'),
  T(['ID', 'HU', 'Caso', 'Resultado esperado', 'Estado'], CASOS.map((c) => [...c, '[[ ]]']), [0.9, 0.9, 3, 3.6, 1]),
  SP(),
  P('**Defectos encontrados:** [[PENDIENTE]].'),
);

add(
  H1('13. Matriz de trazabilidad'),
  T(['Requerimiento', 'Historias', 'Pruebas'], [
    ['RF01–RF03', 'HU-04, HU-05', 'CP-01 a CP-05'],
    ['RF04', 'HU-06', 'Manual'],
    ['RF05–RF08', 'HU-07, HU-08', 'CP-06 a CP-08'],
    ['RF09–RF12', 'HU-01, HU-02, HU-03', '9 pruebas automáticas, CP-10 a CP-12'],
    ['RF13–RF18', 'HU-09, HU-10, HU-12', 'CP-09, CP-13, CP-14'],
    ['RF19', 'HU-11', 'Manual'],
    ['RF20–RF23', 'HU-13, HU-14', '11 pruebas automáticas, CP-15 a CP-17'],
    ['RF24–RF27', 'HU-15, HU-16', 'CP-18 a CP-20'],
    ['RF28–RF33', 'HU-18, HU-19, HU-21, HU-25, HU-28', '6 pruebas automáticas, CP-21 a CP-25'],
    ['RF34–RF36', 'HU-17, HU-22, HU-23', 'CP-26'],
    ['RF38, RF38*, RF40', 'HU-20, HU-22, HU-23', 'Manual'],
  ], [2.5, 3.5, 3.5]),
  SP(),
  P('La matriz requerimiento → archivo de código está en `docs/05-trazabilidad.md`.'),
);

add(
  H1('14. Manual de usuario'),
  H2('14.1 Ingreso'),
  P('Abrir la aplicación (en local, `http://localhost:4200`) e ingresar con correo y contraseña. El menú lateral muestra solo las opciones del rol. Usuarios de prueba: `admin@ica.test`, `evaluador@ica.test` y `consultor@ica.test` (contraseñas en el README).'),
  H2('14.2 Administrador'),
  ...N([
    '**Usuarios:** crear usuarios, asignar rol, activar o inactivar.',
    '**Parametrización:** editar dimensiones, criterios y preguntas (tipo, opciones, peso, obligatoria, crítica, numeral de la norma, referencia técnica). Una versión con evaluaciones se clona para editarla y luego se publica.',
    '**Catálogos:** municipios, tipos de productor, sistemas productivos y especies activas.',
    '**Validación:** revisar evaluaciones finalizadas, validarlas, devolverlas con observación o cerrarlas, y emitir el certificado si la finca cumple; al certificarla, la evaluación queda en estado Certificada.',
    '**Auditoría:** consultar quién hizo qué y cuándo.',
  ]),
  H2('14.3 Evaluador'),
  ...N([
    '**Registrar la finca:** datos generales, ubicación, especies e inventario.',
    '**Crear la evaluación:** desde la finca o el menú Evaluaciones; se carga el checklist vigente.',
    '**Diligenciar:** responder por secciones; cada pregunta muestra si es crítica, su numeral de la norma y si es referencia técnica. Agregar observaciones y evidencias; con el botón Foto se adjunta una imagen al indicador y "Analizar con IA" sugiere la respuesta, que el evaluador aplica o descarta. El avance se guarda solo cada 60 segundos y con el botón Guardar.',
    '**Finalizar:** el sistema lista las obligatorias faltantes; al completarlas calcula puntaje, nivel y diagnóstico y genera las recomendaciones.',
    '**Recomendaciones y plan de mejora:** revisar, editar y convertir en acciones con responsable, prioridad y plazo.',
    '**Reportes:** descargar el PDF o exportar a CSV; comparar visitas de una misma finca.',
  ]),
  H2('14.4 Consultor externo'),
  P('Consulta el tablero, las estadísticas, las evaluaciones validadas y los reportes. No puede modificar datos.'),
);

add(
  H1('15. Manual de instalación y despliegue'),
  H2('15.1 Ejecución local'),
  P('Requisitos: Node.js 22 o superior y npm.'),
  CODE([
    '# API (http://localhost:3000/api)',
    'cd backend',
    'cp .env.example .env',
    'npm install',
    'npm run start:dev',
    '',
    '# Web (http://localhost:4200), en otra terminal',
    'cd frontend',
    'npm install',
    'npm start',
    '',
    '# Pruebas',
    'cd backend && npm test',
  ]),
  SP(),
  H2('15.2 Variables de entorno (backend/.env)'),
  T(['Variable', 'Uso'], [
    ['DB_TYPE, DB_SQLITE_PATH, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME', 'SQLite en desarrollo o PostgreSQL / Cloud SQL'],
    ['JWT_SECRET, JWT_EXPIRES_IN', 'Firma y vencimiento de la sesión'],
    ['GEMINI_API_KEY, GEMINI_MODEL', 'IA de Google; sin clave se usan recomendaciones por reglas'],
    ['SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM', 'Correo; sin SMTP los correos se muestran en la consola'],
    ['UPLOAD_DIR', 'Carpeta de evidencias'],
    ['SEED_DEMO', 'Carga los datos de demostración (true por defecto)'],
    ['FRONTEND_URL, PORT, NODE_ENV', 'CORS, puerto y ambiente'],
  ], [4.5, 5]),
  SP(),
  H2('15.3 Despliegue en Google Cloud'),
  CODE(['gcloud builds submit --config cloudbuild.yaml --substitutions=_REGION=us-central1,_ENV=dev']),
  SP(),
  P('Prerrequisitos: Artifact Registry `ica-bienestar`, instancia Cloud SQL `ica-<env>`, bucket de evidencias y los secretos `ica-db-password`, `ica-jwt-secret` e `ica-gemini-key` en Secret Manager. **URL de la aplicación desplegada:** [[PENDIENTE]].'),
);

add(
  H1('16. Conclusiones, limitaciones y trabajo futuro'),
  H2('16.1 Conclusiones'),
  B('El análisis de la norma con apoyo de IA convirtió un documento escaneado en 69 requisitos verificables y en un checklist con respaldo legal, y mostró que varios valores de uso común no son exigencias de la norma colombiana.'),
  B('Un checklist parametrizable y versionado es la decisión de diseño que mejor responde a la norma, porque el ICA todavía debe publicar su metodología de indicadores (art. 4).'),
  B('Anclar las recomendaciones de Gemini al texto de la norma y verificar el numeral que citan convierte a la IA en un apoyo controlado: el evaluador recibe recomendaciones que puede rastrear hasta la Resolución 205, y el sistema descarta las que no tienen respaldo.'),
  B('El análisis de fotos lleva la IA al momento de la visita: el evaluador obtiene una segunda mirada sobre la evidencia, validada contra las opciones de la pregunta y la norma, sin que la IA cambie ninguna respuesta por su cuenta.'),
  B('Usar la IA como apoyo, con revisión del evaluador, modelos de respaldo y recomendaciones por reglas, permite aprovecharla sin que la aplicación dependa de ella.'),
  B('El módulo estadístico convierte las evaluaciones en información para priorizar: dimensiones débiles, indicadores con menor cumplimiento y alertas críticas frecuentes.'),
  H2('16.2 Limitaciones'),
  B('Los valores de espacio, densidad, temperatura y destete son referencias técnicas hasta que el ICA publique valores oficiales.'),
  B('Los resultados estadísticos provienen de datos de demostración y no representan la población de granjas.'),
  B('La aplicación no se ha desplegado aún en el proyecto de Google Cloud del curso.'),
  B('Una foto muestra un momento y un ángulo: la IA no ve registros, olores ni el comportamiento a lo largo del día, por eso solo sugiere y el evaluador decide.'),
  B('La cuota gratuita de Gemini es diaria y por modelo; con muchas regeneraciones seguidas el sistema pasa a modelos más livianos o a las reglas.'),
  H2('16.3 Trabajo futuro'),
  B('Desplegar los ambientes dev y prod en Google Cloud con respaldos automáticos.'),
  B('Cargar los indicadores oficiales cuando el ICA publique su metodología, como versión 3.'),
  B('Habilitar la especie cuyes, que comparte el mismo manual.'),
  B('Aplicación móvil sin conexión para visitas en zonas rurales.'),
);

add(
  H1('17. Referencias'),
  B('Ministerio de Agricultura y Desarrollo Rural. Resolución 205 de 2022.'),
  B('Ministerio de Agricultura y Desarrollo Rural. Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes, MN-IDP-05, versión 1, 2022.'),
  B('Ministerio de Transporte e ICA. Resolución 20223040006915 de 2022.'),
  B('Congreso de la República de Colombia. Ley 1774 de 2016 y Ley 1581 de 2012.'),
  B('Valencia A., P. A. Requerimientos funcionales Aplicación ICA – Bienestar Animal (documento del curso).'),
  B('Schwaber, K. y Sutherland, J. La Guía de Scrum, 2020.'),
  B('Google. Documentación de la API de Gemini y de Google Cloud.'),
  H1('Anexos'),
  P('**Anexo A. Repositorio Git:** https://github.com/Esteban1532/ica-bienestar-conejos (privado; acceso para la docente). Flujo de ramas: `main` para versiones entregadas, `develop` para integración y `feature/*` para cada funcionalidad; las versiones se marcan con etiquetas (`v0.1.0`).'),
  P('**Anexo B. Análisis de la norma:** `docs/entrega-momento-2/Analisis de la norma con IA - Conejos.xlsx`.'),
  P('**Anexo C. Documentación técnica:** carpeta `docs/` (arquitectura, UML, base de datos, interfaz, trazabilidad, checklist v2, estadísticas y pruebas).'),
  P('**Anexo D. Exposición:** [[PENDIENTE: enlace a las diapositivas]].'),
);

// ---------------------------------------------------------------- documento
const doc = new Document({
  creator: 'Grupo Conejos',
  title: 'Aplicación ICA de Bienestar Animal — Entrega final',
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 32, bold: true, color: ACCENT, font: FONT }, paragraph: { spacing: { before: 240, after: 200 }, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 25, bold: true, color: ACCENT, font: FONT }, paragraph: { spacing: { before: 220, after: 120 }, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      ...NUMS.map((reference) => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] })),
    ],
  },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, font: FONT })] })] }) },
    children: C,
  }],
});
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(SALIDA, buf);
  console.log(`Documento generado: ${SALIDA}`);
});
