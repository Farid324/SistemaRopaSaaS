// backend/src/controllers/panel/ventas.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { sucursalesService } from '../../services/sucursales.service';
import { ventasService } from '../../services/ventas.service';
import { dia, dinero, textoOpcional } from '../../shared/esquemas';
import { rangoDeDias } from '../../shared/fechas';
import { sucursalVisible, ventasVisibles } from '../../shared/helpers';

const metodo = z.enum(['EFECTIVO', 'QR', 'TARJETA'], { error: 'Elige cómo paga' });

const filtros = z.object({
  desde: dia,
  hasta: dia,
  sucursalId: z.string().optional(),
  vendedorId: z.string().optional(),
  metodo: metodo.optional(),
  buscar: z.string().trim().max(80).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(200).default(30),
});

const nueva = z.object({
  prendaIds: z.array(z.uuid(), { error: 'Agrega al menos una prenda' }).min(1, 'Agrega al menos una prenda').max(200, 'Son demasiadas prendas para una sola venta'),
  metodosPago: z.array(z.object({ metodo, monto: dinero('El monto') })).max(3, 'Puedes combinar hasta 3 formas de pago').default([]),
  rebajas: z.array(z.object({ prendaId: z.uuid(), monto: dinero('La rebaja'), motivo: textoOpcional('El motivo', 80) })).max(200).default([]),
  sucursalId: z.uuid().optional(),
});

export const ventasController = {
  async listar(req: Request, res: Response) {
    const f = filtros.parse(req.query);
    res.json(
      await ventasService.listar(
        { ...ventasVisibles(req.user!, f), metodo: f.metodo, buscar: f.buscar || undefined, fecha: rangoDeDias(f.desde, f.hasta) },
        f.pagina, f.porPagina,
      ),
    );
  },

  async vendedores(req: Request, res: Response) {
    const user = req.user!;
    const { sucursalId } = filtros.parse(req.query);
    res.json(user.rol === 'EMPLEADO' ? [] : await ventasService.vendedores(user.empresaId!, sucursalVisible(user, sucursalId), user.userId));
  },

  async crear(req: Request, res: Response) {
    const user = req.user!;
    const { sucursalId, ...d } = nueva.parse(req.body);
    const venta = await ventasService.crear({
      ...d, empresaId: user.empresaId!, vendedorId: user.userId, sucursalId: await sucursalesService.destino(user, sucursalId),
    });
    res.status(201).json(venta);
  },
};
