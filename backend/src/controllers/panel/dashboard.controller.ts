// backend/src/controllers/panel/dashboard.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { dashboardService } from '../../services/dashboard.service';
import { dia } from '../../shared/esquemas';
import { rangoDeDias } from '../../shared/fechas';
import { sucursalVisible } from '../../shared/helpers';

const consulta = z.object({
  sucursalId: z.string().optional(),
  periodo: z.enum(['diario', 'semanal', 'mensual', 'anual']).default('diario'),
  desde: dia,
  hasta: dia,
});

/** Un empleado ve la actividad de su sucursal, pero en detalle solo las ventas que hizo. */
const soloPropias = (req: Request) => (req.user!.rol === 'EMPLEADO' ? req.user!.userId : undefined);

export const dashboardController = {
  async resumen(req: Request, res: Response) {
    const { sucursalId } = consulta.parse(req.query);
    res.json(await dashboardService.resumen(req.user!.empresaId!, sucursalVisible(req.user!, sucursalId), soloPropias(req)));
  },

  async series(req: Request, res: Response) {
    const { sucursalId, periodo } = consulta.parse(req.query);
    res.json(await dashboardService.series(req.user!.empresaId!, periodo, sucursalVisible(req.user!, sucursalId)));
  },

  async reporte(req: Request, res: Response) {
    const { sucursalId, desde, hasta } = consulta.parse(req.query);
    const datos = await dashboardService.reporte({
      empresaId: req.user!.empresaId!, sucursalId: sucursalVisible(req.user!, sucursalId), vendedorId: soloPropias(req), fecha: rangoDeDias(desde, hasta),
    });
    res.json({ desde: desde ?? null, hasta: hasta ?? null, ...datos });
  },
};
