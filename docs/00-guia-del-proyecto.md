# Guía del proyecto: cómo abrirlo y cómo se construyó

## 1. Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Código del backend (API) | `backend/src/` |
| Código del frontend (Angular) | `frontend/src/app/` |
| Modelo de la base de datos (código) | `backend/src/modules/**/*.entity.ts` |
| Script SQL de creación (PostgreSQL) | `docs/db/schema.sql` |
| Consultas SQL de ejemplo | `docs/db/consultas.sql` |
| Base de datos de desarrollo (archivo) | `backend/data/ica.sqlite` (se crea al iniciar la API) |
| Datos iniciales (usuarios, catálogos, checklist de conejos) | `backend/src/database/seed.service.ts` y `backend/src/database/seeds/checklist-conejos.ts` |
| Documentación (UML, BD, interfaz, trazabilidad) | `docs/` |
| Historial de Git | `git log --oneline --graph --all` |

## 2. Programas necesarios

1. **Node.js 22 o superior**: https://nodejs.org (ya lo tienes: v24).
2. **Visual Studio Code**: https://code.visualstudio.com
3. Extensiones de VS Code recomendadas:
   - *Markdown Preview Mermaid Support* (bierner.markdown-mermaid): para ver los diagramas UML en la vista previa.
   - *SQLite Viewer* (qwtel.sqlite-viewer) o el programa **DB Browser for SQLite** (https://sqlitebrowser.org): para abrir la base de datos.
   - *Angular Language Service*: ayuda al editar las plantillas.
4. **Git**: ya está instalado.

## 3. Abrir el proyecto

```bash
cd C:\dev\proyecto-ica-bienestar\ica-bienestar-conejos
code .
```

- **Documentación**: abre cualquier `.md` de `docs/` y pulsa `Ctrl+Shift+V` (vista previa con los diagramas).
- **Base de datos**: abre `backend/data/ica.sqlite` con *SQLite Viewer* o con DB Browser for SQLite.
  Para ejecutar consultas, copia las de `docs/db/consultas.sql` en la pestaña *Execute SQL* de DB Browser.
- **Git**: en VS Code, panel *Source Control* (`Ctrl+Shift+G`); o en la terminal `git log --oneline --graph --all`.

## 4. Ejecutar la aplicación

Abre dos terminales en VS Code (`` Ctrl+` ``):

```bash
# Terminal 1: API → http://localhost:3000/api
cd backend
npm install        # solo la primera vez
npm run start:dev
```

```bash
# Terminal 2: interfaz web → http://localhost:4200
cd frontend
npm install        # solo la primera vez
npm start
```

Entra a http://localhost:4200 con `admin@ica.test` / `Admin123*` (u otro usuario del README).
Para empezar con una base de datos limpia, detén la API, borra `backend/data/ica.sqlite` y vuelve a iniciarla.

> Si `npm install` ya se había ejecutado en otra carpeta y algo falla, borra `node_modules` en `backend/` y `frontend/` y ejecútalo de nuevo.

Pruebas automáticas: `cd backend && npm test`.

## 5. Cómo se construyó (paso a paso)

1. **Análisis de requerimientos.** Se leyó el documento del ICA (RF01–RF40, RNF01–RNF30, RNFG01–07) y se agruparon
   en los módulos que recomienda el documento: seguridad, fincas, parametrización, evaluación, diagnóstico,
   recomendaciones IA, reportes y administración. Resultado: `docs/05-trazabilidad.md`.
2. **Elección de tecnologías** según la recomendación técnica del documento: Angular + NestJS + base de datos SQL
   (Cloud SQL) + Cloud Storage + IA de Google (Gemini) + Cloud Run.
3. **Estructura del repositorio**: monorepo con `backend/` y `frontend/`, `git init`, ramas `main` y `develop`.
4. **Diseño de la base de datos** como entidades TypeORM (cada tabla es una clase `*.entity.ts`). TypeORM crea las
   tablas automáticamente en desarrollo; `docs/db/schema.sql` es el equivalente en SQL para PostgreSQL.
   La clave del diseño: el checklist vive en la BD (dimensiones → criterios → preguntas, con pesos) y tiene versiones.
5. **Backend por módulos** (rama `feature/backend-base`): cada módulo tiene entidad, DTO (validación), servicio
   (reglas de negocio), controlador (endpoints REST) y módulo. Autenticación con JWT y contraseñas cifradas con bcrypt.
6. **Lista de chequeo de conejos** (rama `feature/parametrizacion-conejos`): 5 dimensiones basadas en las cinco libertades
   del bienestar animal, 38 indicadores, 7 críticos, cada uno con su recomendación base. Se carga sola la primera vez.
   ⚠ Debe revisarse contra el manual ICA asignado al grupo; se edita desde la pantalla *Parametrización*.
7. **Motor de evaluación** (rama `feature/evaluaciones`): `motor-puntaje.service.ts` convierte cada respuesta a un puntaje
   de 0 a 1, promedia con pesos (pregunta → criterio → dimensión → total), clasifica el nivel y genera el diagnóstico.
   Luego `ia.service.ts` pide recomendaciones a Gemini y, si no hay clave o falla, usa las recomendaciones base.
8. **Reportes**: tablero agregado, exportación CSV, PDF con PDFKit y certificado.
9. **Pruebas de la API**: un script recorrió el flujo completo (crear, guardar parcial, finalizar, validar, certificar,
   comparar, exportar) con los tres roles. Por eso la base de desarrollo ya trae 4 evaluaciones de ejemplo.
10. **Frontend** (rama `feature/frontend`): componentes Angular independientes por pantalla (`features/`), servicios
    comunes (`core/`), componentes reutilizables (`shared/`) y un sistema de diseño en `styles.scss`.
11. **Documentación** (rama `feature/documentacion-despliegue`): UML y diagrama ER en Mermaid, diseño de interfaz,
    archivos de despliegue (Dockerfile, `cloudbuild.yaml`) e integración continua (`.github/workflows/ci.yml`).
12. **Entrega**: merge de `develop` a `main` y etiqueta `v0.1.0`.

## 6. Recorrido sugerido para leer el código

1. `backend/src/app.module.ts`: cómo se arma la API.
2. `backend/src/modules/evaluaciones/evaluaciones.service.ts`: el flujo principal.
3. `backend/src/modules/evaluaciones/motor-puntaje.service.ts`: el cálculo de puntajes.
4. `frontend/src/app/app.routes.ts`: todas las pantallas.
5. `frontend/src/app/features/evaluaciones/evaluacion-form.component.ts`: el formulario por secciones.
6. `frontend/src/app/shared/pregunta-input.component.ts`: un solo control para todos los tipos de respuesta.
