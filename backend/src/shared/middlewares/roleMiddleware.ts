// backend/src/shared/middlewares/roleMiddleware.ts

import { NextFunction, Request, Response } from 'express';
import { Rol } from '@prisma/client';
import { ApiError } from '../errores';
import { isOwnerRole } from '../helpers';

/** Deja pasar solo a los roles indicados. Va siempre DESPUÉS de authMiddleware. */
export function requireRole(...permitidos: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new ApiError(401, 'Inicia sesión para continuar');
    if (!permitidos.includes(req.user.rol)) throw new ApiError(403, 'No tienes permiso para hacer esto');
    next();
  };
}

export const onlyOwners = requireRole('OWNER_PRINCIPAL', 'CO_OWNER');
export const ownersAndAdmins = requireRole('OWNER_PRINCIPAL', 'CO_OWNER', 'ADMINISTRADOR');
export const superAdmin = requireRole('SUPER_ADMIN');

/** Puerta de entrada al panel: personal de una empresa, con la contraseña inicial ya cambiada. */
export function soloPersonal(req: Request, _res: Response, next: NextFunction) {
  const u = req.user!;
  if (!u.empresaId || u.rol === 'CLIENTE' || u.rol === 'SUPER_ADMIN') {
    throw new ApiError(403, 'Esta parte es solo para el personal de una tienda');
  }
  if (u.debeCambiarPass) {
    throw new ApiError(403, 'Primero cambia tu contraseña inicial', { codigo: 'CAMBIAR_CONTRASENA' });
  }
  next();
}

/**
 * Sin el plan al día, una tienda se puede mirar, exportar y dar de baja, pero no vender ni
 * cambiar nada. Bloquear a alguien del equipo sí: es seguridad, y no puede esperar a un pago.
 */
export function tiendaAlDia(req: Request, _res: Response, next: NextFunction) {
  const u = req.user!;
  if (u.tiendaAlDia || ['GET', 'HEAD', 'DELETE'].includes(req.method) || /^\/usuarios\/[^/]+\/estado$/.test(req.path)) return next();
  throw new ApiError(403, isOwnerRole(u.rol) ? 'Tu tienda está en pausa. Paga tu plan en Suscripción y sigue donde te quedaste.' : 'La tienda está en pausa. Avisa a quien la administra.', {
    codigo: 'TIENDA_EN_PAUSA',
  });
}
