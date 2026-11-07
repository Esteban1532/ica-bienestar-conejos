# 🐇 ICA · Aplicación de Bienestar Animal — Especie: Conejos

Aplicación web para **evaluar el bienestar animal en granjas cunícolas** con listas de chequeo parametrizables,
cálculo automático de puntajes, diagnóstico, recomendaciones con IA, plan de mejora, reportes y certificación.

Proyecto académico basado en el documento *Requerimientos funcionales Aplicación ICA – Bienestar Animal*
(PhD. Paola Andrea Valencia A.). El grupo parametriza la especie **conejo (_Oryctolagus cuniculus_)**.

| | |
|---|---|
| Frontend | Angular 22 |
| Backend | NestJS 11 + TypeORM |
| Base de datos | PostgreSQL (Cloud SQL) · SQLite en desarrollo |
| IA | Gemini API (Google Cloud) con respaldo por reglas |
| Nube | Google Cloud Run, Cloud SQL, Cloud Storage, Secret Manager |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/00-guia-del-proyecto.md](docs/00-guia-del-proyecto.md) | **Empieza aquí:** cómo abrir, ejecutar y cómo se construyó |
| [docs/01-arquitectura.md](docs/01-arquitectura.md) | Arquitectura, despliegue en GCP, organización del código, seguridad |
| [docs/02-uml.md](docs/02-uml.md) | Casos de uso, clases, estados, secuencia, actividades y componentes |
| [docs/03-base-de-datos.md](docs/03-base-de-datos.md) | Modelo entidad-relación, decisiones y reglas de cálculo · [schema.sql](docs/db/schema.sql) · [consultas.sql](docs/db/consultas.sql) |
| [docs/04-interfaz.md](docs/04-interfaz.md) | Mapa de navegación y diseño de pantallas |
| [docs/05-trazabilidad.md](docs/05-trazabilidad.md) | Matriz requerimiento → código |
| [docs/06-checklist-v2-norma.md](docs/06-checklist-v2-norma.md) | Checklist v2 alineado con la Res. 205 de 2022 (60 indicadores) |
| [docs/07-estadisticas.md](docs/07-estadisticas.md) | Módulo de resultados estadísticos y resultados con los datos de demostración |
| [docs/08-pruebas.md](docs/08-pruebas.md) | Informe de pruebas (automáticas y casos funcionales) |
| [docs/09-inteligencia-artificial.md](docs/09-inteligencia-artificial.md) | Aplicación de la IA: análisis de la norma, recomendaciones con Gemini ancladas a la norma y su medición |
| [docs/entrega-final/](docs/entrega-final/) | Documento de la entrega final |
| [Documento de requerimientos diligenciado](docs/Requerimientos%20Aplicacion%20ICA%20-%20Cumplimiento%20Conejos.docx) | Documento del curso con el estado de cada requerimiento ([PDF](docs/Requerimientos%20Aplicacion%20ICA%20-%20Cumplimiento%20Conejos.pdf)) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Flujo de trabajo con Git |

## Ejecución local

Requisitos: **Node.js 22+** y npm.

```bash
# 1. API (http://localhost:3000/api)
cd backend
cp .env.example .env          # ajustar si es necesario
npm install
npm run start:dev

# 2. Web (http://localhost:4200) — en otra terminal
cd frontend
npm install
npm start
```

Al iniciar por primera vez, la API crea la base de datos SQLite (`backend/data/ica.sqlite`) y carga datos de prueba:
roles, catálogos de Colombia, la especie **Conejos** con su lista de chequeo y dos fincas de ejemplo.

- **Checklist v2 (vigente):** alineado con la Resolución 205 de 2022 y el Manual MN-IDP-05: 5 dimensiones, 60 indicadores, cada uno con su numeral
  de la norma; los valores que la norma no fija quedan como *referencia técnica* (no puntúan). La v1 (38 indicadores) se conserva para las
  evaluaciones anteriores. En una base de datos existente, la v2 se crea y publica sola al iniciar la API.
- **Datos de demostración:** 6 fincas más y 12 evaluaciones diligenciadas con la v2 (finalizadas, validadas y cerradas) para el tablero y las
  estadísticas. Se cargan una sola vez, en segundo plano; se desactivan con `SEED_DEMO=false`. Para recargarlos desde cero, borrar
  `backend/data/ica.sqlite` y reiniciar la API.

### Usuarios de prueba (solo desarrollo)

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@ica.test` | `Admin123*` |
| Evaluador | `evaluador@ica.test` | `Evaluador123*` |
| Consultor externo | `consultor@ica.test` | `Consultor123*` |

### Variables relevantes (`backend/.env`)

- `SEED_DEMO`: `true` (por defecto) carga los datos de demostración; `false` no los carga.
- `GEMINI_API_KEY`: clave de Google AI Studio / Vertex. **Sin clave** las recomendaciones se generan por reglas (RNF26).
- `SMTP_*`: servidor de correo. **Sin SMTP** los correos (recuperación, certificados, notificaciones) se muestran en la consola de la API.
- `DB_TYPE=postgres` + `DB_*`: usar PostgreSQL / Cloud SQL en lugar de SQLite.

### Pruebas

```bash
cd backend && npm test        # 26 pruebas: motor de puntajes, checklist v2 y estadística
```

## Flujo principal

1. **Evaluador** registra la finca (ubicación, especies e inventario por categoría).
2. Crea una evaluación → se carga automáticamente la lista de chequeo vigente de conejos.
3. Diligencia por secciones (alimentación, instalaciones, sanidad, comportamiento, manejo) con observaciones y evidencias; guarda parcialmente.
4. Al finalizar se calculan puntajes, nivel de bienestar, diagnóstico, alertas críticas y recomendaciones con IA.
5. Ajusta recomendaciones y arma el **plan de mejora** (responsable, prioridad, plazo).
6. **Administrador** valida (o devuelve con observación), emite el **certificado** si cumple y cierra.
7. **Consultor** consulta resultados validados, tablero, comparaciones y reportes PDF/CSV.
8. **Estadísticas:** estadística descriptiva del puntaje, cumplimiento por indicador y por libertad, alertas críticas y correlaciones.

## Despliegue en Google Cloud

```bash
gcloud builds submit --config cloudbuild.yaml --substitutions=_REGION=us-central1,_ENV=dev
```

Prerrequisitos: Artifact Registry `ica-bienestar`, instancia Cloud SQL `ica-<env>`, bucket `<proyecto>-ica-evidencias-<env>`
y secretos `ica-db-password`, `ica-jwt-secret`, `ica-gemini-key` en Secret Manager. Ver [docs/01-arquitectura.md](docs/01-arquitectura.md).
