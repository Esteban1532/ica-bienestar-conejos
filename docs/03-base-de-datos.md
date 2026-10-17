# Diseño de base de datos

- **Producción / pruebas:** PostgreSQL 15 administrado en **Cloud SQL** (RNFG03).
- **Desarrollo:** SQLite embebido (sql.js), sin instalación. El mismo modelo TypeORM sirve para ambos (RNF24).
- Script DDL completo: [`db/schema.sql`](db/schema.sql).

## Modelo entidad-relación

```mermaid
erDiagram
    roles ||--o{ usuarios : "tiene"
    usuarios ||--o{ evaluaciones : "evalúa"
    usuarios ||--o{ auditoria : "ejecuta"
    usuarios ||--o{ notificaciones : "recibe"
    usuarios ||--o{ fincas : "registra"
    catalogo_items ||--o{ catalogo_items : "padre"
    catalogo_items ||--o{ fincas : "municipio/departamento/tipo/sistema"
    fincas ||--o{ finca_especies : ""
    especies ||--o{ finca_especies : ""
    fincas ||--o{ inventario_animal : "posee"
    especies ||--o{ inventario_animal : ""
    especies ||--o{ checklists : "se evalúa con"
    checklists ||--o{ dimensiones : "contiene"
    dimensiones ||--o{ criterios : "contiene"
    criterios ||--o{ preguntas : "contiene"
    fincas ||--o{ evaluaciones : "es evaluada"
    especies ||--o{ evaluaciones : ""
    checklists ||--o{ evaluaciones : "versión usada"
    evaluaciones ||--o{ respuestas : "registra"
    preguntas ||--o{ respuestas : ""
    evaluaciones ||--o{ evidencias : "adjunta"
    preguntas |o--o{ evidencias : ""
    evaluaciones ||--o{ recomendaciones : "genera"
    evaluaciones ||--o{ acciones_mejora : "plan de mejora"
    recomendaciones |o--o{ acciones_mejora : "origina"
    evaluaciones ||--o| certificados : "certifica"

    roles {
        int id PK
        varchar codigo UK
        varchar nombre
        text descripcion
    }
    usuarios {
        int id PK
        varchar nombre
        varchar email UK
        varchar passwordHash
        int rolId FK
        bool activo
        varchar resetToken
        timestamp resetExpira
    }
    especies {
        int id PK
        varchar codigo UK
        varchar nombre
        varchar nombreCientifico
        bool activa
    }
    catalogo_items {
        int id PK
        varchar tipo
        varchar codigo
        varchar nombre
        int padreId FK
        bool activo
    }
    fincas {
        int id PK
        varchar nombre
        varchar registroIca
        varchar propietario
        varchar documentoPropietario
        varchar telefono
        varchar email
        int departamentoId FK
        int municipioId FK
        varchar vereda
        varchar direccion
        real latitud
        real longitud
        real areaHectareas
        int tipoProductorId FK
        int sistemaProductivoId FK
        int creadoPorId FK
    }
    finca_especies {
        int fincasId PK
        int especiesId PK
    }
    inventario_animal {
        int id PK
        int fincaId FK
        int especieId FK
        varchar categoria
        varchar rangoEdad
        int cantidad
    }
    checklists {
        int id PK
        int especieId FK
        varchar nombre
        int version
        text fuente
        bool activa
        real umbralCertificacion
    }
    dimensiones {
        int id PK
        int checklistId FK
        varchar nombre
        text descripcion
        int orden
        real peso
    }
    criterios {
        int id PK
        int dimensionId FK
        varchar nombre
        int orden
        real peso
    }
    preguntas {
        int id PK
        int criterioId FK
        varchar codigo
        text enunciado
        text ayuda
        varchar tipo
        json opciones
        json config
        real peso
        bool obligatoria
        bool critica
        text recomendacion
        int orden
    }
    evaluaciones {
        int id PK
        int fincaId FK
        int especieId FK
        int checklistId FK
        int evaluadorId FK
        varchar estado
        timestamp fechaVisita
        timestamp ultimoGuardado
        timestamp fechaFinalizacion
        int seccionActual
        text observacionGeneral
        real puntajeTotal
        varchar nivel
        json diagnostico
    }
    respuestas {
        int id PK
        int evaluacionId FK
        int preguntaId FK
        json valor
        real puntaje
        text observacion
    }
    evidencias {
        int id PK
        int evaluacionId FK
        int preguntaId FK
        varchar nombreOriginal
        varchar ruta
        varchar mimeType
        int tamanoBytes
        int subidoPorId FK
    }
    recomendaciones {
        int id PK
        int evaluacionId FK
        varchar titulo
        text texto
        varchar origen
        varchar prioridad
        varchar dimension
        bool revisada
    }
    acciones_mejora {
        int id PK
        int evaluacionId FK
        int recomendacionId FK
        text descripcion
        varchar responsable
        varchar prioridad
        timestamp plazo
        varchar estado
    }
    certificados {
        int id PK
        int evaluacionId FK
        varchar codigo UK
        real puntaje
        varchar enviadoA
    }
    auditoria {
        int id PK
        int usuarioId FK
        varchar accion
        varchar entidad
        int entidadId
        json detalle
        timestamp fecha
    }
    notificaciones {
        int id PK
        int usuarioId FK
        varchar titulo
        text mensaje
        varchar enlace
        bool leida
    }
```

