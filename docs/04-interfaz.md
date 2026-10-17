# Diseño de interfaz

## Principios (RNF12, RNF13, RNF14, RNF29)

- **Línea gráfica única** definida en `frontend/src/styles.scss`: verde institucional `#1f6f43`, acento ámbar `#b7791f`,
  semáforo de cumplimiento (verde ≥ 75 %, ámbar ≥ 50 %, rojo < 50 %).
- **Responsivo**: menú lateral fijo en escritorio y desplegable (☰) en tableta/móvil; tablas con desplazamiento horizontal;
  formularios en rejilla que pasan a una columna.
- **Accesibilidad**: enlace "Saltar al contenido", foco visible, etiquetas `label`/`aria-label` en todos los controles,
  `role="progressbar"`, `role="radiogroup"`, regiones `aria-live` para mensajes, contraste AA, navegación completa con teclado.
- **Componentes reutilizables**: `PreguntaInput` (cualquier tipo de respuesta y especie), `Barras` (gráficos),
  `EstadoBadge` y `NivelBadge`.

## Mapa de navegación

```mermaid
flowchart TD
    L[Login] --> R[Recuperar contraseña] --> RS[Restablecer]
    L --> T[Tablero]
    T --> F[Fincas] --> FD[Detalle de finca<br/>inventario + historial] --> FF[Formulario de finca]
    FD --> CMP[Comparar evaluaciones]
    T --> E[Evaluaciones] --> EN[Nueva evaluación] --> EF[Diligenciar por secciones] --> RES[Resultados]
    E --> RES
    RES --> RES1[Diagnóstico] & RES2[Recomendaciones IA] & RES3[Plan de mejora] & RES4[Respuestas y evidencias]
    T -. Admin .-> P[Parametrización de checklist]
    T -. Admin .-> U[Usuarios] & C[Catálogos] & A[Auditoría]
```

## Estructura general

```
┌──────────────┬──────────────────────────────────────────────────────────────┐
│ 🐇 ICA        │                                  🔔 3   Ana Pérez     [Salir] │
│ Bienestar    │                                         Evaluador               │
│──────────────├──────────────────────────────────────────────────────────────┤
│ ▦ Tablero    │  Título de la página                     [Acción] [+ Primaria] │
│ ⌂ Fincas     │  Subtítulo                                                       │
│ ✓ Evaluac.   │ ┌───────────────────────────────────────────────────────────┐ │
│ ⚙ Parametr.* │ │ Filtros                                                    │ │
│ 👤 Usuarios*  │ └───────────────────────────────────────────────────────────┘ │
│ ☰ Catálogos* │ ┌───────────────────────────────────────────────────────────┐ │
│ ⌕ Auditoría* │ │ Contenido (tarjetas / tablas / formularios)               │ │
│              │ └───────────────────────────────────────────────────────────┘ │
│ * solo Admin │                                                                │
└──────────────┴──────────────────────────────────────────────────────────────┘
```

## Pantallas principales

### Tablero (RF30)

```
 Hola, Ana                                      [+ Nueva evaluación] [⬇ CSV]
 [Especie ▾] [Municipio ▾] [Desde] [Hasta] [Aplicar]
 ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
 │   12    │ │   20    │ │  78.4   │ │    3    │
 │ Fincas  │ │ Evaluac.│ │ Promedio│ │ Alertas │
 └─────────┘ └─────────┘ └─────────┘ └─────────┘
 ┌ Puntaje por dimensión ───────┐ ┌ Distribución por nivel ──────┐
 │ Alimentación  ████████░ 88%  │ │ Excelente  ███ 4             │
 │ Sanidad       ██████░░░ 71%  │ │ Bueno      █████ 7           │
 └──────────────────────────────┘ └──────────────────────────────┘
 ┌ Promedio por municipio ──────┐ ┌ Evolución por mes ───────────┐
 ┌ Promedio por finca ──────────┐ ┌ Hallazgos más frecuentes ────┐
```

### Diligenciar evaluación (RF15–RF19)

```
 Evaluación #8 · Granja El Edén            Guardado 16/10 18:40 [💾 Guardar avance]
 ┌ Secciones ──────────┐ ┌ 2. Instalaciones y ambiente ─────────────────────────┐
 │ ████████░░ 62 %     │ │ Libre de incomodidad: alojamiento, espacio…           │
 │ ① Alimentación 7/7  │ ├ Alojamiento ─────────────────────────────────────────┤
 │ ② Instalaciones 3/10│ │ I1 Área por coneja reproductora *                     │
 │ ③ Sanidad      0/9  │ │    [ 3600 ] cm²   (Óptimo: ≥ 3500)                     │
 │ ④ Comportam.   0/5  │ │ I3 ¿Jaulas sin bordes cortantes? *        [Crítica]   │
 │ ⑤ Manejo       0/7  │ │    (•) Sí  ( ) No  ( ) No aplica                       │
 │ ✓ Revisión y cierre │ │    ▸ Observación                                       │
 └─────────────────────┘ │ S3 Soporte documental      📎 plan.pdf ✕ [⬆ Adjuntar] │
                         └───────────────────────────────────────────────────────┘
                          [← Anterior]                    [Guardar y continuar →]
```

### Resultados (RF20–RF27, RF31, RF36, RF38)

```
 Resultados · Granja El Edén      [⬇ PDF] [✓ Validar] [↩ Devolver] [🏅 Certificar]
 ┌──────────────┐ ┌ Puntaje por dimensión ──────────────────────────────┐
 │    86.6      │ │ Alimentación y agua        ████████░  88.9%         │
 │   /100       │ │ Instalaciones y ambiente   █████████  97.6%         │
 │ [Aceptable]  │ │ Manejo, transporte…        ████████░  81.3%         │
 └──────────────┘ └─────────────────────────────────────────────────────┘
 ⚠ 1 alerta crítica: M2 · ¿Los conejos se sujetan correctamente…?
 [Diagnóstico] [Recomendaciones] [Plan de mejora] [Respuestas y evidencias]
 ┌ [ALTA] [🤖 IA] [Revisada]  Manejo, transporte y sacrificio ───────────┐
 │ Corregir la técnica de sujeción                                        │
 │ Capacitar al personal en sujeción por la piel del dorso…               │
 │ [✎ Revisar / ajustar] [→ Plan de mejora] [Eliminar]                    │
 └────────────────────────────────────────────────────────────────────────┘
```

### Parametrización (RF09–RF12)

```
 [Especie: Conejos ▾] [Versión: v1 · vigente ▾]       [⧉ Nueva versión] [Publicar]
 ┌ ① [Alimentación y agua_____________]  Peso [1.2] [Guardar] [Eliminar] ─┐
 │  Criterio: [Suministro de agua______] Peso [1] [Guardar] [✕]           │
 │  ┌ Cód │ Pregunta                         │ Tipo      │ Peso │        ┐ │
 │  │ A1  │ ¿Acceso permanente a agua? Crítica│ Sí / No   │ 2    │[Editar]│ │
 │  [+ Pregunta]                                                          │
 └────────────────────────────────────────────────────────────────────────┘
 Modal "Editar pregunta": código, tipo, peso, enunciado, ayuda, opciones con
 puntaje (0–1), escala min/max, rango óptimo + unidad, recomendación base,
 ☑ obligatoria ☑ crítica.
```

## Capturas

Las capturas de la aplicación en ejecución se guardan en [`docs/capturas/`](capturas/).
