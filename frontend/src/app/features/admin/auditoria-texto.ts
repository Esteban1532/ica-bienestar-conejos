import { Auditoria } from '../../core/models';

/** Nombre legible de cada tipo de registro, con su artículo para armar frases ("la evaluación"). */
export const ENTIDADES: Record<string, { nombre: string; articulo: string }> = {
  Evaluacion: { nombre: 'evaluación', articulo: 'la' },
  Finca: { nombre: 'finca', articulo: 'la' },
  Usuario: { nombre: 'usuario', articulo: 'el' },
  Checklist: { nombre: 'lista de chequeo', articulo: 'la' },
  Especie: { nombre: 'especie', articulo: 'la' },
  CatalogoItem: { nombre: 'elemento de catálogo', articulo: 'el' },
  Recomendacion: { nombre: 'recomendación', articulo: 'la' },
  AccionMejora: { nombre: 'acción de mejora', articulo: 'la' },
};

/** Verbo en pasado de cada acción (para la frase), su nombre corto (para la etiqueta) y el color de la etiqueta. */
const ACCIONES: Record<string, { verbo: string; corta: string; tono: string }> = {
  LOGIN: { verbo: 'Inició sesión', corta: 'Inicio de sesión', tono: 'badge-info' },
  RESTABLECER_PASSWORD: { verbo: 'Restableció su contraseña', corta: 'Contraseña', tono: 'badge-warn' },
  CREAR: { verbo: 'Creó', corta: 'Creación', tono: 'badge-ok' },
  EDITAR: { verbo: 'Editó', corta: 'Edición', tono: 'badge-info' },
  ELIMINAR: { verbo: 'Eliminó', corta: 'Eliminación', tono: 'badge-danger' },
  INACTIVAR: { verbo: 'Inactivó', corta: 'Inactivación', tono: 'badge-danger' },
  ACTIVAR: { verbo: 'Activó', corta: 'Activación', tono: 'badge-ok' },
  CLONAR: { verbo: 'Creó una nueva versión de', corta: 'Nueva versión', tono: 'badge-info' },
  GUARDAR_PARCIAL: { verbo: 'Guardó el avance de', corta: 'Guardado', tono: '' },
  SUBIR_EVIDENCIA: { verbo: 'Subió una evidencia a', corta: 'Evidencia', tono: '' },
  FINALIZAR: { verbo: 'Finalizó', corta: 'Finalización', tono: 'badge-primary' },
  VALIDAR: { verbo: 'Validó', corta: 'Validación', tono: 'badge-ok' },
  DEVOLVER: { verbo: 'Devolvió al evaluador', corta: 'Devolución', tono: 'badge-warn' },
  CERRAR: { verbo: 'Cerró', corta: 'Cierre', tono: 'badge-primary' },
  CERTIFICAR: { verbo: 'Emitió el certificado de', corta: 'Certificado', tono: 'badge-ok' },
  CERTIFICADA: { verbo: 'Marcó como certificada', corta: 'Certificada', tono: 'badge-ok' },
  ACEPTAR: { verbo: 'Aceptó', corta: 'Aceptación', tono: 'badge-ok' },
  DESCARTAR: { verbo: 'Descartó', corta: 'Descarte', tono: 'badge-warn' },
  ANALIZAR_EVIDENCIA_IA: { verbo: 'Analizó con IA una foto de', corta: 'IA · foto', tono: 'badge-primary' },
  DECIDIR_ANALISIS_IA: { verbo: 'Decidió sobre la sugerencia de IA en', corta: 'IA · decisión', tono: 'badge-primary' },
};

const ESTADOS: Record<string, string> = {
  BORRADOR: 'Borrador',
  EN_PROCESO: 'En proceso',
  FINALIZADA: 'Finalizada',
  VALIDADA: 'Validada',
  CERRADA: 'Cerrada',
  CERTIFICADA: 'Certificada',
};

