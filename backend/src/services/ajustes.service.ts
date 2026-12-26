// backend/src/services/ajustes.service.ts
//
// Lo que el Super Admin configura para toda la plataforma: el QR donde se pagan los
// planes, el WhatsApp de contacto, los días gratis y los de gracia.

import { prisma } from '../config/prisma';
import { fotosService } from './fotos.service';

export interface Ajustes {
  qr: string | null;
  whatsapp: string | null;
  /** Días gratis de una tienda nueva. 0 = nace sin activar y empieza con su primer pago. */
  diasPrueba: number;
  /** Días que una tienda sigue funcionando después de vencer, si ya pagó alguna vez. */
  diasGracia: number;
}

const CLAVES = { qr: 'QR_PAGO_URL', whatsapp: 'WHATSAPP_CONTACTO', diasPrueba: 'DIAS_PRUEBA', diasGracia: 'DIAS_GRACIA' } as const satisfies Record<keyof Ajustes, string>;
export const PREDETERMINADOS = { diasPrueba: 30, diasGracia: 5 };

// Se consultan en cada petición con sesión (de los días de gracia depende si la tienda está
// al día), así que quedan un minuto en memoria. Al guardar se olvidan.
let memoria: { ajustes: Ajustes; hasta: number } | null = null;

export const ajustesService = {
  async leer(): Promise<Ajustes> {
    if (memoria && memoria.hasta > Date.now()) return memoria.ajustes;
    const filas = new Map((await prisma.configuracion.findMany({ where: { clave: { in: Object.values(CLAVES) } } })).map((f) => [f.clave, f.valor]));
    const dias = (nombre: keyof typeof PREDETERMINADOS) => {
      const n = parseInt(filas.get(CLAVES[nombre]) ?? '', 10);
      return n >= 0 ? n : PREDETERMINADOS[nombre];
    };
    const ajustes = { qr: filas.get(CLAVES.qr) || null, whatsapp: filas.get(CLAVES.whatsapp) || null, diasPrueba: dias('diasPrueba'), diasGracia: dias('diasGracia') };
    memoria = { ajustes, hasta: Date.now() + 60_000 };
    return ajustes;
  },

  /** Cambia solo lo que llega. El QR puede ser una imagen subida (data URL) o la dirección de una que ya está en internet. */
  async guardar(cambios: Partial<Ajustes>): Promise<Ajustes> {
    const antes = await this.leer();
    const nuevos = { ...antes, ...cambios };
    if (nuevos.qr?.startsWith('data:')) nuevos.qr = await fotosService.guardar(nuevos.qr);
    for (const nombre of Object.keys(CLAVES) as (keyof Ajustes)[]) {
      if (nuevos[nombre] === antes[nombre]) continue;
      const [clave, valor] = [CLAVES[nombre], String(nuevos[nombre] ?? '')];
      await prisma.configuracion.upsert({ where: { clave }, update: { valor }, create: { clave, valor } });
    }
    memoria = null;
    if (nuevos.qr !== antes.qr) await fotosService.borrar(antes.qr);
    return nuevos;
  },
};
