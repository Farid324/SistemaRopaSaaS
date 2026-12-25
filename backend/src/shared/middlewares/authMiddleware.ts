// backend/src/shared/middlewares/authMiddleware.ts

import { NextFunction, Request, Response } from 'express';
import { Rol } from '@prisma/client';
import { DIAS_SESION, generateToken, verifyToken } from '../../config/auth';
import { esProduccion } from '../../config/env';
import { prisma } from '../../config/prisma';
import { ajustesService } from '../../services/ajustes.service';
import { ApiError } from '../errores';
import { suscripcionDe } from '../suscripcion';

export interface UsuarioSesion {
  userId: string;
  rol: Rol;
  empresaId: string | null;
  sucursalId: string | null;
  permisoEditarPrendas: boolean;
  debeCambiarPass: boolean;
  /** Su tienda tiene el plan al día. Si no, el panel queda solo para mirar y pagar. */
  tiendaAlDia: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: UsuarioSesion;
    }
  }
}

const COOKIE = 'clickmoda_sesion';

const opcionesCookie = {
  httpOnly: true, // JavaScript no puede leerla
  sameSite: 'lax' as const, // otros sitios no pueden usarla para enviar formularios
  secure: esProduccion,
  path: '/',
};

/** Abre la sesión. Sin "recordar", la cookie muere al cerrar el navegador. */
export function abrirSesion(res: Response, user: { id: string; sesionVersion: number }, recordar = false) {
  const token = generateToken({ userId: user.id, v: user.sesionVersion }, recordar);
  res.cookie(COOKIE, token, recordar ? { ...opcionesCookie, maxAge: DIAS_SESION * 86400000 } : opcionesCookie);
}

export function cerrarSesion(res: Response) {
  res.clearCookie(COOKIE, opcionesCookie);
}

function leerToken(req: Request): string | undefined {
  const cabecera = req.headers.authorization;
  if (cabecera?.startsWith('Bearer ')) return cabecera.slice(7);
  for (const parte of (req.headers.cookie ?? '').split(';')) {
    const igual = parte.indexOf('=');
    if (igual > 0 && parte.slice(0, igual).trim() === COOKIE) return parte.slice(igual + 1).trim();
  }
  return undefined;
}

/**
 * Exige una sesión válida y deja en `req.user` los datos VIGENTES del usuario.
 * Se consultan en cada petición a propósito: si lo bloquean, le cambian el rol o
 * suspenden su empresa, el efecto es inmediato y no cuando venza el token.
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = leerToken(req);
  if (!token) throw new ApiError(401, 'Inicia sesión para continuar');

  let datos;
  try {
    datos = verifyToken(token);
  } catch {
    cerrarSesion(res);
    throw new ApiError(401, 'Tu sesión venció. Vuelve a entrar.');
  }

  const u = await prisma.usuario.findUnique({
    where: { id: datos.userId },
    select: {
      id: true, rol: true, estado: true, empresaId: true, sucursalId: true,
      permisoEditarPrendas: true, debeCambiarPass: true, sesionVersion: true,
      empresa: { select: { estado: true, cobro: true, venceEl: true } },
    },
  });

  if (!u || u.estado !== 'ACTIVO' || u.sesionVersion !== datos.v) {
    cerrarSesion(res);
    throw new ApiError(401, 'Tu sesión ya no es válida. Vuelve a entrar.');
  }
  if (u.empresa && u.empresa.estado !== 'ACTIVO') {
    cerrarSesion(res);
    throw new ApiError(401, 'Tu tienda está suspendida. Comunícate con ClickModa.');
  }

  req.user = {
    userId: u.id, rol: u.rol, empresaId: u.empresaId, sucursalId: u.sucursalId,
    permisoEditarPrendas: u.permisoEditarPrendas, debeCambiarPass: u.debeCambiarPass,
    tiendaAlDia: !!u.empresa && suscripcionDe(u.empresa, (await ajustesService.leer()).diasGracia).alDia,
  };
  next();
}
