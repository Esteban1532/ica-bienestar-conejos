# Informe de pruebas (HU-26)

## 1. Estrategia

| Nivel | Qué se prueba | Herramienta | Cómo se ejecuta |
|---|---|---|---|
| Unitarias | Motor de puntajes, clasificación, alertas críticas, referencias técnicas, mínimo normativo de 60 cm, integridad del checklist v2 y funciones estadísticas | Node.js test runner + ts-node | `cd backend && npm test` |
| Compilación | Tipos y plantillas de backend (NestJS) y frontend (Angular) | `nest build`, `ng build` | `npm run build` en cada carpeta |
| Integración continua | Compilación y pruebas en cada *push* | GitHub Actions (`.github/workflows/ci.yml`) | automático |
| Funcionales | Casos derivados de los criterios de aceptación de cada historia | Ejecución manual en la aplicación con los usuarios de prueba | sección 4 |

## 2. Entorno

| | |
|---|---|
| Sistema operativo | Windows (equipo de desarrollo) |
| Node.js | 22 o superior |
| Base de datos | SQLite (sql.js) con datos de demostración |
| Versión probada | rama `develop`, fecha 7 de noviembre de 2026 |

## 3. Pruebas automáticas

Resultado de `npm test` en el backend: **45 de 45 aprobadas (10 suites, 0 fallidas, 0 omitidas)**.

| Suite | Prueba | Historia |
|---|---|---|
| MotorPuntajeService.puntuar | SI_NO: Sí = 1, No = 0, No aplica = excluida | HU-13 |
| | UNICA y MULTIPLE usan el puntaje de las opciones (máximo 1) | HU-13 |
| | ESCALA se normaliza entre mínimo y máximo | HU-13 |
| | NUMERICA: 1 dentro del rango óptimo y penaliza fuera | HU-13 |
| | TEXTO no puntúa; EVIDENCIA requiere al menos un archivo | HU-13 |
| MotorPuntajeService.calcular | Promedia ponderadamente y clasifica | HU-13, HU-14 |
| | Una alerta crítica limita el nivel a Aceptable | HU-14 |
| | Las preguntas "No aplica" se excluyen del cálculo | HU-13 |
| | Clasificar respeta los umbrales | HU-14 |
| Referencias técnicas | Un valor de referencia fuera de rango no baja el puntaje ni genera alerta | HU-03 |
| | Una jaula a menos de 60 cm es incumplimiento e informa el numeral | HU-02 |
| Checklist v2 | Conserva los 38 indicadores de la v1 y agrega 22 (60 en total) | HU-01 |
| | Los códigos son únicos | HU-01 |
| | No modifica la versión 1 | HU-01 |
| | La altura de las jaulas exige mínimo 60 cm (numeral 8 f) | HU-02 |
| | Los valores sin respaldo normativo son referencia técnica con peso 0 y no críticos | HU-03 |
| | I10 se reformula como iluminación suficiente | HU-03 |
| | Las prohibiciones con efecto en inocuidad son críticas | HU-01 |
| | Todo indicador que puntúa indica su numeral de la norma | HU-01 |
| | Las preguntas de opción tienen puntajes entre 0 y 1 | HU-01 |
| Estadística descriptiva | Media y mediana | HU-25 |
| | Desviación estándar muestral | HU-25 |
| | Resumen con n, mínimo, máximo y coeficiente de variación | HU-25 |
| | Correlación de Pearson | HU-25 |
| | Histograma en intervalos de 10 | HU-25 |
| | Porcentaje sin división por cero | HU-25 |
| Anclaje a la norma | El catálogo tiene los 69 requisitos | HU-15 |
| | Normaliza las formas de escribir numerales | HU-15 |
| | Encuentra el texto de la norma de un indicador | HU-15 |
| | Acepta solo numerales que existen en la norma | HU-15 |
| | Rechaza numerales reales que no corresponden a los hallazgos | HU-15 |
| Control de la IA | Acepta recomendaciones que citan numerales de los hallazgos | HU-15 |
| | Descarta las que no citan numeral o citan uno inválido | HU-15 |
| Métricas de la IA | Cuenta decisiones del evaluador sin las no respaldadas | HU-15, HU-25 |
| | Tasas de aceptación y utilidad sobre las revisadas | HU-15, HU-25 |
| | Resumen del control de anclaje | HU-15, HU-25 |
| IA sobre fotos | Una foto no puede sustentar "No aplica" | HU-15 |
| | Solo acepta valores de las opciones o del rango de la pregunta | HU-15 |
| | Anula la sugerencia si la foto no es pertinente | HU-15 |
| | Una imagen de catálogo u objeto aislado no recibe sugerencia | HU-15 |
| | Solo conserva un numeral que corresponde a la pregunta | HU-15 |
| | Una medida tomada de una foto no queda con confianza alta | HU-15 |
| | En fotos generales descarta códigos inexistentes | HU-15 |
| | El prompt incluye el indicador, sus opciones y la norma | HU-15 |
| Métricas de fotos | Cuenta fotos analizadas y decisiones del evaluador | HU-15, HU-25 |

