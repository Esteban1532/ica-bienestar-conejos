-- =============================================================================
--  Consultas útiles sobre la base de datos de la aplicación
--  Desarrollo: abrir backend/data/ica.sqlite (DB Browser for SQLite o extensión
--  "SQLite Viewer" de VS Code). También funcionan en PostgreSQL salvo donde se indica.
--  Los nombres de columna en camelCase van entre comillas dobles.
-- =============================================================================

-- 1. Usuarios con su rol
SELECT u.id, u.nombre, u.email, r.codigo AS rol, u.activo
FROM usuarios u
JOIN roles r ON r.id = u."rolId"
ORDER BY r.codigo, u.nombre;

-- 2. Especies y si están activas en la plataforma
SELECT id, codigo, nombre, "nombreCientifico", activa FROM especies;

-- 3. Municipios con su departamento (catálogo jerárquico)
SELECT m.nombre AS municipio, d.nombre AS departamento
FROM catalogo_items m
JOIN catalogo_items d ON d.id = m."padreId"
WHERE m.tipo = 'MUNICIPIO'
ORDER BY d.nombre, m.nombre;

-- 4. Fincas con ubicación, sistema productivo y total de animales
SELECT f.id, f.nombre, f.propietario, f.vereda,
       mun.nombre AS municipio, dep.nombre AS departamento,
       sp.nombre  AS sistema_productivo,
       COALESCE(SUM(i.cantidad), 0) AS total_animales
FROM fincas f
LEFT JOIN catalogo_items mun ON mun.id = f."municipioId"
LEFT JOIN catalogo_items dep ON dep.id = f."departamentoId"
LEFT JOIN catalogo_items sp  ON sp.id  = f."sistemaProductivoId"
LEFT JOIN inventario_animal i ON i."fincaId" = f.id
GROUP BY f.id, f.nombre, f.propietario, f.vereda, mun.nombre, dep.nombre, sp.nombre;

-- 5. Inventario por finca y categoría
SELECT f.nombre AS finca, e.nombre AS especie, i.categoria, i.cantidad
FROM inventario_animal i
JOIN fincas f   ON f.id = i."fincaId"
JOIN especies e ON e.id = i."especieId"
ORDER BY f.nombre, i.id;

-- 6. Versiones de checklist por especie (la vigente tiene activa = 1)
SELECT c.id, e.nombre AS especie, c.version, c.activa, c."umbralCertificacion", c.nombre
FROM checklists c
JOIN especies e ON e.id = c."especieId"
ORDER BY e.nombre, c.version;

-- 7. Estructura completa del checklist vigente de conejos
SELECT d.orden AS dim, d.nombre AS dimension, d.peso AS peso_dim,
       cr.nombre AS criterio, p.codigo, p.enunciado, p.tipo, p.peso,
       p.obligatoria, p.critica
FROM checklists c
JOIN especies e     ON e.id = c."especieId" AND e.codigo = 'CONEJO'
JOIN dimensiones d  ON d."checklistId" = c.id
JOIN criterios cr   ON cr."dimensionId" = d.id
JOIN preguntas p    ON p."criterioId" = cr.id
WHERE c.activa = 1                       -- PostgreSQL: WHERE c.activa
ORDER BY d.orden, cr.orden, p.orden;

-- 8. Preguntas críticas (su incumplimiento genera alerta)
SELECT p.codigo, p.enunciado, d.nombre AS dimension
FROM preguntas p
JOIN criterios cr  ON cr.id = p."criterioId"
JOIN dimensiones d ON d.id = cr."dimensionId"
JOIN checklists c  ON c.id = d."checklistId"
WHERE p.critica = 1 AND c.activa = 1;    -- PostgreSQL: WHERE p.critica AND c.activa

-- 9. Historial de evaluaciones con puntaje y nivel
SELECT ev.id, f.nombre AS finca, e.nombre AS especie, u.nombre AS evaluador,
       ev."fechaVisita", ev.estado, ev."puntajeTotal", ev.nivel, ev."ultimoGuardado"