> Todas las tablas (salvo `auditoria`, `roles` y `finca_especies`) incluyen además `creadoEn` y `actualizadoEn`.

## Decisiones de diseño

| Decisión | Justificación |
|---|---|
| Checklist en 4 niveles `checklists → dimensiones → criterios → preguntas` | Cumple RF10 (criterios, subcriterios/indicadores, preguntas) y RF11 (pesos en cada nivel). La pregunta es el **indicador** evaluable. |
| Checklist **versionado** por especie (`version`, `activa`) y la evaluación guarda `checklistId` | RNF28: modificar la parametrización no altera evaluaciones ya realizadas. Una versión con evaluaciones no se edita: se clona. |
| `opciones` y `config` en JSON | RF12/RNF17: cada tipo de respuesta guarda su configuración (opciones con puntaje 0–1, escala min/max, rango óptimo numérico) sin tablas por tipo. |
| `respuestas.puntaje` normalizado 0–1 | Permite recalcular y comparar entre especies; el total se obtiene por promedio ponderado (pregunta → criterio → dimensión → total). |
| `evaluaciones.diagnostico` en JSON | Instantánea inmutable del resultado (por dimensión, fortalezas, incumplimientos, alertas) para historial y comparación (RF28, RF29) rápidos. |
| `catalogo_items` genérico con `tipo` y `padre` | RF35: un único CRUD para municipios (jerarquía con departamento), tipos de productor, sistemas productivos y categorías animales. |
| `auditoria` independiente sin FK obligatoria | RF34/RNF08: la bitácora se conserva aunque se eliminen registros de negocio. |
| `evidencias.ruta` | El archivo vive fuera de la BD (Cloud Storage en GCP, carpeta local en desarrollo) — RNF11/RNFG02. |
| Contraseñas con **bcrypt** y token de recuperación con vencimiento | RNF05/RF04. |

## Reglas de cálculo (RF20–RF23)

| Tipo | Puntaje de la respuesta (0–1) |
|---|---|
| SI_NO | Sí = 1, No = 0, No aplica = excluida |
| UNICA | puntaje de la opción elegida |
| MULTIPLE | suma de puntajes de las opciones elegidas (máx. 1) |
| ESCALA | (valor − min) / (max − min) |
| NUMERICA | 1 dentro del rango óptimo; fuera, penalización proporcional a la desviación |
| EVIDENCIA | 1 si hay al menos un archivo |
| TEXTO | no puntúa |

- **Niveles:** Excelente ≥ 90 · Bueno ≥ 75 · Aceptable ≥ 60 · Deficiente ≥ 40 · Crítico < 40.
- Una **alerta crítica** (pregunta crítica con puntaje < 50 %) impide clasificar por encima de *Aceptable* y bloquea la certificación.
- **Certificación:** estado VALIDADA, puntaje ≥ `umbralCertificacion` (80 por defecto) y sin alertas críticas.
