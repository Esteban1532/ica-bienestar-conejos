/** Escapa texto no confiable antes de interpolarlo en HTML (por ejemplo, en correos). */
export function escaparHtml(valor: unknown): string {
  return String(valor ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
