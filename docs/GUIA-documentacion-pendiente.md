# Guía para completar la documentación pendiente

Esta guía es para el integrante que va a completar la documentación del proyecto. Dice qué falta, qué debe
llevar cada documento, de dónde sacar la información y cómo comprobar que quedó bien. Antes de empezar,
instala y abre la aplicación siguiendo [00-guia-del-proyecto.md](00-guia-del-proyecto.md): varios documentos
necesitan datos que se ven en la aplicación funcionando.

## 1. Situación actual

El README enlaza documentos que no existen en la carpeta `docs/`:

- **01, 03, 04, `db/consultas.sql` y el documento de requerimientos diligenciado** existían, pero se borraron
  en el commit `91b9cf1` (7 de noviembre), el mismo que creó la entrega final. Se pueden recuperar del
  historial de Git y actualizar; no hay que escribirlos desde cero.
- **06 y 07** nunca se escribieron. Hay que crearlos.
- **08-pruebas.md** existe, pero la tabla de casos funcionales (sección 4) tiene vacías las columnas
  *Obtenido* y *Estado*.

Documentos que ya están completos y no hay que tocar: `02-uml.md`, `05-trazabilidad.md`,
`09-inteligencia-artificial.md` y `db/schema.sql`.

## 2. Antes de empezar

1. Trabaja en una rama propia, creada desde `develop`:

   ```bash
   git checkout develop
   ```

   ```bash
   git pull
   ```

   ```bash
   git checkout -b feature/documentacion-pendiente
   ```

2. Arranca la aplicación con los datos de demostración (backend y frontend, pasos 3 y 4 de la guía de
   instalación). Si la base de datos es vieja, bórrala (`backend/data/ica.sqlite`) y reinicia la API para
   que se cargue todo de nuevo.

3. Ten a la mano el documento de la entrega final (`docs/entrega-final/`). Lo que escribas debe coincidir con él.

## 3. Reglas de redacción

- Español, frases cortas, en tercera persona o impersonal ("la aplicación calcula…").
- Formato sencillo: títulos, párrafos, tablas y listas. Sin emojis ni colores.
- **No inventes cifras.** Todo número (cantidad de indicadores, puntajes, porcentajes) debe salir de la
  aplicación, del código o de las pruebas. Si no lo puedes comprobar, no lo pongas.
- Cita el requerimiento (RFxx, RNFxx) o la historia (HU-xx) cuando corresponda, igual que en `05-trazabilidad.md`.
- Los diagramas van en Mermaid, como en `02-uml.md`. Revisa que se vean bien en https://mermaid.live antes de subirlos.

## 4. Tareas

Hazlas en este orden. Al terminar cada una, haz un commit (ver sección 5).

### Tarea 1. `docs/01-arquitectura.md`: recuperar y actualizar

Recuperar la última versión:

```bash
git show 91b9cf1^:docs/01-arquitectura.md > docs/01-arquitectura.md
```

Qué actualizar:

- **Árbol de carpetas.** Compáralo con las carpetas reales y agrega lo que falta:
  - `backend/src/database/`: `seeds/checklist-conejos-v2.ts` y `datos-demo.service.ts`;
  - `backend/src/modules/recomendaciones/`: `norma-conejos.ts`, `norma.ts` y `vision.ts`;
  - `backend/src/modules/reportes/`: `estadistica.ts`;
  - `frontend/src/app/features/`: las carpetas `estadisticas/` y `evaluaciones/analisis-foto.component.ts`.
- **Tabla "Stack".** Agrega el análisis de fotos con IA, con los modelos de respaldo de Gemini
  (`GEMINI_MODELOS_RESPALDO` en `backend/.env.example`).
- **Despliegue.** Revisa que el diagrama coincida con `cloudbuild.yaml` (servicios `ica-api-<env>` y
  `ica-web-<env>`, Cloud SQL, bucket de evidencias y secretos).
- **Seguridad.** Agrega que en producción no se crean los usuarios de prueba y que el primer administrador se
  define con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

Terminado cuando: cada carpeta y archivo nombrado existe en el repositorio.

### Tarea 2. `docs/03-base-de-datos.md`: recuperar y actualizar

```bash
git show 91b9cf1^:docs/03-base-de-datos.md > docs/03-base-de-datos.md
```

Para ver qué cambió en el modelo desde la primera versión, ejecuta:

```bash
git diff 5c1be7d develop -- "backend/src/modules/**/*.entity.ts"
```

Cambios que hay que reflejar en el diagrama entidad-relación y en las tablas del documento:

