// backend/src/controllers/panel/sucursales.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { sucursalesService } from '../../services/sucursales.service';
import { ciudad, texto, textoOpcional } from '../../shared/esquemas';

const datos = z.object({
  nombre: texto('El nombre', 2, 80),
  ciudad,
  direccion: texto('La dirección', 3, 200),
  detalles: textoOpcional('Los detalles', 300),
  horarios: textoOpcional('El horario', 80),
  telefono: textoOpcional('El WhatsApp', 20),
  maxAdministradores: z.coerce.number({ error: 'El máximo de administradores debe ser un número' }).int().min(1, 'Debe permitir al menos 1 administrador').max(50, 'Es demasiado').default(2),
  estado: z.enum(['ACTIVO', 'CERRADO']).default('ACTIVO'),
});

const id = (req: Request) => String(req.params.id);
const empresa = (req: Request) => req.user!.empresaId!;

export const sucursalesController = {
  async listar(req: Request, res: Response) {
    res.json(await sucursalesService.listar(empresa(req)));
  },

  async crear(req: Request, res: Response) {
    res.status(201).json(await sucursalesService.crear(datos.parse(req.body), empresa(req)));
  },

  async actualizar(req: Request, res: Response) {
    res.json(await sucursalesService.actualizar(id(req), datos.parse(req.body), empresa(req)));
  },

  async resumenParaEliminar(req: Request, res: Response) {
    res.json(await sucursalesService.resumenParaEliminar(id(req), empresa(req)));
  },

  async exportar(req: Request, res: Response) {
    res.json(await sucursalesService.exportar(id(req), empresa(req)));
  },

  async eliminar(req: Request, res: Response) {
    await sucursalesService.eliminar(id(req), empresa(req));
    res.json({ message: 'Sucursal eliminada' });
  },
};
