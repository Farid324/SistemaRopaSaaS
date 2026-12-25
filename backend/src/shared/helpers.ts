// backend/src/shared/helpers.ts

import { Rol } from '@prisma/client';
import { ApiError } from './errores';
import type { UsuarioSesion } from './middlewares/authMiddleware';

/** Roles que ven todas las sucursales de su empresa. */
export function isOwnerRole(rol: Rol): boolean {
  return rol === 'OWNER_PRINCIPAL' || rol === 'CO_OWNER';
}

/** Qué roles puede crear o asignar cada quien. También define a quién puede administrar. */
const ROLES_A_CARGO: Record<Rol, Rol[]> = {
  SUPER_ADMIN: [],
  OWNER_PRINCIPAL: ['CO_OWNER', 'ADMINISTRADOR', 'EMPLEADO'],
  CO_OWNER: ['ADMINISTRADOR', 'EMPLEADO'],
  ADMINISTRADOR: ['EMPLEADO'],
  EMPLEADO: [],
  CLIENTE: [],
};

export const rolesACargo = (rol: Rol): Rol[] => ROLES_A_CARGO[rol];

/**
 * Sucursal con la que se filtran los datos.
 * Los dueños eligen una (o ninguna, para verlas todas); el resto queda fijo en la suya.
 * Quien no tiene sucursal asignada no ve nada: antes, por error, veía toda la empresa.
 */
export function sucursalVisible(user: UsuarioSesion, pedida?: string): string | undefined {
  if (isOwnerRole(user.rol)) return pedida && pedida !== 'ALL' ? pedida : undefined;
  if (!user.sucursalId) {
    throw new ApiError(403, 'Todavía no tienes una sucursal asignada. Pide a tu administrador que te asigne una.', {
      codigo: 'SIN_SUCURSAL',
    });
  }
  return user.sucursalId;
}

/** Lo que se paga por una prenda: la rebaja, si tiene, o el precio. */
export const precioFinal = (p: { precio: number; rebaja?: number | null }) => p.rebaja || p.precio;

export function puedeEditarPrendas(user: UsuarioSesion): boolean {
  return user.rol !== 'EMPLEADO' || user.permisoEditarPrendas;
}

/** Quien se registró en la web no dio su CI: la base guarda uno inventado, que no se le muestra a nadie. */
export const ciReal = (ci: string): string | null => (/^(CLIENTE|GOOGLE)-/.test(ci) ? null : ci);