| Tabla | Columnas nuevas | Para qué |
|---|---|---|
| `preguntas` | `numeralNorma`, `referenciaTecnica` | Numeral de la Res. 205 que respalda el indicador; valores que la norma no fija (no puntúan) |
| `recomendaciones` | `numeral`, `modelo`, `estadoRevision`, `textoOriginal` (revisa la entidad) | Anclaje a la norma y medición de la IA |
| `evidencias` | `analisisIa`, `analisisModelo`, `analisisEstado`, `analizadoEn` | Análisis de fotos con IA y decisión del evaluador |
| `evaluaciones` | estado nuevo `CERTIFICADA` (en `common/enums.ts`) | Estado final cuando se emite el certificado |

- Actualiza las **reglas de cálculo**: las preguntas de referencia técnica no puntúan ni generan alerta, y el
  mínimo de 60 cm de las jaulas (numeral 8 f) es un incumplimiento real. La lógica está en
  `backend/src/modules/evaluaciones/motor-puntaje.service.ts`.
- Comprueba que `docs/db/schema.sql` tenga las mismas columnas. Si falta alguna, anótala o corrígela.

Terminado cuando: cada columna del documento existe en la entidad correspondiente.

### Tarea 3. `docs/db/consultas.sql`: recuperar y probar

```bash
git show 91b9cf1^:docs/db/consultas.sql > docs/db/consultas.sql
```

- Abre `backend/data/ica.sqlite` en DB Browser for SQLite, con la API detenida, y ejecuta cada consulta en
  *Execute SQL*. Corrige las que fallen.
- Ahora hay dos versiones del checklist. Las consultas que usan `c.activa = 1` deben devolver la versión 2 (60
  indicadores).
- Agrega al menos tres consultas nuevas: indicadores de referencia técnica, recomendaciones por
  `estadoRevision` y fotos analizadas con IA.

Terminado cuando: todas las consultas se ejecutan sin error sobre la base con datos de demostración.

### Tarea 4. `docs/04-interfaz.md`: recuperar, actualizar y agregar capturas

```bash
git show 91b9cf1^:docs/04-interfaz.md > docs/04-interfaz.md
```

- Agrega al mapa de navegación la pantalla **Estadísticas** y el **análisis de foto** dentro del formulario de evaluación.
- Toma capturas reales de las pantallas principales y guárdalas en `docs/capturas/`, por ejemplo
  `01-login.png`, `02-tablero.png`, etc. En escritorio basta con Windows + Shift + S. Agrega también una captura
  en tamaño celular (en el navegador: F12, y luego el ícono de dispositivo móvil).
- Enlaza las capturas desde el documento: `![Tablero](capturas/02-tablero.png)`.

Terminado cuando: cada pantalla del menú tiene descripción y captura.

### Tarea 5. `docs/06-checklist-v2-norma.md`: crear

Fuentes:

- `backend/src/database/seeds/checklist-conejos-v2.ts`: cambios sobre la v1, `REFERENCIA_TECNICA`,
  `NUMERALES_V1` y `RESUMEN_V2`.
- `backend/src/database/seeds/checklist-conejos.ts`: indicadores de la v1.
- La pantalla **Parametrización** (versión 2): ahí se ven los 60 indicadores con su tipo, peso y numeral.
- El Excel del análisis de la norma de la entrega del Momento 2. Para recuperarlo:

  ```bash
  git show "5c1be7d:docs/entrega-momento-2/Analisis de la norma con IA - Conejos.xlsx" > analisis-norma.xlsx
  ```

Secciones sugeridas:

1. Origen: análisis de la Res. 205 de 2022 y del Manual MN-IDP-05 (69 requisitos).
2. Qué cambió respecto a la v1: indicadores ajustados, indicadores nuevos e indicadores de referencia técnica.
3. Tabla de los 60 indicadores: código, dimensión, enunciado, tipo de respuesta, peso, crítico y numeral.
4. Indicadores críticos y por qué lo son.
5. Valores de referencia técnica: cuáles son y por qué no puntúan (numeral 8 r).
6. Cómo se conserva la v1 para las evaluaciones anteriores (versionado, RNF28).

Datos para verificar tu tabla (salen del código actual): 60 indicadores; `RESUMEN_V2` = 10 ajustados, 22
nuevos y 6 de referencia técnica (I1, I2, I6, S4, S5, M3); 9 críticos (A1, I3, I4, I8, I12, S9, S13, M2 y M6).
Si tu conteo no coincide, revisa contra la pantalla de Parametrización.

