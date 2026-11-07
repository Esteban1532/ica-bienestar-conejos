# Aplicación de la inteligencia artificial

La IA se usa en dos momentos del proyecto. En los dos es un apoyo a la decisión: el grupo valida el análisis
de la norma y el evaluador revisa cada recomendación (RNF25). Si la IA falla, el sistema sigue funcionando
con recomendaciones por reglas (RNF26).

## 1. Análisis de la norma (diseño del checklist)

El texto de la Resolución 205 de 2022 y del Manual MN-IDP-05 (PDF escaneado) se pasó a texto con OCR. Un
asistente de IA lo dividió en 69 requisitos, los clasificó por libertad, tipo y verificabilidad, y los comparó
con los 38 indicadores del checklist v1. El resultado está en
`entrega-momento-2/Analisis de la norma con IA - Conejos.xlsx` y dio origen al checklist v2
([06-checklist-v2-norma.md](06-checklist-v2-norma.md)). El grupo valida cada fila en la columna
"Validado por el grupo".

## 2. Recomendaciones con Gemini (dentro de la aplicación)

### Flujo

1. Al finalizar una evaluación (o con el botón "Regenerar con IA"), `RecomendacionesService.generar` llama a
   `IaService.recomendar`.
2. `IaService` arma el prompt con el contexto de la finca, el puntaje por dimensión, hasta 15 hallazgos con su
   numeral y **el texto de la norma de esos numerales** (sección "Anclaje a la norma").
3. Envía la petición a la API de Gemini (`generateContent`, respuesta JSON, temperatura 0,3).
4. Valida la respuesta y separa las recomendaciones respaldadas de las que no lo están.
5. Guarda las respaldadas con origen `IA`, el modelo usado y el numeral. El evaluador las acepta, edita o
   descarta.

### Modelos, reintentos y respaldo

| Variable | Valor por defecto | Uso |
|---|---|---|
| `GEMINI_API_KEY` | (vacía) | Clave de Google AI Studio. Sin clave se usan reglas. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Modelo principal. |
| `GEMINI_MODELOS_RESPALDO` | `gemini-3.8-flash, gemini-3.5-flash-lite, gemini-flash-lite-latest` | Se prueban en orden si el principal falla. |

- HTTP 503 (modelo saturado) o 429 por velocidad: hasta 3 intentos por modelo, con espera de 2 y 4 segundos.
- HTTP 429 por cuota diaria agotada: se pasa de inmediato al siguiente modelo.
- Clave inválida, modelo inexistente o respuesta inválida: siguiente modelo.
- Si ningún modelo responde, se usan las recomendaciones por reglas. La respuesta de la API incluye el
  `motivo`, que también queda en el registro del backend (nunca se registra la clave).
- Diagnóstico: `GET /api/recomendaciones/ia/estado` (administrador) lista los modelos configurados y los que la
  clave puede usar.

### Anclaje a la norma (paso 2)

El problema de un modelo de lenguaje es que puede inventar exigencias o citar numerales que no existen. Para
evitarlo se aplica una recuperación sencilla por numeral (un RAG sin base vectorial, porque los numerales ya
son la clave de búsqueda):

- `backend/src/modules/recomendaciones/norma-conejos.ts` contiene los 69 requisitos de la norma con su texto.
- `norma.ts` normaliza las formas en que se escriben los numerales ("8 c, 8 h", "9.2 e, h", "13 a, b, c",
  "Res. 205 art. 3", "16") y recupera el texto de cada hallazgo.
- El prompt incluye ese texto y pide basar cada recomendación únicamente en él, indicando el numeral.
- `filtrarRespaldadas` acepta solo las recomendaciones cuyo numeral existe en la norma **y** corresponde a los
  hallazgos de la evaluación. Las demás se guardan con estado `NO_RESPALDADA`: no se muestran al evaluador,
  pero se cuentan en las estadísticas.
- Si la IA no deja ninguna recomendación respaldada, se usan las reglas.

Ejemplo real (evaluación 9, nidal sin higiene y bebederos al sol). Antes del anclaje, Gemini propuso un
"Programa de inspección de rutinas de agua" sin numeral. Con el anclaje, las cinco recomendaciones citan 8 c,
8 h, 9.1 d, 9.2 e y 9.2 h, que son exactamente los numerales de los hallazgos.

### Medición de la IA (paso 3)

Cada recomendación automática registra la decisión del evaluador en `recomendaciones.estadoRevision`:

| Estado | Cuándo |
|---|---|
| `PENDIENTE` | Recién generada. |
| `ACEPTADA` | Botón "Aceptar", guardar sin cambios o llevarla al plan de mejora. |
| `EDITADA` | El evaluador cambió el texto (se conserva `textoOriginal`). |
| `DESCARTADA` | Botón "Descartar" (ya no se borra). |
| `NO_RESPALDADA` | El control de numerales la rechazó. |

