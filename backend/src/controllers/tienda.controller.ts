// backend/src/controllers/tienda.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { ajustesService } from '../services/ajustes.service';
import { planesService } from '../services/planes.service';
import { ORDENES_TIENDA, tiendaService } from '../services/tienda.service';

/** ?talla=M&talla=L o ?talla=M: en los dos casos, una lista. */
const varias = <T extends z.ZodType>(una: T) => z.preprocess((v) => (v === undefined || v === '' ? [] : [v].flat()), z.array(una).max(30, 'Son demasiadas opciones'));
const escrita = varias(z.string().trim().max(80));
const buscar = z.string().trim().max(80).optional();
const paginas = { pagina: z.coerce.number().int().min(1).default(1), porPagina: z.coerce.number().int().min(1).max(60).default(24) };

const filtros = z.object({
  buscar,
  para: varias(z.enum(['MUJER', 'HOMBRE', 'UNISEX', 'NINA', 'NINO', 'BEBE'])),
  tipo: escrita, talla: escrita, color: escrita, marca: escrita, ciudad: escrita, tienda: escrita,
  estado: varias(z.enum(['NUEVO', 'SEMI_NUEVO', 'USADO'])),
  rebajadas: z.enum(['si']).optional(),
  desde: z.coerce.number().positive().optional(),
  hasta: z.coerce.number().positive().optional(),
  orden: z.enum(Object.keys(ORDENES_TIENDA) as [keyof typeof ORDENES_TIENDA]).default('recientes'),
  ...paginas,
});
const deTiendas = z.object({ buscar, ciudad: escrita, ...paginas });

export const tiendaController = {
  async prendas(req: Request, res: Response) {
    const { orden, pagina, porPagina, rebajadas, ...f } = filtros.parse(req.query);
    res.json(await tiendaService.prendas({ ...f, rebajadas: rebajadas === 'si' }, orden, pagina, porPagina));
  },

  async prenda(req: Request, res: Response) {
    res.json(await tiendaService.prenda(String(req.params.id)));
  },

  async tiendas(req: Request, res: Response) {
    const { pagina, porPagina, ...f } = deTiendas.parse(req.query);
    res.json(await tiendaService.tiendas(f, pagina, porPagina));
  },

  async tienda(req: Request, res: Response) {
    res.json(await tiendaService.tienda(String(req.params.enlace)));
  },

  async planes(_req: Request, res: Response) {
    res.json(await planesService.listar());
  },

  async ajustes(_req: Request, res: Response) {
    res.json(await ajustesService.leer());
  },
};