Terminado cuando: la tabla tiene exactamente 60 filas y los totales coinciden con los de arriba.

### Tarea 6. `docs/07-estadisticas.md`: crear

Fuentes:

- `backend/src/modules/reportes/reportes.service.ts`, método `estadisticas`: qué se calcula.
- `backend/src/modules/reportes/estadistica.ts`: fórmulas (media, mediana, desviación estándar muestral,
  coeficiente de variación, correlación de Pearson, histograma, métricas de IA y de fotos).
- La pantalla **Estadísticas** de la aplicación, con los datos de demostración.

Secciones sugeridas:

1. Para qué sirve y quién la ve. El consultor solo ve evaluaciones validadas, cerradas o certificadas;
   compruébalo entrando con `consultor@ica.test`.
2. Qué evaluaciones entran en el cálculo: solo las que tienen resultado.
3. Cada bloque de la pantalla: muestra, puntaje total (n, media, mediana, desviación, mínimo, máximo, CV),
   histograma, niveles, dimensiones, las cinco libertades (qué dimensiones agrupa cada una), cumplimiento por
   indicador (un indicador "cumple" con puntaje ≥ 0,5), alertas críticas, comparación por tipo de productor,
   sistema productivo y municipio, correlación inventario-puntaje, métricas de la IA y de las fotos.
4. Fórmulas, con una línea de explicación cada una.
5. Resultados con los datos de demostración: copia los valores **de la pantalla** (no del código). El informe
   de pruebas espera 12 evaluaciones, media 74,6 y mediana 74,1 (caso CP-24); si ves otros valores, avisa al grupo.
6. Limitaciones: muestra pequeña y que la correlación no implica causalidad.

Terminado cuando: cada número del documento se puede ver en la pantalla Estadísticas.

### Tarea 7. Documento de requerimientos diligenciado: decidir con el grupo

El README enlaza `docs/Requerimientos Aplicacion ICA - Cumplimiento Conejos.docx` y su PDF, que fueron
borrados. Hay que elegir una de dos opciones:

- **Recuperarlo y actualizarlo.** Muchos estados cambiaron desde octubre (por ejemplo, RF24 con la IA ya
  probada y el checklist v2). Para recuperarlo:

  ```bash
  git checkout 91b9cf1^ -- "docs/Requerimientos Aplicacion ICA - Cumplimiento Conejos.docx"
  ```

  Esa versión tiene recuadros de colores: hay que pasarla al formato sencillo del resto de documentos.
- **Quitar el enlace del README**, si la entrega final ya cubre el estado de los requerimientos.

### Tarea 8. `docs/08-pruebas.md`: ejecutar los casos funcionales

- Ejecuta los 26 casos de la sección 4 con los usuarios de prueba y llena *Obtenido* y *Estado* (Aprobado o Fallido).
- Completa el resumen de la sección 5 y anota en la sección 6 los defectos que encuentres.
- Para CP-18 (IA) se necesita una `GEMINI_API_KEY` válida en `backend/.env`.

### Tarea 9. README: revisar enlaces

Al final, abre el README en GitHub o en VS Code (Ctrl+Shift+V) y haz clic en cada enlace de la tabla
"Documentación". Ninguno debe dar error.

## 5. Cómo guardar el trabajo

Un commit por tarea, con mensajes como estos:

```bash
git add docs/01-arquitectura.md
```

```bash
git commit -m "docs: arquitectura actualizada con checklist v2, estadísticas e IA"
```

Cuando termines todo:

```bash
git push -u origin feature/documentacion-pendiente
```

Luego abre un Pull Request hacia `develop` en GitHub para que otro integrante lo revise antes de unirlo.
No subas `backend/.env`, la base de datos ni claves de API.

## 6. Lista de comprobación final

- [ ] 01-arquitectura.md recuperado y actualizado
- [ ] 03-base-de-datos.md recuperado y actualizado; schema.sql revisado
- [ ] db/consultas.sql recuperado y todas las consultas probadas
- [ ] 04-interfaz.md actualizado, con capturas en docs/capturas/
- [ ] 06-checklist-v2-norma.md creado (60 indicadores)
- [ ] 07-estadisticas.md creado, con cifras tomadas de la pantalla
- [ ] Decisión tomada sobre el documento de requerimientos diligenciado
- [ ] 08-pruebas.md con los 26 casos ejecutados
- [ ] Todos los enlaces del README funcionan
- [ ] Pull Request abierto hacia develop
