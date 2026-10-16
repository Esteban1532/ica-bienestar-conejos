import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

type Params = Record<string, string | number | boolean | null | undefined>;

/** Cliente HTTP genérico basado en promesas para la API REST. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  get<T>(ruta: string, params?: Params) {
    return firstValueFrom(this.http.get<T>(this.base + ruta, { params: this.params(params) }));
  }

  post<T>(ruta: string, cuerpo: unknown = {}) {
    return firstValueFrom(this.http.post<T>(this.base + ruta, cuerpo));
  }

  patch<T>(ruta: string, cuerpo: unknown) {
    return firstValueFrom(this.http.patch<T>(this.base + ruta, cuerpo));
  }

  delete<T>(ruta: string) {
    return firstValueFrom(this.http.delete<T>(this.base + ruta));
  }

  /** Descarga un archivo (PDF/CSV) autenticado y lo entrega al navegador. */
  async descargar(ruta: string, nombre: string, metodo: 'GET' | 'POST' = 'GET', params?: Params) {
    const blob = await firstValueFrom(
      this.http.request(metodo, this.base + ruta, { responseType: 'blob', params: this.params(params) }),
    );
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
    a.click();
    URL.revokeObjectURL(url);
  }

  async blobUrl(ruta: string) {
    const blob = await firstValueFrom(this.http.get(this.base + ruta, { responseType: 'blob' }));
    return URL.createObjectURL(blob);
  }

  /** Extrae un mensaje legible de un error HTTP. */
  static mensaje(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const m = err.error?.message;
      if (Array.isArray(m)) return m.join('. ');
      if (typeof m === 'string') return m;
      if (err.error instanceof Blob) return 'No fue posible generar el archivo';
      if (err.status === 0) return 'No hay conexión con el servidor';
    }
    return 'Ocurrió un error inesperado';
  }

  private params(p?: Params) {
    let params = new HttpParams();
    Object.entries(p ?? {}).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') params = params.set(k, String(v));
    });
    return params;
  }
}
