// backend/src/controllers/fotos.controller.ts

import { Request, Response } from 'express';
import { fotosService } from '../services/fotos.service';
import { ApiError } from '../shared/errores';

export const fotosController = {
  async ver(req: Request, res: Response) {
    const foto = await fotosService.buscar(String(req.params.id));
    if (!foto) throw new ApiError(404, 'Esa foto ya no existe');

    // Una foto nunca cambia: si se reemplaza, se guarda otra con otro id. Por eso el navegador puede conservarla.
    res.set({
      'Content-Type': foto.tipo,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    res.send(Buffer.from(foto.datos));
  },
};
