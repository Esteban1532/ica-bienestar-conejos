// Genera "Documento de proyecto - Momento 2 - Conejos.docx".
// Uso: node generar-documento.js <ruta-node_modules> <archivo-salida>
const fs = require('fs');
const path = require('path');
const d = require(path.join(process.argv[2], 'docx'));
const { epicas, historias, sprint1 } = require('./scrum-datos');
const { requisitos } = require('./analisis-norma-datos');
const IMG = path.join(__dirname, '..', 'imagenes');

const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType,
  BorderStyle, ImageRun, PageBreak, PageOrientation, LevelFormat, Footer, PageNumber, TableOfContents,
} = d;

const LETRA = 'Arial';
const ANCHO = 9360; // 6,5 in en DXA (carta, márgenes de 1 in)
const borde = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const bordes = { top: borde, bottom: borde, left: borde, right: borde };

const p = (texto, opts = {}) =>
  new Paragraph({
    keepNext: !!opts.junto,
    spacing: { after: 120, line: 300 },
    alignment: opts.centro ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
    children: [].concat(texto).map((t) => (typeof t === 'string' ? new TextRun({ text: t, bold: opts.negrita, size: opts.tam }) : t)),
  });
const b = (t) => new TextRun({ text: t, bold: true });
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const vineta = (t) => new Paragraph({ numbering: { reference: 'vinetas', level: 0 }, spacing: { after: 60 }, children: [].concat(t).map((x) => (typeof x === 'string' ? new TextRun(x) : x)) });
const salto = () => new Paragraph({ children: [new PageBreak()] });
const leyenda = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 240 }, children: [new TextRun({ text: t, italics: true, size: 18 })] });

function tabla(encabezados, filas, anchos, total = ANCHO) {
  const celda = (texto, negrita, w) =>
    new TableCell({
      borders: bordes,
      width: { size: w, type: WidthType.DXA },
      margins: { top: 60, bottom: 60, left: 90, right: 90 },
      children: String(texto).split('\n').map((linea) => new Paragraph({ children: [new TextRun({ text: linea, bold: negrita, size: 18 })] })),
    });
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: anchos,
    rows: [
      new TableRow({ tableHeader: true, children: encabezados.map((e, i) => celda(e, true, anchos[i])) }),
      ...filas.map((f) => new TableRow({ children: f.map((v, i) => celda(v, false, anchos[i])) })),
    ],
  });
}

function imagen(archivo, anchoPx, tipo) {
  const buf = fs.readFileSync(path.join(IMG, archivo));
  let w, h;
  if (tipo === 'png') { w = buf.readUInt32BE(16); h = buf.readUInt32BE(20); } else { [w, h] = [800, archivo.includes('login') ? 500 : 600]; }
  if (tipo === 'jpg') {
    // lee dimensiones reales del JPEG (marcador SOF)
    for (let i = 2; i < buf.length; ) {
      const m = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; }
      i += 2 + len;
    }
  }
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    keepNext: true,
    children: [new ImageRun({ type: tipo, data: buf, transformation: { width: anchoPx, height: Math.round((anchoPx * h) / w) } })],
  });
}

