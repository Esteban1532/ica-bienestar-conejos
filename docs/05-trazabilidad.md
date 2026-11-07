# Matriz de trazabilidad de requerimientos

Estado: ✅ implementado · 🟡 parcial / preparado · ⏳ pendiente

| ID | Requerimiento | Estado | Backend | Frontend |
|---|---|---|---|---|
| RF01 | Autenticación | ✅ | `auth/` `POST /api/auth/login` | `features/auth/login` |
| RF02 | Gestión de roles | ✅ | `usuarios/` roles ADMIN, EVALUADOR, CONSULTOR | `admin/usuarios` |
| RF03 | Registro de usuarios | ✅ | `POST/PATCH /api/usuarios` | `admin/usuarios` |
| RF04 | Recuperación de acceso | ✅ | `POST /api/auth/recuperar`, `/restablecer` | `auth/recuperar`, `auth/restablecer` |
| RF05 | Gestión de fincas | ✅ | `fincas/` CRUD | `fincas/*` |
| RF06 | Ubicación de finca | ✅ | departamento, municipio, vereda, dirección, coordenadas | `finca-form` (+ geolocalización) |
| RF07 | Especies por finca | ✅ | relación `finca_especies` | `finca-form` |
| RF08 | Inventario animal | ✅ | `inventario_animal` | `finca-form`, `finca-detalle` |
| RF09 | Checklist por especie | ✅ | `checklists/` | `parametrizacion` |
| RF10 | Criterios, indicadores, preguntas | ✅ | dimensiones → criterios → preguntas | `parametrizacion` |
| RF11 | Ponderaciones | ✅ | `peso` en dimensión, criterio y pregunta | `parametrizacion` |
| RF12 | Tipos de respuesta | ✅ | SI_NO, UNICA, MULTIPLE, ESCALA, NUMERICA, TEXTO, EVIDENCIA | `shared/pregunta-input` |
| RF13 | Crear evaluación | ✅ | `POST /api/evaluaciones` | `evaluacion-nueva` |
| RF14 | Checklist automático | ✅ | versión vigente de la especie | `evaluacion-nueva` |
| RF15 | Registro por secciones | ✅ | `seccionActual` | `evaluacion-form` (pasos) |
| RF16 | Guardado parcial con fecha/hora | ✅ | `PATCH /respuestas`, `ultimoGuardado` | botón + autoguardado 60 s |
| RF17 | Validación de obligatorios | ✅ | `GET /faltantes`, bloqueo al finalizar | revisión y resaltado |
| RF18 | Observaciones | ✅ | por pregunta y general | `evaluacion-form` |
| RF19 | Evidencias | ✅ | `POST /evaluaciones/:id/evidencias` (foto, PDF, DOCX, video) | adjuntar por pregunta y general |
| RF20 | Cálculo de puntajes | ✅ | `MotorPuntajeService` | `resultados` |
| RF21 | Nivel de bienestar | ✅ | Excelente…Crítico | `NivelBadge` |
| RF22 | Diagnóstico | ✅ | fortalezas, incumplimientos, alertas, oportunidades | `resultados` |
| RF23 | Hallazgos críticos | ✅ | preguntas `critica`, orden por riesgo | alerta destacada |
| RF24 | Recomendaciones con IA | ✅ | `IaService` (Gemini) | `resultados › Recomendaciones` |
| RF25 | Recomendaciones contextualizadas | ✅ | prompt con especie, sistema productivo, tipo de productor y resultados | — |
| RF26 | Edición de recomendaciones | ✅ | `PATCH /recomendaciones/:id` | editar / agregar manual |
| RF27 | Plan de mejora | ✅ | `acciones_mejora` | `resultados › Plan de mejora` |
| RF28 | Historial | ✅ | `GET /evaluaciones?fincaId&especieId…` | `finca-detalle`, `evaluaciones-lista` |
| RF29 | Comparación | ✅ | `GET /evaluaciones/comparar?ids=` | `comparar` |
| RF30 | Tablero | ✅ | `GET /reportes/tablero` | `dashboard` |
| RF31 | Reporte PDF | ✅ | `GET /reportes/evaluaciones/:id/pdf` | botón "Reporte PDF" |
| RF32 | Exportación CSV/Excel | ✅ | `GET /reportes/evaluaciones.csv` | botón "Exportar CSV" |
| RF33 | Búsqueda y filtrado | ✅ | filtros en fincas y evaluaciones | listas con filtros |
| RF34 | Trazabilidad | ✅ | `auditoria` | `admin/auditoria` |
| RF35 | Catálogos | ✅ | `catalogo_items` | `admin/catalogos` |
| RF36 | Estados de evaluación | ✅ | BORRADOR → EN_PROCESO → FINALIZADA → VALIDADA → CERRADA o CERTIFICADA | acciones Validar / Devolver / Cerrar / Certificar |
| RF38 | Certificación por correo | ✅ | `POST /reportes/evaluaciones/:id/certificado` | botón "Certificar" |
| RF38b | Multi-especie activar/desactivar | ✅ | `especies.activa` | `admin/catalogos` |
| RF40 | Notificaciones | ✅ | en plataforma + correo | campana en la barra superior |

