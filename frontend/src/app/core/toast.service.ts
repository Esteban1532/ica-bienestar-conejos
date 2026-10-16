import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  texto: string;
  tipo: 'ok' | 'error' | 'info';
}

/** Mensajes breves de retroalimentación al usuario. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly mensajes = signal<Toast[]>([]);
  private siguiente = 1;

  ok(texto: string) {
    this.mostrar(texto, 'ok');
  }

  error(texto: string) {
    this.mostrar(texto, 'error');
  }

  info(texto: string) {
    this.mostrar(texto, 'info');
  }

  cerrar(id: number) {
    this.mensajes.update((l) => l.filter((t) => t.id !== id));
  }

  private mostrar(texto: string, tipo: Toast['tipo']) {
    const id = this.siguiente++;
    this.mensajes.update((l) => [...l, { id, texto, tipo }]);
    setTimeout(() => this.cerrar(id), tipo === 'error' ? 7000 : 4000);
  }
}
