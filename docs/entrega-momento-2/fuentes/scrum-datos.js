// Product backlog y Sprint 1 del proyecto (Scrum).
// Historias: [id, épica, historia, criterios de aceptación, prioridad, puntos, sprint]

module.exports.epicas = [
  ['E1', 'Seguridad y usuarios', 'RF01–RF04'],
  ['E2', 'Gestión de fincas', 'RF05–RF08'],
  ['E3', 'Parametrización de la especie', 'RF09–RF12'],
  ['E4', 'Evaluación en campo', 'RF13–RF19'],
  ['E5', 'Diagnóstico y resultados', 'RF20–RF23, RF36'],
  ['E6', 'Recomendaciones con IA y plan de mejora', 'RF24–RF27'],
  ['E7', 'Reportes y consultas', 'RF28–RF33, RF38'],
  ['E8', 'Administración y trazabilidad', 'RF34, RF35, RF38, RF40'],
  ['E9', 'Infraestructura en Google Cloud', 'RNF02, RNFG01–RNFG07'],
];

module.exports.historias = [
  ['HU-01', 'E3', 'Como administrador quiero ajustar la lista de chequeo de conejos al Manual MN-IDP-05 para que la evaluación tenga respaldo normativo.', 'Se crea la versión 2 del checklist con los 22 indicadores nuevos y los 17 ajustes del análisis de la norma. Cada pregunta indica su numeral de la norma.', 'Alta', 8, 'Sprint 1'],
  ['HU-02', 'E3', 'Como administrador quiero registrar la altura de las jaulas con un mínimo de 60 cm para verificar el numeral 8 f del manual.', 'Pregunta numérica con mínimo de 60 cm; un valor menor aparece como incumplimiento.', 'Alta', 2, 'Sprint 1'],
  ['HU-03', 'E3', 'Como administrador quiero marcar los valores técnicos sin respaldo normativo (densidad, temperatura, destete) como referencia para no penalizar sin base legal.', 'Las preguntas I1, I2, I6, I10, S4, S5 y M3 muestran "Referencia técnica" y pueden quedar con peso 0.', 'Alta', 3, 'Sprint 1'],
  ['HU-04', 'E1', 'Como usuario quiero iniciar sesión con correo y contraseña para acceder según mi rol.', 'Contraseña cifrada; sesión con vencimiento; mensaje claro si las credenciales fallan.', 'Alta', 3, 'Sprint 1'],
  ['HU-05', 'E1', 'Como administrador quiero crear, editar, activar e inactivar usuarios y asignarles un rol para controlar el acceso.', 'Un usuario inactivo no puede ingresar; cada cambio queda en auditoría.', 'Alta', 3, 'Sprint 1'],
  ['HU-06', 'E1', 'Como usuario quiero recuperar mi contraseña por correo para no perder el acceso.', 'Enlace válido por 1 hora; no revela si el correo existe.', 'Media', 3, 'Sprint 2'],
  ['HU-07', 'E2', 'Como evaluador quiero registrar una finca con su ubicación (departamento, municipio, vereda y coordenadas) para identificar el predio.', 'Campos obligatorios validados; municipio filtrado por departamento.', 'Alta', 5, 'Sprint 1'],
  ['HU-08', 'E2', 'Como evaluador quiero registrar las especies y el inventario por categoría y edad para conocer la población de la finca.', 'Inventario por especie y categoría con cantidad; total visible.', 'Alta', 3, 'Sprint 1'],
  ['HU-09', 'E4', 'Como evaluador quiero crear una evaluación para una finca y especie y que se cargue sola la lista de chequeo vigente.', 'Solo especies activas y asociadas a la finca; la evaluación guarda la versión usada.', 'Alta', 3, 'Sprint 1'],
  ['HU-10', 'E4', 'Como evaluador quiero diligenciar la evaluación por secciones y guardar el avance para continuar después.', 'Guardado con fecha y hora; al volver se abre en la última sección.', 'Alta', 8, 'Sprint 2'],
  ['HU-11', 'E4', 'Como evaluador quiero adjuntar fotos, documentos o videos como evidencia de una pregunta.', 'Formatos y tamaño máximo validados; descarga solo con sesión.', 'Media', 5, 'Sprint 2'],
  ['HU-12', 'E4', 'Como evaluador quiero que el sistema me impida finalizar si faltan preguntas obligatorias.', 'Lista de faltantes con enlace a cada pregunta.', 'Alta', 3, 'Sprint 2'],
  ['HU-13', 'E5', 'Como evaluador quiero que el sistema calcule el puntaje por dimensión y total según los pesos definidos.', 'Promedio ponderado; "No aplica" excluido; pruebas automáticas del cálculo.', 'Alta', 5, 'Sprint 2'],
  ['HU-14', 'E5', 'Como evaluador quiero ver el nivel de bienestar, las fortalezas, los incumplimientos y las alertas críticas.', 'Niveles definidos; una alerta crítica limita el nivel a Aceptable.', 'Alta', 5, 'Sprint 2'],
  ['HU-15', 'E6', 'Como evaluador quiero recibir recomendaciones generadas con IA a partir de los hallazgos.', 'Si la IA no responde se usan recomendaciones por reglas; se indica el origen.', 'Media', 5, 'Sprint 3'],
  ['HU-16', 'E6', 'Como evaluador quiero editar las recomendaciones y convertirlas en acciones con responsable, prioridad y plazo.', 'Las editadas quedan como revisadas; el plan de mejora se ve en resultados.', 'Media', 5, 'Sprint 3'],
  ['HU-17', 'E5', 'Como administrador quiero validar, devolver con observación o cerrar una evaluación.', 'Flujo de estados Borrador → En proceso → Finalizada → Validada → Cerrada.', 'Alta', 3, 'Sprint 3'],
  ['HU-18', 'E7', 'Como consultor quiero ver un tablero con indicadores por finca, especie, municipio y periodo.', 'Filtros por especie, municipio y fechas.', 'Media', 5, 'Sprint 3'],
  ['HU-19', 'E7', 'Como evaluador quiero descargar el reporte PDF y exportar los datos a Excel/CSV.', 'PDF con resumen, diagnóstico y recomendaciones; CSV abre bien en Excel.', 'Media', 3, 'Sprint 3'],
  ['HU-20', 'E7', 'Como administrador quiero emitir un certificado y enviarlo por correo si la finca cumple.', 'Solo evaluaciones validadas, con puntaje mínimo y sin alertas críticas.', 'Baja', 3, 'Sprint 4'],
  ['HU-21', 'E7', 'Como evaluador quiero consultar el historial de una finca y comparar sus evaluaciones.', 'Comparación por dimensión con variación entre visitas.', 'Media', 3, 'Sprint 3'],
  ['HU-22', 'E8', 'Como administrador quiero administrar catálogos y activar o desactivar especies.', 'Municipios, tipos de productor y sistemas productivos editables.', 'Media', 3, 'Sprint 4'],
  ['HU-23', 'E8', 'Como administrador quiero consultar la bitácora de auditoría y recibir notificaciones.', 'Registro de quién, qué y cuándo; aviso de evaluaciones pendientes.', 'Media', 3, 'Sprint 4'],
  ['HU-24', 'E9', 'Como equipo queremos desplegar la aplicación en Google Cloud (Cloud Run, Cloud SQL y Cloud Storage) con ambientes separados.', 'Ambientes dev y prod funcionando; credenciales en Secret Manager; respaldos activos.', 'Alta', 8, 'Sprint 4'],
];

