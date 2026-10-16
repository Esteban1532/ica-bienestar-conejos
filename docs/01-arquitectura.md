# Arquitectura

## Stack

| Capa | Tecnología | Requisito |
|---|---|---|
| Frontend | Angular 22 (componentes standalone, signals, lazy loading) | RNF01, RNF13, RNF16 |
| API | NestJS 11 + TypeORM, validación con class-validator | RNF15, RNF21 |
| Autenticación | JWT (Passport) + bcrypt, guard global y guard por rol | RF01, RNF05, RNF07 |
| Base de datos | PostgreSQL en Cloud SQL (SQLite en desarrollo) | RNFG03, RNF24 |
| Evidencias | Cloud Storage (carpeta local en desarrollo) | RNF11, RNFG02 |
| IA | Gemini API (Google AI) con respaldo por reglas | RF24, RNFG04, RNF26 |
| Reportes | PDFKit (PDF) y CSV UTF-8 compatible con Excel | RF31, RF32 |
| Despliegue | Cloud Run (API y web) + Cloud Build | RNFG01, RNF23 |
| Observabilidad | Cloud Logging / Error Reporting (logs de NestJS) | RNF22, RNFG05 |
| Secretos | Secret Manager → variables de entorno | RNFG06 |

## Despliegue en Google Cloud

```mermaid
flowchart LR
    U[Usuarios<br/>PC · tableta · móvil] -->|HTTPS| LB[Cloud Run<br/>ica-web · Nginx + Angular]
    LB -->|/api| API[Cloud Run<br/>ica-api · NestJS]
    API --> SQL[(Cloud SQL<br/>PostgreSQL)]
    API --> GCS[(Cloud Storage<br/>bucket evidencias)]
    API --> GEM[Gemini API]
    API --> SMTP[SMTP / SendGrid]
    SM[Secret Manager<br/>JWT_SECRET · DB_PASSWORD · GEMINI_API_KEY] -.-> API
    API -.logs.-> LOG[Cloud Logging<br/>Error Reporting]
    GH[GitHub] -->|push main| CB[Cloud Build] -->|imágenes| AR[Artifact Registry] --> LB & API
```

**Ambientes (RNFG07):** `dev`, `test` y `prod` son proyectos/servicios de Cloud Run independientes, cada uno con su
instancia de Cloud SQL y bucket; la configuración se inyecta por variables de entorno (ver `backend/.env.example`).

## Organización del código

```
ica-bienestar-conejos/
├── backend/                     API REST (NestJS)
│   └── src/
│       ├── common/              decoradores, guards, enums, servicio de correo, entidad base
│       ├── database/            configuración portable de BD y carga inicial (seed)
│       │   └── seeds/checklist-conejos.ts   ← lista de chequeo de la especie
│       └── modules/             un módulo por dominio:
│           ├── auth/            login, JWT, recuperación de contraseña
│           ├── usuarios/        usuarios y roles
│           ├── catalogos/       especies y catálogos genéricos
│           ├── fincas/          fincas, ubicación e inventario
│           ├── checklists/      parametrización versionada
│           ├── evaluaciones/    flujo de evaluación, evidencias, motor de puntajes
│           ├── recomendaciones/ IA (Gemini), reglas y plan de mejora
│           ├── reportes/        tablero, CSV, PDF y certificados
│           ├── auditoria/       bitácora
│           └── notificaciones/  notificaciones en plataforma y correo
├── frontend/                    SPA Angular
│   └── src/app/
│       ├── core/                servicios transversales (API, auth, guards, interceptor, modelos)
│       ├── layout/              estructura (menú lateral, barra superior, notificaciones)
│       ├── shared/              componentes reutilizables (PreguntaInput, Barras, Badges)
│       └── features/            pantallas por módulo funcional
└── docs/                        UML, base de datos, interfaz y trazabilidad
```

Cada módulo backend sigue la misma estructura: `*.entity.ts` (modelo), `*.dto.ts` (validación de entrada),
`*.service.ts` (reglas de negocio), `*.controller.ts` (endpoints) y `*.module.ts` (inyección de dependencias).

## Extensibilidad multi-especie (RNF30)

Otro grupo de estudiantes puede agregar su especie **sin modificar código**:
1. *Catálogos → Especies*: crear la especie.
2. *Parametrización*: crear su lista de chequeo (dimensiones, criterios, preguntas, pesos, tipos de respuesta) y publicarla.
3. *Catálogos → Especies*: activarla.

El formulario de evaluación, el motor de puntajes, el diagnóstico, las recomendaciones y los reportes son genéricos.
Opcionalmente puede versionar su checklist como semilla en `backend/src/database/seeds/`.

## Seguridad

- Contraseñas con bcrypt (10 rondas); JWT firmado con `JWT_SECRET` y expiración configurable.
- Guard global: todo endpoint exige token salvo `@Public()`; `@Roles()` restringe por rol.
- Alcance de datos por rol: el evaluador solo ve/edita sus evaluaciones; el consultor solo ve evaluaciones validadas o cerradas.
- `ValidationPipe` con `whitelist`: se descartan propiedades no declaradas en los DTO.
- Evidencias: tipos MIME permitidos y tamaño máximo (25 MB); se descargan solo autenticado.
- Secretos fuera del código (`.env` excluido de Git; Secret Manager en GCP).
- Cifrado en tránsito con HTTPS (Cloud Run) y en reposo (Cloud SQL y Cloud Storage cifran por defecto).