// ------------------------------------------------------------------ Contenido
const RF = [
  ['RF01', 'Gestión de autenticación', 'Inicio de sesión con credenciales seguras.', 'Debe'],
  ['RF02', 'Gestión de roles', 'Roles administrador, evaluador y consultor externo.', 'Debe'],
  ['RF03', 'Registro de usuarios', 'Crear, editar, activar e inactivar usuarios.', 'Debe'],
  ['RF04', 'Recuperación de acceso', 'Recuperación de contraseña por correo electrónico.', 'Debería'],
  ['RF05', 'Gestión de fincas', 'Registrar, consultar, editar y eliminar fincas.', 'Debe'],
  ['RF06', 'Ubicación de la finca', 'Departamento, municipio, vereda, dirección y coordenadas opcionales.', 'Debe'],
  ['RF07', 'Especies de la finca', 'Asociar una o varias especies a una finca.', 'Debe'],
  ['RF08', 'Inventario animal', 'Número de animales por especie, categoría y grupo etario.', 'Debe'],
  ['RF09', 'Parametrización de especies', 'Listas de verificación diferenciadas por especie (conejos).', 'Debe'],
  ['RF10', 'Criterios de evaluación', 'Criterios, subcriterios, indicadores y preguntas por especie.', 'Debe'],
  ['RF11', 'Ponderaciones', 'Pesos para dimensiones, criterios e indicadores.', 'Debe'],
  ['RF12', 'Tipos de respuesta', 'Sí/no, única, múltiple, escala, numérica, texto y evidencia.', 'Debe'],
  ['RF13', 'Creación de evaluación', 'Evaluación asociada a una finca y una especie.', 'Debe'],
  ['RF14', 'Checklist por especie', 'Carga automática de la lista de chequeo de la especie.', 'Debe'],
  ['RF15', 'Registro secuencial', 'Diligenciamiento por etapas o secciones.', 'Debe'],
  ['RF16', 'Guardado parcial', 'Guardar y continuar después, con fecha y hora.', 'Debe'],
  ['RF17', 'Validación de obligatorios', 'No finalizar con campos obligatorios vacíos.', 'Debe'],
  ['RF18', 'Observaciones', 'Observaciones por pregunta, criterio o evaluación.', 'Debería'],
  ['RF19', 'Carga de evidencias', 'Fotos, documentos o videos cortos.', 'Debería'],
  ['RF20', 'Cálculo de puntajes', 'Puntajes parciales y totales automáticos.', 'Debe'],
  ['RF21', 'Nivel de bienestar', 'Clasificación del resultado en niveles.', 'Debe'],
  ['RF22', 'Diagnóstico', 'Fortalezas, incumplimientos, alertas y oportunidades de mejora.', 'Debe'],
  ['RF23', 'Hallazgos críticos', 'Resaltar los aspectos de mayor riesgo.', 'Debe'],
  ['RF24', 'Recomendaciones con IA', 'Consumo de una API de IA para recomendar.', 'Debería'],
  ['RF25', 'Recomendaciones contextualizadas', 'Según especie, sistema productivo y resultados.', 'Debería'],
  ['RF26', 'Edición de recomendaciones', 'El evaluador revisa y ajusta las recomendaciones.', 'Debería'],
  ['RF27', 'Plan de mejora', 'Acciones con responsable, prioridad y plazo.', 'Debería'],
  ['RF28', 'Historial', 'Evaluaciones por finca y por especie.', 'Debe'],
  ['RF29', 'Comparación', 'Comparar evaluaciones de una misma finca.', 'Podría'],
  ['RF30', 'Tablero de indicadores', 'Indicadores por finca, especie, zona y periodo.', 'Debería'],
  ['RF31', 'Reporte PDF', 'Resumen, diagnóstico y recomendaciones.', 'Debería'],
  ['RF32', 'Exportación de datos', 'Exportar a Excel o CSV.', 'Podría'],
  ['RF33', 'Búsqueda y filtrado', 'Fincas, evaluaciones y resultados.', 'Debe'],
  ['RF34', 'Trazabilidad', 'Auditoría de creación, modificación y cierre.', 'Debe'],
  ['RF35', 'Catálogos', 'Especies, municipios, tipos de productor y sistemas productivos.', 'Debe'],
  ['RF36', 'Estados de evaluación', 'Borrador, en proceso, finalizada, validada y cerrada.', 'Debe'],
  ['RF38', 'Certificación', 'Certificado por correo si la finca cumple.', 'Podría'],
  ['RF38*', 'Módulo multi-especie', 'Activar o desactivar especies.', 'Debería'],
  ['RF40', 'Notificaciones', 'Avisos por correo o en la plataforma.', 'Podría'],
];
const RNF = [
  ['RNF01', 'Arquitectura web', 'Frontend en Angular.'],
  ['RNF02', 'Nube', 'Despliegue en Google Cloud.'],
  ['RNF03', 'Escalabilidad', 'Crecer en especies, usuarios y fincas sin rediseño.'],
  ['RNF04', 'Disponibilidad', 'Al menos 99 % del tiempo.'],
  ['RNF05 – RNF07', 'Seguridad', 'Credenciales cifradas, sesión con token, cifrado de datos y acceso por rol.'],
  ['RNF08', 'Trazabilidad', 'Bitácora de acciones críticas.'],
  ['RNF09 – RNF10', 'Rendimiento', 'Pantallas en menos de 3 s y cálculo en menos de 5 s.'],
  ['RNF11', 'Evidencias', 'Archivos seguros y persistentes en la nube.'],
  ['RNF12 – RNF14', 'Usabilidad', 'Interfaz intuitiva, responsiva y accesible.'],
  ['RNF15 – RNF16', 'Mantenibilidad', 'Código modular y componentes reutilizables.'],
  ['RNF17, RNF28', 'Parametrización', 'Checklist configurable y versionado.'],
  ['RNF18', 'Interoperabilidad', 'Integración con IA y almacenamiento en nube.'],
  ['RNF19 – RNF24', 'Operación', 'Navegadores modernos, respaldos, validación de datos, monitoreo, integración continua y ambientes.'],
  ['RNF25 – RNF26', 'IA confiable', 'La IA es apoyo a la decisión; si falla, el sistema sigue operando.'],
  ['RNF27', 'Datos personales', 'Tratamiento conforme a la Ley 1581 de 2012.'],
  ['RNF29 – RNF30', 'Consistencia y crecimiento', 'Línea gráfica homogénea y nuevas especies sin afectar lo construido.'],
  ['RNFG01 – RNFG07', 'Google Cloud', 'Cloud Run, Cloud Storage, Cloud SQL, IA en la nube, monitoreo, Secret Manager y ambientes separados.'],
];
const CLASES = [
  ['Usuario / Rol', 'Personas que usan el sistema y su perfil de acceso (administrador, evaluador o consultor).'],
  ['Finca / InventarioAnimal', 'Predio evaluado, su ubicación y la cantidad de animales por categoría.'],
  ['Especie / CatalogoItem', 'Especies habilitadas y listas de valores (municipios, tipos de productor, sistemas productivos).'],
  ['Checklist / Dimension / Criterio / Pregunta', 'Lista de chequeo versionada por especie. La pregunta es el indicador e incluye tipo de respuesta, peso, obligatoriedad y si es crítica.'],
  ['Evaluacion / Respuesta / Evidencia', 'Visita a una finca: respuestas, puntajes, observaciones y archivos adjuntos. Guarda la versión del checklist usada.'],
  ['Recomendacion / AccionMejora', 'Recomendaciones (IA, reglas o manuales) y acciones del plan de mejora.'],
  ['Certificado', 'Certificado emitido cuando la finca cumple el puntaje mínimo y no tiene alertas críticas.'],
  ['Auditoria / Notificacion', 'Bitácora de acciones y avisos a los usuarios.'],
  ['MotorPuntaje / ServicioIA', 'Servicios que calculan el puntaje y el diagnóstico y que consultan la IA.'],
];
const MOCKUPS = [
  ['mockup-1-login.jpg', 'Inicio de sesión', 'Acceso con correo y contraseña y enlace para recuperar la contraseña (RF01, RF04).'],
  ['mockup-2-tablero.jpg', 'Tablero de indicadores', 'Filtros por especie, municipio y fechas; totales y puntaje promedio por dimensión (RF30).'],
  ['mockup-3-finca.jpg', 'Detalle de la finca', 'Datos generales, ubicación con enlace al mapa, inventario por categoría e historial de evaluaciones (RF05–RF08, RF28).'],
  ['mockup-4-evaluacion.jpg', 'Diligenciamiento por secciones', 'Pasos por dimensión con progreso, preguntas obligatorias y críticas, observaciones y guardado de avance (RF13–RF19).'],
  ['mockup-5-resultados.jpg', 'Resultados y diagnóstico', 'Puntaje total, nivel, puntaje por dimensión, alertas críticas y pestañas de recomendaciones y plan de mejora (RF20–RF27).'],
  ['mockup-6-parametrizacion.jpg', 'Parametrización del checklist', 'Edición de dimensiones, criterios, preguntas y pesos, con versiones de la lista de chequeo (RF09–RF12).'],
];

