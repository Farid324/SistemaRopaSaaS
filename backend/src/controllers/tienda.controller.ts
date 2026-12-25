// backend/src/controllers/tienda.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { ajustesService } from '../services/ajustes.service';
import { planesService } from '../services/planes.service';
import { ORDENES_TIENDA, tiendaService } from '../services/tienda.service';

const filtros = z.object({
  buscar: z.string().trim().max(80).optional(),
  tipo: z.string().max(40).optional(),
  estado: z.enum(['NUEVO', 'SEMI_NUEVO', 'USADO']).optional(),
  tienda: z.string().max(60).optional(),
  rebajadas: z.enum(['si']).optional(),
  hasta: z.coerce.number().positive().optional(),
  orden: z.enum(Object.keys(ORDENES_TIENDA) as [keyof typeof ORDENES_TIENDA]).default('recientes'),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(60).default(24),
});

export const tiendaController = {
  async prendas(req: Request, res: Response) {
    const { orden, pagina, porPagina, tienda, rebajadas, ...f } = filtros.parse(req.query);
    res.json(await tiendaService.prendas({ ...f, empresaId: tienda, rebajadas: rebajadas === 'si' }, orden, pagina, porPagina));
  },

  async filtros(_req: Request, res: Response) {
    res.json(await tiendaService.filtros());
  },

  async prenda(req: Request, res: Response) {
    res.json(await tiendaService.prenda(String(req.params.id)));
  },

  async planes(_req: Request, res: Response) {
    res.json(await planesService.listar());
  },

  async ajustes(_req: Request, res: Response) {
    res.json(await ajustesService.leer());
  },
};