La pantalla **Estadísticas** muestra, para IA y para reglas: generadas, aceptadas, editadas, descartadas,
pendientes, tasa de aceptación (aceptadas / revisadas), tasa de utilidad ((aceptadas + editadas) / revisadas) y
porcentaje que cita numeral; además, el control de anclaje (cuántas propuestas de la IA se descartaron
automáticamente) y los modelos que respondieron. Las funciones están en `reportes/estadistica.ts`
(`metricasIa`).

### Análisis de fotos de evidencia (paso 4)

El evaluador puede adjuntar una foto a cualquier indicador del checklist (botón "📷 Foto") y pulsar
"Analizar con IA". El backend envía la imagen a Gemini junto con el enunciado del indicador, sus opciones de
respuesta y el texto de la norma de su numeral (`POST /evaluaciones/evidencias/:id/analizar`). La respuesta se
valida en `recomendaciones/vision.ts` antes de mostrarse:

- La respuesta sugerida debe ser una de las opciones de la pregunta, o un número dentro de su rango. "No aplica"
  nunca se sugiere, porque depende del contexto de la granja y no de una foto.
- Si la IA indica que la foto no muestra lo que evalúa el indicador, la sugerencia se anula.
- Si la imagen no se tomó en la granja con la instalación en uso (una foto de catálogo, un producto sobre
  fondo neutro, un objeto aislado), no se sugiere respuesta y se le explica al evaluador por qué.
- El numeral citado solo se conserva si corresponde al indicador.
- Una medida tomada de una foto (por ejemplo, la altura de la jaula) nunca queda con confianza alta: se debe
  verificar en campo.

Este control salió de la primera prueba real. Con una imagen de catálogo de un bebedero de botella sobre fondo
blanco, adjunta al indicador A1 ("¿Los animales tienen acceso permanente a agua limpia y fresca?"), Gemini
describió bien el objeto pero sugirió "Sí" con confianza alta, aunque una foto de un producto suelto no prueba
nada sobre el acceso de los animales en la granja. Desde entonces el prompt pide el campo `fotoDeCampo` y el
sistema no sugiere respuesta cuando es falso.

La sugerencia no cambia nada por sí sola. El evaluador elige "Aplicar respuesta", que guarda el valor en la
pregunta como si lo hubiera registrado él y puede cambiarse después, o "Descartar"
(`POST /evaluaciones/evidencias/:id/analisis`). En las fotos generales de la visita, la IA señala qué
indicadores del checklist se observan (solo se aceptan códigos que existen) y el evaluador salta a cada uno
desde el enlace.

El análisis, el modelo que respondió, la fecha y la decisión se guardan en la tabla `evidencias`
(`analisisIa`, `analisisModelo`, `analizadoEn`, `analisisEstado`), y cada acción queda en la auditoría
(`ANALIZAR_EVIDENCIA_IA`, `DECIDIR_ANALISIS_IA`). Estadísticas muestra las fotos analizadas, cuántas tuvieron
respuesta sugerida, las aplicadas, las descartadas y la tasa de aplicación (`metricasFotos`). El análisis usa
la misma cadena de modelos y reintentos que las recomendaciones; si ningún modelo responde, se informa el
motivo y el evaluador responde la pregunta como siempre.

### Datos personales

No se envían a Gemini el nombre del propietario, su documento, correo ni teléfono; solo especie, sistema
productivo, tipo de productor, municipio, puntajes y hallazgos (Ley 1581 de 2012, RNF27). En el análisis de fotos
se envía solo la imagen y el indicador; se recomienda no fotografiar personas ni documentos.

### Pruebas

| Archivo | Qué verifica |
|---|---|
| `recomendaciones/norma.spec.ts` | Catálogo de 69 requisitos, normalización de numerales, recuperación de texto, validación de citas. |
| `recomendaciones/ia.service.spec.ts` | `filtrarRespaldadas` acepta solo numerales de los hallazgos. |
| `recomendaciones/vision.spec.ts` | Validación de la respuesta sugerida a partir de una foto, anulación si la foto no es pertinente o no es de campo, numerales del indicador, códigos de fotos generales y prompt. |
| `reportes/estadistica.spec.ts` | Métricas de aceptación, utilidad y control de anclaje; métricas de las fotos analizadas. |

### Limitaciones

- El plan gratuito de Gemini tiene una cuota diaria por modelo. Con muchas regeneraciones seguidas se agota y
  el sistema pasa a los modelos de respaldo (más lentos al principio porque prueba primero los agotados) o a
  las reglas. La cuota se renueva cada día.
- El anclaje reduce las invenciones, pero las recomendaciones se parecen más al texto de la norma y son menos
  elaboradas. Por eso el evaluador las revisa y puede editarlas.
- La IA no reemplaza el criterio del médico veterinario en temas sanitarios.
- Una foto muestra un momento y un ángulo: la IA no puede ver lo que no está en la imagen (registros, olores,
  comportamiento a lo largo del día). Por eso solo sugiere y el evaluador decide.