const agregar = requisitos.filter((r) => r[11] === 'Agregar').length;
const ajustar = requisitos.filter((r) => r[11] === 'Ajustar').length;
const mantener = requisitos.filter((r) => r[11] === 'Mantener').length;
const puntosS1 = historias.filter((h) => h[6] === 'Sprint 1').reduce((a, h) => a + h[5], 0);
const horasS1 = sprint1.tareas.reduce((a, t) => a + t[2], 0);

const portada = [
  new Paragraph({ spacing: { before: 2400 } }),
  p('APLICACIÓN ICA DE BIENESTAR ANIMAL', { centro: true, negrita: true, tam: 32 }),
  p('Especie: conejos (Oryctolagus cuniculus)', { centro: true, tam: 26 }),
  new Paragraph({ spacing: { before: 600 } }),
  p('Documento de proyecto — Entrega del Momento 2', { centro: true, tam: 24 }),
  p('Requerimientos, diagrama de clases, análisis de la norma, product backlog, sprint y mockups', { centro: true }),
  new Paragraph({ spacing: { before: 1200 } }),
  p('Integrantes:', { centro: true, negrita: true }),
  p('Esteban Reinoso', { centro: true }),
  p('[Nombre del integrante 2]', { centro: true }),
  p('[Nombre del integrante 3]', { centro: true }),
  new Paragraph({ spacing: { before: 600 } }),
  p('Docente: PhD. Paola Andrea Valencia A.', { centro: true }),
  p('[Nombre del curso] — [Programa / Universidad]', { centro: true }),
  p('17 de octubre de 2026', { centro: true }),
  salto(),
];