FROM evaluaciones ev
JOIN fincas f   ON f.id = ev."fincaId"
JOIN especies e ON e.id = ev."especieId"
JOIN usuarios u ON u.id = ev."evaluadorId"
ORDER BY ev."fechaVisita" DESC;

-- 10. Respuestas de una evaluación (cambiar el 3 por el id deseado)
SELECT p.codigo, p.enunciado, r.valor, ROUND(r.puntaje * 100) AS cumplimiento_pct, r.observacion
FROM respuestas r
JOIN preguntas p ON p.id = r."preguntaId"
WHERE r."evaluacionId" = 3
ORDER BY p.id;

-- 11. Incumplimientos (< 50 %) de todas las evaluaciones, los críticos primero
SELECT ev.id AS evaluacion, f.nombre AS finca, p.codigo, p.enunciado, p.critica,
       ROUND(r.puntaje * 100) AS cumplimiento_pct
FROM respuestas r
JOIN preguntas p     ON p.id = r."preguntaId"
JOIN evaluaciones ev ON ev.id = r."evaluacionId"
JOIN fincas f        ON f.id = ev."fincaId"
WHERE r.puntaje < 0.5
ORDER BY p.critica DESC, r.puntaje;

-- 12. Indicadores más incumplidos (base del tablero RF30)
SELECT p.codigo, p.enunciado, COUNT(*) AS veces
FROM respuestas r
JOIN preguntas p ON p.id = r."preguntaId"
WHERE r.puntaje < 0.5
GROUP BY p.codigo, p.enunciado
ORDER BY veces DESC;

-- 13. Promedio de puntaje por municipio (evaluaciones con resultado)
SELECT mun.nombre AS municipio, COUNT(*) AS evaluaciones, ROUND(AVG(ev."puntajeTotal"), 1) AS promedio
FROM evaluaciones ev
JOIN fincas f ON f.id = ev."fincaId"
LEFT JOIN catalogo_items mun ON mun.id = f."municipioId"
WHERE ev."puntajeTotal" IS NOT NULL
GROUP BY mun.nombre;

-- 14. Diagnóstico guardado (JSON) de una evaluación — solo SQLite
SELECT id, json_extract(diagnostico, '$.resumen') AS resumen,
       json_array_length(json_extract(diagnostico, '$.alertasCriticas')) AS alertas_criticas
FROM evaluaciones WHERE diagnostico IS NOT NULL;

-- 15. Recomendaciones y plan de mejora de una evaluación
SELECT r.prioridad, r.origen, r.revisada, r.titulo, r.texto
FROM recomendaciones r WHERE r."evaluacionId" = 3;

SELECT a.descripcion, a.responsable, a.prioridad, a.plazo, a.estado
FROM acciones_mejora a WHERE a."evaluacionId" = 3 ORDER BY a.plazo;

-- 16. Evidencias cargadas
SELECT ev.id AS evaluacion, p.codigo, x."nombreOriginal", x."mimeType", x."tamanoBytes", x.ruta
FROM evidencias x
JOIN evaluaciones ev ON ev.id = x."evaluacionId"
LEFT JOIN preguntas p ON p.id = x."preguntaId";

-- 17. Certificados emitidos
SELECT c.codigo, f.nombre AS finca, c.puntaje, c."enviadoA", c."creadoEn"
FROM certificados c
JOIN evaluaciones ev ON ev.id = c."evaluacionId"
JOIN fincas f ON f.id = ev."fincaId";

-- 18. Bitácora de auditoría (últimas 50 acciones)
SELECT a.fecha, u.nombre AS usuario, a.accion, a.entidad, a."entidadId", a.detalle
FROM auditoria a
LEFT JOIN usuarios u ON u.id = a."usuarioId"
ORDER BY a.fecha DESC
LIMIT 50;
