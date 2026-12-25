// backend/src/shared/intentos.ts

import { ApiError } from './errores';

interface Registro { n: number; vence: number }

/**
 * Freno para adivinar contraseñas o PIN a la fuerza.
 * Vive en memoria: alcanza para una sola instancia del servidor. Si algún día
 * se levantan varias, este contador debe pasar a la base de datos o a Redis.
 */
export class Intentos {
  private registros = new Map<string, Registro>();

  constructor(private max: number, private minutos: number, private aviso: string) {}

  /** Lanza 429 si esa clave ya agotó sus intentos. */
  revisar(clave: string) {
    const r = this.registros.get(clave);
    if (!r || r.vence <= Date.now()) return;
    if (r.n >= this.max) {
      const espera = Math.ceil((r.vence - Date.now()) / 60000);
      throw new ApiError(429, `${this.aviso} Espera ${espera} min y vuelve a probar.`);
    }
  }

  sumar(clave: string) {
    const ahora = Date.now();
    if (this.registros.size > 5000) {
      for (const [k, r] of this.registros) if (r.vence <= ahora) this.registros.delete(k);
    }
    const r = this.registros.get(clave);
    if (r && r.vence > ahora) r.n++;
    else this.registros.set(clave, { n: 1, vence: ahora + this.minutos * 60000 });
  }

  limpiar(clave: string) {
    this.registros.delete(clave);
  }
}