Compilación: backend **exitosa (`nest build`)** · frontend **exitosa (`ng build`)**.

## 4. Casos de prueba funcionales

Usuarios: `admin@ica.test`, `evaluador@ica.test`, `consultor@ica.test` (contraseñas en el README). Marcar **Obtenido** y **Estado** al ejecutar cada caso.

| ID | HU | Caso | Pasos / datos | Resultado esperado | Obtenido | Estado |
|---|---|---|---|---|---|---|
| CP-01 | HU-04 | Inicio de sesión válido | evaluador@ica.test | Ingresa y ve el menú del evaluador | | |
| CP-02 | HU-04 | Contraseña incorrecta | contraseña errada | Mensaje de credenciales inválidas; no ingresa | | |
| CP-03 | HU-04 | Sesión vencida | borrar el token o esperar `JWT_EXPIRES_IN` | Redirige al inicio de sesión | | |
| CP-04 | HU-05 | Usuario inactivo | inactivar un usuario y entrar con él | Acceso denegado | | |
| CP-05 | HU-05 | Permisos por rol | entrar como evaluador a `/admin/usuarios` | Opción oculta y acceso bloqueado | | |
| CP-06 | HU-07 | Finca sin campos obligatorios | guardar sin municipio | No guarda; marca el campo | | |
| CP-07 | HU-07 | Municipios por departamento | elegir Antioquia | Solo municipios de Antioquia | | |
| CP-08 | HU-08 | Total del inventario | registrar 3 categorías | Total igual a la suma | | |
| CP-09 | HU-09 | Checklist vigente | crear evaluación de conejos | Se carga la versión 2 (60 indicadores) | | |
| CP-10 | HU-01 | Versionado | abrir una evaluación hecha con la v1 | Conserva la v1 | | |
| CP-11 | HU-02 | Altura de jaula | responder I11 = 45 cm y finalizar | I11 aparece como incumplimiento, numeral 8 f | | |
| CP-12 | HU-03 | Referencia técnica | responder I2 = 25 conejos/m² | No baja el puntaje; aparece en "Referencias técnicas" | | |
| CP-13 | HU-10 | Guardado parcial | responder 2 secciones, salir y volver | Abre en la última sección con las respuestas | | |
| CP-14 | HU-12 | Obligatorias | finalizar con preguntas vacías | Lista de faltantes; no finaliza | | |
| CP-15 | HU-13 | Puntaje ponderado | comparar con cálculo manual de una dimensión | Coincide | | |
| CP-16 | HU-13 | "No aplica" | marcar M5 como No aplica | No cuenta en el puntaje | | |
| CP-17 | HU-14 | Alerta crítica | incumplir S13 en una finca con puntaje alto | Nivel máximo Aceptable y alerta visible | | |
| CP-18 | HU-15 | Recomendaciones con IA | finalizar con `GEMINI_API_KEY` | Recomendaciones con origen "IA" que citan numerales | | |
| CP-19 | HU-15 | Respaldo por reglas | finalizar sin `GEMINI_API_KEY` | Recomendaciones con origen "Reglas"; la evaluación no se bloquea | | |
| CP-20 | HU-16 | Plan de mejora | convertir una recomendación en acción | Acción con responsable, prioridad y plazo | | |
| CP-21 | HU-19 | Reporte PDF | descargar PDF de una evaluación | Resumen, diagnóstico con numerales y recomendaciones | | |
| CP-22 | HU-19 | Exportar CSV | exportar desde el tablero | Abre en Excel con tildes | | |
| CP-23 | HU-28 | Filtros | filtrar evaluaciones por municipio y estado | Solo las que cumplen ambos filtros | | |
| CP-24 | HU-25 | Estadísticas | abrir *Estadísticas* con los datos de demostración | 12 evaluaciones, media 74,6, mediana 74,1 | | |
| CP-25 | HU-25 | Rol consultor | abrir *Estadísticas* como consultor | Solo cuenta evaluaciones validadas o cerradas | | |
| CP-26 | HU-17 | Validar y cerrar | validar y cerrar una evaluación finalizada | Cambia de estado y queda en auditoría | | |

## 5. Resumen

| Indicador | Valor |
|---|---|
| Pruebas automáticas | 45 de 45 aprobadas (10 suites, 0 fallidas, 0 omitidas) |
| Compilación backend / frontend | exitosa (`nest build`) / exitosa (`ng build`) |
| Casos funcionales ejecutados | __ de 26 |
| Casos aprobados | __ |
| Defectos abiertos | __ |

## 6. Defectos encontrados

| ID | Descripción | Severidad | Estado |
|---|---|---|---|
| DEF-01 | | | |
