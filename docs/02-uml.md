# Diseño UML

Diagramas en [Mermaid](https://mermaid.js.org/) (GitHub los renderiza automáticamente).

## 1. Diagrama de casos de uso

```mermaid
flowchart LR
    ADM([👤 Administrador])
    EVA([👤 Evaluador])
    CON([👤 Consultor externo])
    IA[[🤖 Servicio IA<br/>Gemini · Google Cloud]]
    MAIL[[✉ Servicio de correo]]

    subgraph SIS["Aplicación ICA – Bienestar Animal"]
        direction TB
        UC1((Iniciar sesión / recuperar contraseña))
        UC2((Gestionar usuarios y roles))
        UC3((Gestionar catálogos y especies))
        UC4((Parametrizar checklist por especie))
        UC5((Gestionar fincas, ubicación e inventario))
        UC6((Crear evaluación))
        UC7((Diligenciar evaluación por secciones))
        UC8((Adjuntar evidencias))
        UC9((Finalizar y calcular puntajes))
        UC10((Generar diagnóstico))
        UC11((Generar recomendaciones IA))
        UC12((Ajustar recomendaciones / plan de mejora))
        UC13((Validar, devolver o cerrar evaluación))
        UC14((Emitir certificado))
        UC15((Consultar historial y comparar))
        UC16((Ver tablero / exportar CSV / PDF))
        UC17((Consultar auditoría))
    end

    ADM --- UC1 & UC2 & UC3 & UC4 & UC13 & UC14 & UC17
    EVA --- UC1 & UC5 & UC6 & UC7 & UC8 & UC9 & UC12
    CON --- UC1 & UC15 & UC16
    ADM --- UC15 & UC16
    EVA --- UC15 & UC16
    UC9 -. include .-> UC10
    UC9 -. include .-> UC11
    UC11 --- IA
    UC14 --- MAIL
    UC1 --- MAIL
```

> El **Administrador** hereda las capacidades del Evaluador (también puede registrar fincas y evaluar).

## 2. Diagrama de clases (dominio)

```mermaid
classDiagram
    direction LR
    class Rol {
        +id
        +codigo: ADMIN-EVALUADOR-CONSULTOR
        +nombre
    }
    class Usuario {
        +id
        +nombre
        +email
        -passwordHash
        +activo
        -resetToken
        -resetExpira
    }
    class Especie {
        +id
        +codigo
        +nombre
        +nombreCientifico
        +activa
    }
    class CatalogoItem {
        +id
        +tipo
        +codigo
        +nombre
        +activo
    }
    class Finca {
        +id
        +nombre
        +registroIca
        +propietario
        +vereda
        +direccion
        +latitud
        +longitud
        +areaHectareas
    }
    class InventarioAnimal {
        +id
        +categoria
        +rangoEdad
        +cantidad
    }
    class Checklist {
        +id
        +nombre
        +version
        +activa
        +umbralCertificacion
        +fuente
    }
    class Dimension {
        +id
        +nombre
        +orden
        +peso
    }
    class Criterio {
        +id
        +nombre
        +orden
        +peso
    }
    class Pregunta {
        +id
        +codigo
        +enunciado
        +tipo: TipoRespuesta
        +opciones
        +config
        +peso
        +obligatoria
        +critica
        +recomendacion
    }
    class Evaluacion {
        +id
        +estado: EstadoEvaluacion
        +fechaVisita
        +ultimoGuardado
        +seccionActual
        +puntajeTotal
        +nivel
        +diagnostico
        +finalizar()
        +cambiarEstado()
    }
    class Respuesta {
        +id
        +valor
        +puntaje
        +observacion
    }
    class Evidencia {
        +id
        +nombreOriginal
        +ruta
        +mimeType
        +tamanoBytes
    }
    class Recomendacion {
        +id
        +titulo
        +texto
        +origen: IA-REGLAS-MANUAL
        +prioridad
        +revisada
    }
    class AccionMejora {
        +id
        +descripcion
        +responsable
        +prioridad
        +plazo
        +estado
    }
    class Certificado {
        +id
        +codigo
        +puntaje
        +enviadoA
    }
    class Auditoria {
        +id
        +accion
        +entidad
        +entidadId
        +detalle
        +fecha
    }
    class Notificacion {
        +id
        +titulo
        +mensaje
        +enlace
        +leida
    }
    class MotorPuntajeService {
        +puntuar(pregunta, valor) number
        +calcular(checklist, puntajes) Resultado
        +clasificar(puntaje, alertas) string
    }
    class IaService { +recomendar(evaluacion) RecomendacionIa[] }

    Usuario "*" --> "1" Rol
    CatalogoItem "*" --> "0..1" CatalogoItem : padre
    Finca "*" --> "0..1" CatalogoItem : municipio / departamento / tipoProductor / sistemaProductivo
    Finca "*" -- "*" Especie
    Finca "1" *-- "*" InventarioAnimal
    InventarioAnimal "*" --> "1" Especie
    Checklist "*" --> "1" Especie
    Checklist "1" *-- "*" Dimension
    Dimension "1" *-- "*" Criterio
    Criterio "1" *-- "*" Pregunta
    Evaluacion "*" --> "1" Finca
    Evaluacion "*" --> "1" Especie
    Evaluacion "*" --> "1" Checklist : versión usada
    Evaluacion "*" --> "1" Usuario : evaluador
    Evaluacion "1" *-- "*" Respuesta
    Respuesta "*" --> "1" Pregunta
    Evaluacion "1" *-- "*" Evidencia
    Evidencia "*" --> "0..1" Pregunta
    Evaluacion "1" *-- "*" Recomendacion
    Evaluacion "1" *-- "*" AccionMejora
    AccionMejora "*" --> "0..1" Recomendacion
    Evaluacion "1" -- "0..1" Certificado
    Auditoria "*" --> "0..1" Usuario
    Notificacion "*" --> "1" Usuario
    MotorPuntajeService ..> Checklist
    MotorPuntajeService ..> Evaluacion
    IaService ..> Evaluacion
```

## 3. Diagrama de estados de una evaluación (RF36)

```mermaid
stateDiagram-v2
    [*] --> BORRADOR : crear (RF13)
    BORRADOR --> EN_PROCESO : guardar respuestas (RF16)
    EN_PROCESO --> EN_PROCESO : guardado parcial
    EN_PROCESO --> FINALIZADA : finalizar [obligatorias completas] (RF17)
    FINALIZADA --> VALIDADA : validar (Admin)
    FINALIZADA --> EN_PROCESO : devolver con observación (Admin)
    VALIDADA --> EN_PROCESO : devolver (Admin)
    VALIDADA --> CERRADA : cerrar (Admin)
    VALIDADA --> CERTIFICADA : certificar [puntaje ≥ umbral y sin alertas críticas] (RF38)
    CERRADA --> CERTIFICADA : certificar [puntaje ≥ umbral y sin alertas críticas] (RF38)
    CERRADA --> [*]
    CERTIFICADA --> [*]
```

## 4. Diagrama de secuencia: finalizar evaluación

```mermaid
sequenceDiagram
    autonumber
    actor E as Evaluador
    participant UI as Angular (EvaluacionForm)
    participant API as EvaluacionesController
    participant S as EvaluacionesService
    participant M as MotorPuntajeService
    participant R as RecomendacionesService
    participant IA as Gemini API (GCP)
    participant N as NotificacionesService
    participant DB as Base de datos

    E->>UI: Clic en "Finalizar evaluación"
    UI->>API: PATCH /evaluaciones/:id/respuestas (últimos cambios)
    UI->>API: POST /evaluaciones/:id/finalizar
    API->>S: finalizar(id, usuario)
    S->>DB: preguntas obligatorias sin responder
    alt Faltan obligatorias
        S-->>UI: 400 { faltantes[] }
    else Completa
        S->>M: calcular(checklist, puntajes)
        M-->>S: puntajeTotal, nivel, diagnóstico (fortalezas, incumplimientos, alertas)
        S->>DB: guardar evaluación (FINALIZADA) + auditoría
        S->>R: generar(id)
        R->>IA: prompt con especie, sistema productivo y hallazgos
        alt IA disponible
            IA-->>R: recomendaciones JSON
        else IA no disponible / sin clave (RNF26)
            R->>R: recomendaciones por reglas (parametrizadas)
        end
        R->>DB: guardar recomendaciones
        S->>N: notificar administradores (pendiente de validación)
        S-->>UI: evaluación con resultados
        UI-->>E: Pantalla de resultados
    end
```

## 5. Diagrama de actividades: diligenciamiento

```mermaid
flowchart TD
    A([Inicio]) --> B[Seleccionar finca y especie]
    B --> C{¿Especie activa y<br/>checklist vigente?}
    C -- No --> X[Mostrar error] --> B
    C -- Sí --> D[Crear evaluación con versión vigente]
    D --> E[Responder sección i]
    E --> F[Registrar observaciones / evidencias]
    F --> G[Guardar avance: fecha y hora]
    G --> H{¿Más secciones?}
    H -- Sí --> E
    H -- No --> I[Revisión]
    I --> J{¿Obligatorias completas?}
    J -- No --> K[Resaltar faltantes] --> E
    J -- Sí --> L[Finalizar: puntajes, nivel, diagnóstico, recomendaciones]
    L --> M[Revisar recomendaciones IA y crear plan de mejora]
    M --> N([Fin])
```

## 6. Diagrama de componentes

```mermaid
flowchart LR
    subgraph FE["Frontend · Angular 22"]
        CORE[core<br/>ApiService · AuthService<br/>guards · interceptor]
        SH[shared<br/>PreguntaInput · Barras · Badges]
        FEAT[features<br/>auth · dashboard · fincas · evaluaciones<br/>parametrizacion · admin]
        FEAT --> CORE & SH
    end
    subgraph BE["Backend · NestJS 11"]
        AUTH[auth + usuarios]
        CAT[catalogos]
        FIN[fincas]
        CHK[checklists]
        EVA[evaluaciones<br/>MotorPuntaje]
        REC[recomendaciones<br/>IaService]
        REP[reportes<br/>PDF · CSV · tablero]
        AUD[auditoria]
        NOT[notificaciones + mail]
        EVA --> CHK & FIN & REC & NOT & AUD
        REP --> EVA & REC
    end
    FE -- "REST /api + JWT" --> BE
    BE -- TypeORM --> DB[(PostgreSQL · Cloud SQL<br/>SQLite en desarrollo)]
    EVA -- archivos --> GCS[(Cloud Storage)]
    REC -- HTTPS --> GEM[Gemini API]
    NOT -- SMTP --> SMTP[Correo]
```