const cuerpo = [
  new Paragraph({ children: [new TextRun({ text: 'Contenido', bold: true, size: 28 })] }),
  new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2' }),
  salto(),

  h1('1. Introducción'),
  p('Este documento presenta el avance del proyecto de la aplicación web del ICA para evaluar el bienestar animal en granjas. Nuestro grupo trabaja con la especie conejo. Aquí se recogen los requerimientos del sistema, el diagrama de clases, el análisis de la norma colombiana de bienestar animal para conejos hecho con apoyo de inteligencia artificial, el product backlog, el sprint que vamos a desarrollar y la proyección de las pantallas (mockups).'),
  p('El proyecto se desarrolla con el marco de trabajo Scrum. Además del diseño, el grupo construyó un prototipo funcional (Angular y NestJS) que sirve como base para los siguientes sprints; las pantallas de la sección 8 se tomaron de ese prototipo.'),

  h1('2. Objetivos'),
  h2('2.1 Objetivo general'),
  p('Desarrollar una aplicación web que permita evaluar las condiciones de bienestar animal en granjas de conejos, siguiendo la Resolución 205 de 2022, y que genere un diagnóstico, recomendaciones y un plan de mejora para cada finca.'),
  h2('2.2 Objetivos específicos'),
  vineta('Registrar las fincas con su ubicación, especies e inventario animal.'),
  vineta('Parametrizar una lista de chequeo para conejos basada en el Manual de condiciones de bienestar animal MN-IDP-05.'),
  vineta('Diligenciar evaluaciones por secciones y calcular automáticamente el puntaje y el nivel de bienestar.'),
  vineta('Generar recomendaciones con inteligencia artificial que el evaluador pueda revisar y convertir en un plan de mejora.'),
  vineta('Consultar históricos, tableros y reportes en PDF y Excel.'),

  h1('3. Alcance'),
  p('El sistema cubre el ciclo completo de una evaluación: registro de la finca, parametrización de la lista de chequeo, visita y diligenciamiento, cálculo de resultados, recomendaciones, validación por parte del administrador, reportes y certificación. Tiene tres roles: administrador, evaluador y consultor externo. La solución se desplegará en Google Cloud.'),
  p('Queda fuera del alcance de este momento la integración con los sistemas del ICA y la metodología oficial de indicadores, que según el artículo 4 de la Resolución 205 de 2022 debe publicar el ICA.'),

  h1('4. Requerimientos'),
  h2('4.1 Actores'),
  tabla(['Actor', 'Descripción'], [
    ['Administrador', 'Gestiona usuarios, catálogos y la parametrización de la lista de chequeo. Valida, devuelve o cierra evaluaciones y emite certificados.'],
    ['Evaluador', 'Registra fincas, diligencia las evaluaciones en campo, adjunta evidencias y ajusta las recomendaciones.'],
    ['Consultor externo', 'Consulta resultados validados, tableros y reportes. Solo lectura.'],
  ], [2200, 7160]),
  p(''),
  h2('4.2 Requerimientos funcionales'),
  p('La prioridad se expresa con el método MoSCoW (Debe, Debería, Podría). El documento original no incluye RF37 ni RF39 y numera dos requerimientos como RF38; aquí el segundo se marca como RF38*.'),
  tabla(['ID', 'Requerimiento', 'Descripción', 'Prioridad'], RF, [900, 2600, 4660, 1200]),
  p(''),
  h2('4.3 Requerimientos no funcionales'),
  tabla(['ID', 'Categoría', 'Descripción'], RNF, [1900, 2000, 5460]),

  salto(),
  h1('5. Análisis de la norma con apoyo de IA'),
  p(['La norma que aplica a nuestra especie es la ', b('Resolución 205 del 8 de julio de 2022'), ' del Ministerio de Agricultura y Desarrollo Rural, que adopta el ', b('Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes (MN-IDP-05)'), '. El ICA hace la inspección, vigilancia y control, y el plazo de 36 meses para cumplirla terminó en julio de 2025.']),
  p('El análisis completo está en el archivo de Excel "Analisis de la norma con IA - Conejos.xlsx". Para hacerlo, el texto oficial (un PDF escaneado) se pasó a texto con OCR. Luego un asistente de IA lo dividió en requisitos, los clasificó por libertad del animal, tipo y si se pueden verificar en una visita, y los comparó con los 38 indicadores de nuestra lista de chequeo. El grupo debe validar cada fila.'),
  p(`Se identificaron ${requisitos.length} requisitos: ${mantener} ya están cubiertos por la lista de chequeo, ${ajustar} requieren ajuste y ${agregar} necesitan un indicador nuevo. Los hallazgos principales son:`),
  vineta(['El único valor numérico obligatorio para conejos es la ', b('altura mínima de las jaulas: 60 cm sobre el suelo'), ' (numeral 8 f). La primera versión del checklist no lo evaluaba.']),
  vineta('La norma no fija el espacio por animal, la densidad, la temperatura, el fotoperiodo ni la edad de destete; deja los espacios mínimos a la metodología del ICA (numeral 8 r). Los valores que usamos para esos indicadores se presentarán como referencia técnica.'),
  vineta('Faltan indicadores sobre medicamentos con registro ICA y tiempos de retiro (numeral 13), plan de contingencia (16), bebederos a la sombra (9.1 d), alimento exclusivo para conejos (9.2 i), contacto con otras especies (8 s) y revisión diaria de jaulas (10 c).'),
  vineta('El manual se organiza en cinco libertades. La que más requisitos concentra es la 4, "libre de dolor, de lesión y de enfermedad".'),
  p('Estos cambios forman la historia HU-01 del Sprint 1: la versión 2 de la lista de chequeo.'),

  h1('6. Diagrama de clases'),
  p('El diagrama muestra las clases del dominio, sus atributos, sus métodos principales y sus relaciones. La lista de chequeo es una composición: Checklist, Dimension, Criterio y Pregunta. Cada Evaluacion queda ligada a la versión del checklist con la que se hizo, para que los cambios futuros en la parametrización no alteren las evaluaciones anteriores.'),
];