/** Etiqueta corta de la acción (para la columna "Acción"). */
export function etiquetaAccion(accion: string): { texto: string; tono: string } {
  const a = ACCIONES[accion];
  if (!a) return { texto: accion.replace(/_/g, ' ').toLowerCase(), tono: '' };
  return { texto: a.corta, tono: a.tono };
}

/** Frase completa: "Validó la evaluación #10". */
export function describirAccion(r: Auditoria): string {
  const a = ACCIONES[r.accion];
  const e = ENTIDADES[r.entidad] ?? { nombre: r.entidad, articulo: '' };
  const objeto = `${e.articulo} ${e.nombre}${r.entidadId ? ` #${r.entidadId}` : ''}`.trim();
  if (r.accion === 'LOGIN' || r.accion === 'RESTABLECER_PASSWORD') return a.verbo;
  if (!a) return `${r.accion.replace(/_/g, ' ').toLowerCase()} · ${objeto}`;
  return `${a.verbo} ${objeto}`;
}

/** Explica en palabras la información adicional que guardó cada acción. */
export function describirDetalle(r: Auditoria): string {
  const d = (r.detalle && typeof r.detalle === 'object' ? r.detalle : {}) as Record<string, unknown>;
  const partes: string[] = [];
  const estado = (v: unknown) => ESTADOS[String(v)] ?? String(v);

  switch (r.accion) {
    case 'CREAR':
      if (d['finca']) partes.push(`Finca: ${d['finca']}`);
      if (d['checklistVersion']) partes.push(`lista de chequeo versión ${d['checklistVersion']}`);
      if (d['nombre']) partes.push(`Nombre: ${d['nombre']}`);
      if (d['email']) partes.push(`Correo: ${d['email']}`);
      break;
    case 'GUARDAR_PARCIAL':
      partes.push(`${d['respuestas'] ?? 0} respuesta(s) guardada(s)`);
      if (typeof d['seccion'] === 'number') partes.push(`sección ${Number(d['seccion']) + 1}`);
      break;
    case 'FINALIZAR':
      if (d['puntaje'] !== undefined) partes.push(`Puntaje ${d['puntaje']}/100`);
      if (d['nivel']) partes.push(`nivel ${d['nivel']}`);
      break;
    case 'VALIDAR':
    case 'DEVOLVER':
    case 'CERRAR':
    case 'CERTIFICADA':
      if (d['de'] && d['a']) partes.push(`Pasó de ${estado(d['de'])} a ${estado(d['a'])}`);
      if (d['codigo']) partes.push(`certificado ${d['codigo']}`);
      if (d['observacion']) partes.push(`Observación: "${d['observacion']}"`);
      break;
    case 'CERTIFICAR':
      if (d['codigo']) partes.push(`Código del certificado: ${d['codigo']}`);
      break;
    case 'SUBIR_EVIDENCIA':
      if (d['archivo']) partes.push(`Archivo: ${d['archivo']}`);
      break;
    case 'CLONAR':
      if (d['origen']) partes.push(`Copiada de la versión #${d['origen']}`);
      break;
    case 'ANALIZAR_EVIDENCIA_IA':
      partes.push(`Evidencia #${d['evidencia']}`);
      if (d['modelo']) partes.push(`modelo ${d['modelo']}`);
      partes.push(d['sugerencia'] !== null && d['sugerencia'] !== undefined ? `sugirió "${d['sugerencia']}"` : 'sin respuesta sugerida');
      break;
    case 'DECIDIR_ANALISIS_IA':
      partes.push(`Evidencia #${d['evidencia']}`);
      partes.push(d['estado'] === 'APLICADA' ? 'aplicó la sugerencia' : d['estado'] === 'DESCARTADA' ? 'descartó la sugerencia' : String(d['estado']));
      break;
    default:
      // Acciones sin traducción propia: se listan los datos como "campo: valor".
      for (const [k, v] of Object.entries(d)) if (v !== null && v !== undefined && v !== '') partes.push(`${k}: ${v}`);
  }
  return partes.join(' · ');
}
