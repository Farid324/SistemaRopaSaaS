// backend/src/controllers/panel/suscripcion.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { suscripcionesService } from '../../services/suscripciones.service';
import { texto } from '../../shared/esquemas';

export const suscripcionController = {
  async ver(req: Request, res: Response) {
    res.json(await suscripcionesService.deLaTienda(req.user!.empresaId!));
  },

  async elegirPlan(req: Request, res: Response) {
    const empresaId = req.user!.empresaId!;
    await suscripcionesService.elegirPlan(empresaId, z.object({ planId: texto('El plan') }).parse(req.body).planId);
    res.json(await suscripcionesService.deLaTienda(empresaId));
  },

  async avisarPago(req: Request, res: Response) {
    const { empresaId, userId } = req.user!;
    await suscripcionesService.avisarPago(empresaId!, z.object({ planId: texto('El plan'), meses: z.number({ error: 'Elige cuánto tiempo pagaste' }).int() }).parse(req.body), userId);
    res.status(201).json(await suscripcionesService.deLaTienda(empresaId!));
  },

  async retirarAviso(req: Request, res: Response) {
    const empresaId = req.user!.empresaId!;
    await suscripcionesService.retirarAviso(empresaId);
    res.json(await suscripcionesService.deLaTienda(empresaId));
  },
};
