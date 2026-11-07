-- =============================================================================
--  ICA · Aplicación de Bienestar Animal (especie: conejos)
--  Esquema de base de datos para PostgreSQL 15 (Cloud SQL)
--  Equivalente al modelo TypeORM de backend/src/modules/**/*.entity.ts
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------- Seguridad
CREATE TABLE roles (
    id           SERIAL PRIMARY KEY,
    codigo       VARCHAR(20)  NOT NULL UNIQUE CHECK (codigo IN ('ADMIN', 'EVALUADOR', 'CONSULTOR')),
    nombre       VARCHAR(60)  NOT NULL,
    descripcion  TEXT
);

CREATE TABLE usuarios (
    id             SERIAL PRIMARY KEY,
    nombre         VARCHAR(120) NOT NULL,
    email          VARCHAR(120) NOT NULL UNIQUE,
    "passwordHash" VARCHAR      NOT NULL,              -- bcrypt (RNF05)
    "rolId"        INT          NOT NULL REFERENCES roles (id),
    activo         BOOLEAN      NOT NULL DEFAULT TRUE,
    "resetToken"   VARCHAR,                             -- RF04
    "resetExpira"  TIMESTAMP,
    "creadoEn"      TIMESTAMP   NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP   NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Catálogos (RF35, RF38)
CREATE TABLE especies (
    id                 SERIAL PRIMARY KEY,
    codigo             VARCHAR(30)  NOT NULL UNIQUE,
    nombre             VARCHAR(80)  NOT NULL,
    "nombreCientifico" VARCHAR(120),
    activa             BOOLEAN      NOT NULL DEFAULT TRUE,
    "creadoEn"         TIMESTAMP    NOT NULL DEFAULT now(),
    "actualizadoEn"    TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE TABLE catalogo_items (
    id              SERIAL PRIMARY KEY,
    tipo            VARCHAR(30)  NOT NULL CHECK (tipo IN ('DEPARTAMENTO', 'MUNICIPIO', 'TIPO_PRODUCTOR', 'SISTEMA_PRODUCTIVO', 'CATEGORIA_ANIMAL')),
    codigo          VARCHAR(30)  NOT NULL,
    nombre          VARCHAR(120) NOT NULL,
    "padreId"       INT REFERENCES catalogo_items (id) ON DELETE SET NULL,
    activo          BOOLEAN      NOT NULL DEFAULT TRUE,
    "creadoEn"      TIMESTAMP    NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP    NOT NULL DEFAULT now(),
    UNIQUE (tipo, codigo)
);

-- ---------------------------------------------------------------- Fincas (RF05-RF08)
CREATE TABLE fincas (
    id                     SERIAL PRIMARY KEY,
    nombre                 VARCHAR(120) NOT NULL,
    "registroIca"          VARCHAR(30),
    propietario            VARCHAR(120) NOT NULL,
    "documentoPropietario" VARCHAR(20),
    telefono               VARCHAR(30),
    email                  VARCHAR(120),
    "departamentoId"       INT REFERENCES catalogo_items (id),
    "municipioId"          INT REFERENCES catalogo_items (id),
    vereda                 VARCHAR(120),
    direccion              VARCHAR(200),
    latitud                REAL CHECK (latitud BETWEEN -90 AND 90),
    longitud               REAL CHECK (longitud BETWEEN -180 AND 180),
    "areaHectareas"        REAL CHECK ("areaHectareas" >= 0),
    "tipoProductorId"      INT REFERENCES catalogo_items (id),
    "sistemaProductivoId"  INT REFERENCES catalogo_items (id),
    "creadoPorId"          INT REFERENCES usuarios (id),
    "creadoEn"             TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn"        TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE finca_especies (
    "fincasId"   INT NOT NULL REFERENCES fincas (id)   ON DELETE CASCADE,
    "especiesId" INT NOT NULL REFERENCES especies (id) ON DELETE CASCADE,
    PRIMARY KEY ("fincasId", "especiesId")
);

CREATE TABLE inventario_animal (
    id              SERIAL PRIMARY KEY,
    "fincaId"       INT NOT NULL REFERENCES fincas (id) ON DELETE CASCADE,
    "especieId"     INT NOT NULL REFERENCES especies (id),
    categoria       VARCHAR(80) NOT NULL,
    "rangoEdad"     VARCHAR(60),
    cantidad        INT NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Parametrización (RF09-RF12, RNF28)
CREATE TABLE checklists (
    id                    SERIAL PRIMARY KEY,
    "especieId"           INT NOT NULL REFERENCES especies (id),
    nombre                VARCHAR(160) NOT NULL,
    version               INT NOT NULL DEFAULT 1,
    fuente                TEXT,
    activa                BOOLEAN NOT NULL DEFAULT FALSE,
    "umbralCertificacion" REAL NOT NULL DEFAULT 80 CHECK ("umbralCertificacion" BETWEEN 0 AND 100),
    "creadoEn"            TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn"       TIMESTAMP NOT NULL DEFAULT now(),
    UNIQUE ("especieId", version)
);
-- Solo una versión vigente por especie
CREATE UNIQUE INDEX ux_checklist_vigente ON checklists ("especieId") WHERE activa;

CREATE TABLE dimensiones (
    id              SERIAL PRIMARY KEY,
    "checklistId"   INT NOT NULL REFERENCES checklists (id) ON DELETE CASCADE,
    nombre          VARCHAR(160) NOT NULL,
    descripcion     TEXT,
    orden           INT  NOT NULL DEFAULT 0,
    peso            REAL NOT NULL DEFAULT 1 CHECK (peso >= 0),
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE criterios (
    id              SERIAL PRIMARY KEY,
    "dimensionId"   INT NOT NULL REFERENCES dimensiones (id) ON DELETE CASCADE,
    nombre          VARCHAR(160) NOT NULL,
    orden           INT  NOT NULL DEFAULT 0,
    peso            REAL NOT NULL DEFAULT 1 CHECK (peso >= 0),
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE preguntas (
    id              SERIAL PRIMARY KEY,
    "criterioId"    INT NOT NULL REFERENCES criterios (id) ON DELETE CASCADE,
    codigo          VARCHAR(20),
    enunciado       TEXT NOT NULL,
    ayuda           TEXT,
    tipo            VARCHAR(20) NOT NULL CHECK (tipo IN ('SI_NO', 'UNICA', 'MULTIPLE', 'ESCALA', 'NUMERICA', 'TEXTO', 'EVIDENCIA')),
    opciones        TEXT,   -- JSON: [{ valor, etiqueta, puntaje 0-1 }]
    config          TEXT,   -- JSON: { min, max, optimoMin, optimoMax, unidad, estricto }
    peso            REAL    NOT NULL DEFAULT 1 CHECK (peso >= 0),
    obligatoria     BOOLEAN NOT NULL DEFAULT TRUE,
    critica         BOOLEAN NOT NULL DEFAULT FALSE,
    recomendacion   TEXT,
    "numeralNorma"  VARCHAR(60),                          -- numeral de la Res. 205/2022 - Manual MN-IDP-05
    "referenciaTecnica" BOOLEAN NOT NULL DEFAULT FALSE,  -- HU-03: valor sin respaldo normativo (no puntúa)
    orden           INT     NOT NULL DEFAULT 0,
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Evaluación (RF13-RF23, RF36)
CREATE TABLE evaluaciones (
    id                  SERIAL PRIMARY KEY,
    "fincaId"           INT NOT NULL REFERENCES fincas (id) ON DELETE CASCADE,
    "especieId"         INT NOT NULL REFERENCES especies (id),
    "checklistId"       INT NOT NULL REFERENCES checklists (id),
    "evaluadorId"       INT NOT NULL REFERENCES usuarios (id),
    estado              VARCHAR(20) NOT NULL DEFAULT 'BORRADOR'
                        CHECK (estado IN ('BORRADOR', 'EN_PROCESO', 'FINALIZADA', 'VALIDADA', 'CERRADA', 'CERTIFICADA')),
    "fechaVisita"       TIMESTAMP NOT NULL,
    "ultimoGuardado"    TIMESTAMP,
    "fechaFinalizacion" TIMESTAMP,
    "seccionActual"     INT NOT NULL DEFAULT 0,
    "observacionGeneral" TEXT,
    "puntajeTotal"      REAL CHECK ("puntajeTotal" BETWEEN 0 AND 100),
    nivel               VARCHAR(40),
    diagnostico         TEXT,  -- JSON con resultado por dimensión, fortalezas, incumplimientos y alertas
    "creadoEn"          TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn"     TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX ix_evaluaciones_finca   ON evaluaciones ("fincaId", "fechaVisita");
CREATE INDEX ix_evaluaciones_estado  ON evaluaciones (estado);

CREATE TABLE respuestas (
    id              SERIAL PRIMARY KEY,
    "evaluacionId"  INT NOT NULL REFERENCES evaluaciones (id) ON DELETE CASCADE,
    "preguntaId"    INT NOT NULL REFERENCES preguntas (id) ON DELETE CASCADE,
    valor           TEXT,  -- JSON
    puntaje         REAL CHECK (puntaje BETWEEN 0 AND 1),
    observacion     TEXT,
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now(),
    UNIQUE ("evaluacionId", "preguntaId")
);

CREATE TABLE evidencias (
    id               SERIAL PRIMARY KEY,
    "evaluacionId"   INT NOT NULL REFERENCES evaluaciones (id) ON DELETE CASCADE,
    "preguntaId"     INT REFERENCES preguntas (id) ON DELETE SET NULL,
    "nombreOriginal" VARCHAR(200) NOT NULL,
    ruta             VARCHAR(300) NOT NULL,   -- objeto en Cloud Storage
    "mimeType"       VARCHAR(80)  NOT NULL,
    "tamanoBytes"    INT NOT NULL,
    "subidoPorId"    INT REFERENCES usuarios (id),
    "analisisIa"     TEXT,                    -- JSON del análisis de la foto con IA (paso 4)
    "analisisModelo" VARCHAR(60),             -- modelo de Gemini que analizó la foto
    "analisisEstado" VARCHAR(20),             -- PENDIENTE | APLICADA | DESCARTADA (decisión del evaluador)
    "analizadoEn"    TIMESTAMP,
    "creadoEn"       TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn"  TIMESTAMP NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Recomendaciones y plan de mejora (RF24-RF27)
CREATE TABLE recomendaciones (
    id              SERIAL PRIMARY KEY,
    "evaluacionId"  INT NOT NULL REFERENCES evaluaciones (id) ON DELETE CASCADE,
    titulo          VARCHAR(200) NOT NULL,
    texto           TEXT NOT NULL,
    origen          VARCHAR(10) NOT NULL CHECK (origen IN ('IA', 'REGLAS', 'MANUAL')),
    prioridad       VARCHAR(10) NOT NULL DEFAULT 'MEDIA' CHECK (prioridad IN ('ALTA', 'MEDIA', 'BAJA')),
    dimension       VARCHAR(160),
    revisada        BOOLEAN NOT NULL DEFAULT FALSE,
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE acciones_mejora (
    id                SERIAL PRIMARY KEY,
    "evaluacionId"    INT NOT NULL REFERENCES evaluaciones (id) ON DELETE CASCADE,
    "recomendacionId" INT REFERENCES recomendaciones (id) ON DELETE SET NULL,
    descripcion       TEXT NOT NULL,
    responsable       VARCHAR(120) NOT NULL,
    prioridad         VARCHAR(10) NOT NULL DEFAULT 'MEDIA' CHECK (prioridad IN ('ALTA', 'MEDIA', 'BAJA')),
    plazo             TIMESTAMP NOT NULL,
    estado            VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'EN_CURSO', 'CUMPLIDA')),
    "creadoEn"        TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn"   TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE certificados (
    id              SERIAL PRIMARY KEY,
    "evaluacionId"  INT NOT NULL REFERENCES evaluaciones (id) ON DELETE CASCADE,
    codigo          VARCHAR(40) NOT NULL UNIQUE,
    puntaje         REAL NOT NULL,
    "enviadoA"      VARCHAR(120),
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Trazabilidad y notificaciones (RF34, RF40)
CREATE TABLE auditoria (
    id          SERIAL PRIMARY KEY,
    "usuarioId" INT REFERENCES usuarios (id) ON DELETE SET NULL,
    accion      VARCHAR(40) NOT NULL,
    entidad     VARCHAR(40) NOT NULL,
    "entidadId" INT,
    detalle     TEXT,  -- JSON
    fecha       TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX ix_auditoria_entidad ON auditoria (entidad, "entidadId");

CREATE TABLE notificaciones (
    id              SERIAL PRIMARY KEY,
    "usuarioId"     INT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    titulo          VARCHAR(160) NOT NULL,
    mensaje         TEXT NOT NULL,
    enlace          VARCHAR(200),
    leida           BOOLEAN NOT NULL DEFAULT FALSE,
    "creadoEn"      TIMESTAMP NOT NULL DEFAULT now(),
    "actualizadoEn" TIMESTAMP NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Datos base
INSERT INTO roles (codigo, nombre, descripcion) VALUES
  ('ADMIN', 'Administrador', 'Gestiona usuarios, catálogos, parametrización y valida evaluaciones'),
  ('EVALUADOR', 'Evaluador', 'Registra fincas y diligencia evaluaciones'),
  ('CONSULTOR', 'Consultor externo', 'Consulta resultados validados y tableros');

INSERT INTO especies (codigo, nombre, "nombreCientifico", activa) VALUES
  ('CONEJO', 'Conejos', 'Oryctolagus cuniculus', TRUE);

COMMIT;
-- La lista de chequeo de conejos, usuarios demo y catálogos se cargan con el
-- seed de la aplicación (backend/src/database/seed.service.ts).