module.exports.sprint1 = {
  objetivo: 'Tener la lista de chequeo de conejos alineada con la Resolución 205 de 2022 y la base del sistema funcionando: acceso por roles, registro de fincas e inicio de evaluaciones con el checklist vigente.',
  fechas: 'Del lunes 19 al viernes 30 de octubre de 2026 (2 semanas).',
  historias: ['HU-01', 'HU-02', 'HU-03', 'HU-04', 'HU-05', 'HU-07', 'HU-08', 'HU-09'],
  tareas: [
    ['HU-01', 'Validar en grupo las 69 filas del análisis de la norma (columna "Validado por el grupo")', 4],
    ['HU-01', 'Redactar las preguntas nuevas y ajustadas con su numeral de la norma', 6],
    ['HU-01', 'Cargar la versión 2 del checklist desde la pantalla de Parametrización y publicarla', 4],
    ['HU-02', 'Agregar la pregunta de altura de jaulas (numérica, mínimo 60 cm)', 1],
    ['HU-03', 'Agregar la marca "Referencia técnica" a las preguntas sin respaldo normativo', 3],
    ['HU-04', 'Probar inicio de sesión, vencimiento de la sesión y mensajes de error', 3],
    ['HU-05', 'Probar la gestión de usuarios y los permisos de cada rol', 3],
    ['HU-07', 'Revisar el formulario de finca y completar el catálogo de municipios del grupo', 4],
    ['HU-08', 'Revisar el registro del inventario por categoría y edad', 2],
    ['HU-09', 'Probar la creación de evaluaciones con la versión 2 del checklist', 3],
    ['Todas', 'Pruebas con datos de una granja real o de práctica', 6],
    ['Todas', 'Actualizar la documentación y preparar la demostración del Sprint Review', 4],
  ],
  definicionTerminado: [
    'El código está en la rama develop del repositorio, revisado por otro integrante.',
    'Cumple los criterios de aceptación de la historia.',
    'Las pruebas automáticas pasan y se probó manualmente en la aplicación.',
    'La documentación del proyecto está actualizada.',
  ],
  eventos: [
    ['Sprint Planning', 'Lunes 19 de octubre', 'Seleccionar historias y dividirlas en tareas.'],
    ['Daily Scrum', 'Todos los días, 15 minutos', 'Qué hice, qué haré y qué me bloquea.'],
    ['Sprint Review', 'Viernes 30 de octubre', 'Demostración del checklist versión 2 a la docente.'],
    ['Retrospectiva', 'Viernes 30 de octubre', 'Qué mejorar para el Sprint 2.'],
  ],
};
