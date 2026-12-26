// backend/src/services/fotos.service.ts

import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';

const MAX_BYTES = 2 * 1024 * 1024;
const RUTA = /^\/api\/fotos\/([0-9a-f-]{36})$/;

// Primeros bytes de cada formato: se comprueba el contenido real, no lo que diga la cabecera.
const FIRMAS: Record<string, (b: Buffer) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

export const fotosService = {
  /** Guarda una imagen enviada como data URL y devuelve la ruta para mostrarla. */
  async guardar(dataUrl: string): Promise<string> {
    const partes = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!partes) throw new ApiError(400, 'La foto debe ser JPG, PNG o WebP');

    const [, tipo, base64] = partes;
    const datos = Buffer.from(base64, 'base64');
    if (datos.length > MAX_BYTES) throw new ApiError(413, 'La foto pesa demasiado (máximo 2 MB)');
    if (!FIRMAS[tipo](datos)) throw new ApiError(400, 'El archivo no es una imagen válida');

    const foto = await prisma.foto.create({ data: { tipo, datos }, select: { id: true } });
    return `/api/fotos/${foto.id}`;
  },

  async borrar(...rutas: (string | null | undefined)[]) {
    const ids = rutas.map((r) => (r ? RUTA.exec(r)?.[1] : undefined)).filter((id): id is string => !!id);
    if (ids.length) await prisma.foto.deleteMany({ where: { id: { in: ids } } });
  },

  /**
   * Decide qué hacer con el campo "foto" de un formulario:
   * no vino → no se toca; vacío → se quita; imagen nueva → se guarda; la misma ruta → queda igual.
   */
  async resolver(entrada: string | null | undefined, actual: string | null): Promise<string | null | undefined> {
    if (entrada === undefined || entrada === actual) return undefined;
    if (!entrada) return null;
    return this.guardar(entrada);
  },

  buscar(id: string) {
    return prisma.foto.findUnique({ where: { id } });
  },
};