const diagrama = [
  h2('6.1 Diagrama'),
  imagen('diagrama-clases.png', 880, 'png'),
  leyenda('Figura 1. Diagrama de clases del sistema.'),
];

const despues = [
  h2('6.2 Descripción de las clases'),
  tabla(['Clase', 'Responsabilidad'], CLASES, [3200, 6160]),

  salto(),
  h1('7. Product backlog'),
  h2('7.1 Roles del equipo Scrum'),
  tabla(['Rol', 'Responsable'], [
    ['Product Owner', 'PhD. Paola Andrea Valencia A. (representa al ICA y define las prioridades)'],
    ['Scrum Master', '[Nombre del integrante]'],
    ['Equipo de desarrollo', 'Esteban Reinoso, [integrante 2], [integrante 3]'],
  ], [2600, 6760]),
  p(''),
  h2('7.2 Épicas'),
  tabla(['Épica', 'Nombre', 'Requerimientos'], epicas, [1000, 5000, 3360]),
  p(''),
  h2('7.3 Historias de usuario'),
  p('La estimación se hizo en puntos de historia con la serie de Fibonacci (1, 2, 3, 5, 8). La prioridad sigue el valor para el ICA y las dependencias técnicas.'),
  tabla(['ID', 'Épica', 'Historia de usuario', 'Criterios de aceptación', 'Prior.', 'Pts.', 'Sprint'],
    historias.map((h) => [h[0], h[1], h[2], h[3], h[4], String(h[5]), h[6].replace('Sprint ', '')]),
    [760, 620, 3200, 2900, 680, 500, 700]),
  p(''),
  p(`Total del backlog: ${historias.reduce((a, h) => a + h[5], 0)} puntos en ${historias.length} historias, repartidos en cuatro sprints de dos semanas.`),

  salto(),
  h1('8. Sprint a desarrollar: Sprint 1'),
  p([b('Objetivo del sprint: '), sprint1.objetivo]),
  p([b('Duración: '), sprint1.fechas]),
  p([b('Capacidad comprometida: '), `${puntosS1} puntos de historia, ${horasS1} horas estimadas de trabajo.`]),
  h2('8.1 Historias seleccionadas'),
  tabla(['ID', 'Historia', 'Puntos'], historias.filter((h) => h[6] === 'Sprint 1').map((h) => [h[0], h[2], String(h[5])]), [900, 7460, 1000]),
  p(''),
  h2('8.2 Tareas'),
  tabla(['Historia', 'Tarea', 'Horas', 'Responsable'], sprint1.tareas.map((t) => [t[0], t[1], String(t[2]), '']), [1100, 5860, 900, 1500]),
  p(''),
  h2('8.3 Definición de terminado'),
  ...sprint1.definicionTerminado.map((t) => vineta(t)),
  h2('8.4 Eventos del sprint'),
  tabla(['Evento', 'Cuándo', 'Propósito'], sprint1.eventos, [2000, 2700, 4660]),

  salto(),
  h1('9. Proyección de mockups'),
  p('Las siguientes pantallas muestran cómo se verá la aplicación. Se tomaron del prototipo funcional y sirven como referencia para los sprints. El diseño usa un menú lateral con las opciones según el rol, se adapta a celulares y tabletas y sigue una misma línea gráfica en todos los módulos.'),
  ...MOCKUPS.flatMap(([archivo, titulo, desc], i) => [
    h2(`9.${i + 1} ${titulo}`),
    p(desc, { junto: true }),
    imagen(archivo, 560, 'jpg'),
    leyenda(`Figura ${i + 2}. ${titulo}.`),
  ]),

  h1('10. Arquitectura y tecnologías'),
  tabla(['Componente', 'Tecnología'], [
    ['Frontend', 'Angular 22'],
    ['API (backend)', 'Node.js con NestJS 11 y TypeORM'],
    ['Base de datos', 'PostgreSQL en Cloud SQL (SQLite en desarrollo local)'],
    ['Archivos de evidencia', 'Google Cloud Storage'],
    ['Autenticación', 'JWT con contraseñas cifradas (bcrypt)'],
    ['Inteligencia artificial', 'API de Gemini de Google, con recomendaciones por reglas si no está disponible'],
    ['Despliegue', 'Cloud Run, Cloud Build y Secret Manager'],
    ['Control de versiones', 'Git con ramas main, develop y feature/*'],
  ], [3000, 6360]),

  h1('11. Referencias'),
  vineta('Ministerio de Agricultura y Desarrollo Rural. Resolución 205 de 2022, por la cual se adopta el Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes en el sector agropecuario.'),
  vineta('Ministerio de Agricultura y Desarrollo Rural. Manual de Condiciones de Bienestar Animal en la producción de conejos y/o cuyes en el sector agropecuario, MN-IDP-05, versión 1, junio de 2022.'),
  vineta('Congreso de la República de Colombia. Ley 1774 de 2016, artículo 3.'),
  vineta('Valencia A., P. A. Requerimientos funcionales Aplicación ICA – Bienestar Animal (documento del curso).'),
  vineta('Schwaber, K. y Sutherland, J. La Guía de Scrum, 2020.'),
];

const pie = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, font: LETRA })] })] });
const vertical = { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } };
const horizontal = { page: { size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } };

const doc = new Document({
  creator: 'Grupo Conejos',
  title: 'Documento de proyecto - Momento 2',
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: LETRA, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 28, bold: true, font: LETRA, color: '000000' }, paragraph: { spacing: { before: 360, after: 160 }, outlineLevel: 0, keepNext: true } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 24, bold: true, font: LETRA, color: '000000' }, paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1, keepNext: true } },
    ],
  },
  numbering: { config: [{ reference: 'vinetas', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }] },
  sections: [
    { properties: vertical, children: portada },
    { properties: vertical, footers: { default: pie }, children: cuerpo },
    { properties: horizontal, footers: { default: pie }, children: diagrama },
    { properties: vertical, footers: { default: pie }, children: despues },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(process.argv[3], buf);
  console.log('OK', process.argv[3], '| puntos S1:', puntosS1, '| horas S1:', horasS1, '| agregar/ajustar/mantener:', agregar, ajustar, mantener);
});
