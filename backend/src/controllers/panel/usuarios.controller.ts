// backend/src/controllers/panel/usuarios.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { usuariosService } from '../../services/usuarios.service';
import { correo, edad, texto, textoOpcional } from '../../shared/esquemas';

const datos = z.object({
  nombreCompleto: texto('El nombre', 3),
  ci: texto('El CI', 5, 20),
  correo,
  telefono: textoOpcional('El teléfono', 20),
  edad,
  rol: z.enum(['CO_OWNER', 'ADMINISTRADOR', 'EMPLEADO'], { error: 'Elige un cargo' }),
  sucursalId: z.preprocess((v) => v || null, z.uuid('Elige una sucursal').nullable()),
  permisoEditarPrendas: z.boolean().default(false),
});

const id = (req: Request) => String(req.params.id);

export const usuariosController = {
  async listar(req: Request, res: Response) {
    res.json(await usuariosService.listar(req.user!));
  },

  async crear(req: Request, res: Response) {
    res.status(201).json(await usuariosService.crear(datos.parse(req.body), req.user!));
  },

  async reactivar(req: Request, res: Response) {
    res.json(await usuariosService.reactivar(id(req), datos.parse(req.body), req.user!));
  },

  async actualizar(req: Request, res: Response) {
    res.json(await usuariosService.actualizar(id(req), datos.parse(req.body), req.user!));
  },

  async recorrido(req: Request, res: Response) {
    res.json(await usuariosService.recorrido(id(req), req.user!));
  },

  async cambiarSucursal(req: Request, res: Response) {
    const { sucursalId } = z.object({ sucursalId: z.uuid('Elige una sucursal') }).parse(req.body);
    res.json(await usuariosService.cambiarSucursal(id(req), sucursalId, req.user!));
  },

  async cambiarEstado(req: Request, res: Response) {
    const { estado } = z.object({ estado: z.enum(['ACTIVO', 'BLOQUEADO'], { error: 'Estado no válido' }) }).parse(req.body);
    res.json(await usuariosService.cambiarEstado(id(req), estado, req.user!));
  },

  async eliminar(req: Request, res: Response) {
    await usuariosService.eliminar(id(req), req.user!);
    res.json({ message: 'Persona eliminada del equipo' });
  },
};