## Historias agregadas en la entrega final

| HU | Qué se hizo | Backend | Frontend | Pruebas |
|---|---|---|---|---|
| HU-01 | Checklist v2 alineado con la Res. 205 de 2022 (60 indicadores, numeral por pregunta) | `database/seeds/checklist-conejos-v2.ts`, `SeedService.sincronizarChecklistNorma` | `parametrizacion` (campo numeral), `evaluacion-form` (insignia) | `checklist-conejos-v2.spec.ts` |
| HU-02 | Altura de jaulas ≥ 60 cm (numeral 8 f), mínimo estricto | `config.estricto` en `MotorPuntajeService.puntuar` | casilla "Valor normativo estricto" | `motor-puntaje.spec.ts`, `checklist-conejos-v2.spec.ts` |
| HU-03 | Referencias técnicas (I1, I2, I6, S4, S5, M3) con peso 0 y sin alertas; I10 reformulado | `preguntas.referenciaTecnica`, `diagnostico.referenciasTecnicas` | insignia "Ref. técnica", sección en resultados | `motor-puntaje.spec.ts`, `checklist-conejos-v2.spec.ts` |
| HU-25 | Resultados estadísticos | `GET /api/reportes/estadisticas`, `reportes/estadistica.ts` | `features/estadisticas` (menú "Estadísticas") | `estadistica.spec.ts` |
| HU-26 | Informe de pruebas | `npm test` (Node test runner) | — | [08-pruebas.md](08-pruebas.md) |
| HU-27 | Datos de demostración (6 fincas, 12 evaluaciones con el checklist v2) | `database/datos-demo.service.ts` (`SEED_DEMO`) | — | — |
| HU-28 | Búsqueda y filtrado (RF33) | filtros existentes en `GET /evaluaciones` y `/fincas` | listas con filtros | casos CP-23 |

## No funcionales

| ID | Cómo se aborda |
|---|---|
| RNF01 | Frontend Angular. |
| RNF02 / RNFG01 | Dockerfiles + `cloudbuild.yaml` para Cloud Run. 🟡 (falta desplegar en el proyecto GCP del curso) |
| RNF03 | Modelo genérico por especie; índices en evaluaciones; API sin estado (escala horizontal en Cloud Run). |
| RNF05 / RNF06 | bcrypt, JWT, HTTPS, cifrado en reposo de Cloud SQL / Storage. |
| RNF07 | `RolesGuard` + alcance de datos por rol en servicios + `rolGuard` en rutas Angular. |
| RNF08 | Auditoría en creación, edición, guardado, finalización, validación, cierre y certificación. |
| RNF10 | El cálculo es en memoria (< 50 ms por evaluación estándar). |
| RNF12 / RNF13 / RNF14 / RNF29 | Sistema de diseño único (`styles.scss`), diseño responsivo, foco visible, etiquetas ARIA, enlace "saltar al contenido", contraste AA. |
| RNF15 / RNF16 | Módulos por dominio; componentes compartidos reutilizables entre especies. |
| RNF17 / RNF28 | Checklist en base de datos, versionado y clonable. |
| RNF18 | Integración con Gemini API y SMTP; almacenamiento intercambiable. |
| RNF21 | DTO con class-validator; validación por tipo de respuesta. |
| RNF23 | GitHub Actions (build y pruebas) + Cloud Build. |
| RNF24 / RNFG07 | Configuración por variables de entorno: SQLite ↔ PostgreSQL. |
| RNF25 / RNF26 | Aviso de "apoyo a la decisión", marca de origen y revisión; respaldo por reglas si la IA falla. |
| RNFG06 | `.env` fuera de Git; Secret Manager en GCP. |
