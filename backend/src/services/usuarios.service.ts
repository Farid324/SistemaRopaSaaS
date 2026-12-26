// backend/src/services/usuarios.service.ts

import { Prisma, Rol } from '@prisma/client';
import { hashPassword } from '../config/auth';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { redondear } from '../shared/esquemas';
import { inicioDeMes } from '../shared/fechas';
import { ciReal, isOwnerRole, rolesACargo } from '../shared/helpers';
import type { UsuarioSesion } from '../shared/middlewares/authMiddleware';
import { correoService, NOMBRE_ROL } from './correo.service';
import { planesService } from './planes.service';
import { sucursalesService } from './sucursales.service';
import { ventasService } from './ventas.service';

export interface DatosUsuario {
  nombreCompleto: string;
  ci: string;
  correo: string;
  telefono?: string | null;
  edad?: number | null;
  rol: Rol;
  sucursalId?: string | null;
  permisoEditarPrendas: boolean;
}

const VISIBLE = {
  id: true, nombreCompleto: true, ci: true, correo: true, telefono: true, edad: true,
  fechaIngreso: true, fotoPerfil: true, rol: true, estado: true, debeCambiarPass: true,
  permisoEditarPrendas: true, sucursalId: true,
  sucursal: { select: { nombre: true } },
} satisfies Prisma.UsuarioSelect;

/** Si alguien vuelve a su sucursal antes de este tiempo, el cambio fue un error y no queda anotado. */
const ARREPENTIRSE_MS = 10 * 60_000;

export const usuariosService = {
  /** Un administrador solo ve a su sucursal; los dueños ven a todo el equipo. */
  async listar(user: UsuarioSesion) {
    const equipo = await prisma.usuario.findMany({
      where: {
        empresaId: user.empresaId!,
        estado: { not: 'CERRADO' },
        ...(isOwnerRole(user.rol) ? {} : { sucursalId: user.sucursalId ?? '' }),
      },
      select: VISIBLE,
      orderBy: { fechaIngreso: 'desc' },
    });
    return equipo.map((u) => ({ ...u, ci: ciReal(u.ci) }));
  },

  /** La persona existe, es de la empresa y quien pide tiene autoridad sobre ella. */
  async exigir(id: string, actor: UsuarioSesion) {
    const objetivo = await prisma.usuario.findFirst({ where: { id, empresaId: actor.empresaId! } });
    if (!objetivo) throw new ApiError(404, 'No encontramos a esa persona');
    if (objetivo.id === actor.userId) throw new ApiError(400, 'No puedes modificar tu propia cuenta desde aquí. Usa tu perfil.');
    if (!rolesACargo(actor.rol).includes(objetivo.rol)) {
      throw new ApiError(403, 'Tu cargo no permite modificar a esa persona');
    }
    if (!isOwnerRole(actor.rol) && objetivo.sucursalId !== actor.sucursalId) throw new ApiError(403, 'Esa persona es de otra sucursal');
    return objetivo;
  },

  /** Valida cargo y sucursal, y devuelve la sucursal que corresponde guardar. */
  async revisarPuesto(actor: UsuarioSesion, d: { rol: Rol; sucursalId?: string | null }, idActual?: string): Promise<string | null> {
    if (!rolesACargo(actor.rol).includes(d.rol)) {
      throw new ApiError(403, `Tu cargo no permite asignar el puesto de ${NOMBRE_ROL[d.rol].toLowerCase()}`);
    }
    if (d.rol === 'CO_OWNER') return null; // un co-dueño ve todas las sucursales

    if (isOwnerRole(actor.rol) && !d.sucursalId) throw new ApiError(400, 'Elige en qué sucursal trabajará', { campo: 'sucursalId' });
    const sucursalId = await sucursalesService.destino(actor, d.sucursalId ?? undefined);

    if (d.rol === 'ADMINISTRADOR') {
      const sucursal = await sucursalesService.exigir(sucursalId, actor.empresaId!);
      const yaHay = await prisma.usuario.count({
        where: { sucursalId, rol: 'ADMINISTRADOR', estado: { not: 'CERRADO' }, id: idActual ? { not: idActual } : undefined },
      });
      if (yaHay >= sucursal.maxAdministradores) {
        throw new ApiError(409, `${sucursal.nombre} ya tiene ${yaHay} de ${sucursal.maxAdministradores} administradores. Cambia ese máximo en Sucursales si necesitas más.`, { campo: 'rol' });
      }
    }
    return sucursalId;
  },

  async avisarSiExiste(d: { correo: string; ci: string }, empresaId: string, idActual?: string) {
    const otro = await prisma.usuario.findFirst({
      where: { empresaId, id: idActual ? { not: idActual } : undefined, OR: [{ correo: { equals: d.correo, mode: 'insensitive' } }, { ci: d.ci }] },
      orderBy: { estado: 'asc' },
    });
    if (!otro) return;
    const campo = otro.ci === d.ci ? 'ci' : 'correo';
    if (otro.estado === 'CERRADO') {
      throw new ApiError(409, `${otro.nombreCompleto} ya trabajó aquí con ese ${campo === 'ci' ? 'CI' : 'correo'}. Puedes reactivar su cuenta.`, {
        campo, reactivateId: otro.id, reactivateNombre: otro.nombreCompleto,
      });
    }
    throw new ApiError(409, `Ese ${campo === 'ci' ? 'CI' : 'correo'} ya lo usa ${otro.nombreCompleto}`, { campo });
  },

  async enviarBienvenida(d: DatosUsuario, sucursalId: string | null, actor: UsuarioSesion) {
    const [empresa, sucursal, quien] = await Promise.all([
      prisma.empresa.findUnique({ where: { id: actor.empresaId! }, select: { nombre: true } }),
      sucursalId ? prisma.sucursal.findUnique({ where: { id: sucursalId }, select: { nombre: true } }) : null,
      prisma.usuario.findUnique({ where: { id: actor.userId }, select: { nombreCompleto: true } }),
    ]);
    await correoService.bienvenida({
      correo: d.correo, nombre: d.nombreCompleto.split(' ')[0], rol: d.rol, ci: d.ci,
      empresa: empresa?.nombre ?? 'tu tienda', sucursal: sucursal?.nombre, registradoPor: quien?.nombreCompleto ?? 'Administración',
    });
  },

  async crear(d: DatosUsuario, actor: UsuarioSesion) {
    const sucursalId = await this.revisarPuesto(actor, d);
    await this.avisarSiExiste(d, actor.empresaId!);
    await planesService.exigirCupo(actor.empresaId!, 'empleados');

    const usuario = await prisma.usuario.create({
      data: { ...d, sucursalId, empresaId: actor.empresaId!, password: await hashPassword(d.ci), debeCambiarPass: true, estado: 'ACTIVO' },
      select: VISIBLE,
    });
    void this.enviarBienvenida(d, sucursalId, actor).catch((err) => console.error('Correo de bienvenida:', err));
    return usuario;
  },

  /** Vuelve a dar de alta a alguien eliminado: entra otra vez con su CI como contraseña inicial. */
  async reactivar(id: string, d: DatosUsuario, actor: UsuarioSesion) {
    const objetivo = await prisma.usuario.findFirst({ where: { id, empresaId: actor.empresaId!, estado: 'CERRADO' } });
    if (!objetivo) throw new ApiError(404, 'Esa cuenta ya no se puede reactivar');
    const sucursalId = await this.revisarPuesto(actor, d);
    await this.avisarSiExiste(d, actor.empresaId!, id);
    await planesService.exigirCupo(actor.empresaId!, 'empleados');

    const usuario = await this.guardar(objetivo, {
      ...d, sucursalId, estado: 'ACTIVO', password: await hashPassword(d.ci), debeCambiarPass: true,
      resetPin: null, resetPinExpires: null, sesionVersion: { increment: 1 },
    }, actor);
    void this.enviarBienvenida(d, sucursalId, actor).catch((err) => console.error('Correo de bienvenida:', err));
    return usuario;
  },

  async actualizar(id: string, d: DatosUsuario, actor: UsuarioSesion) {
    const objetivo = await this.exigir(id, actor);
    const sucursalId = await this.revisarPuesto(actor, d, id);
    await this.avisarSiExiste(d, actor.empresaId!, id);
    return this.guardar(objetivo, { ...d, sucursalId }, actor);
  },

  /** Mandar a alguien a trabajar a otra sucursal. Vale desde ese momento: lo que ya vendió se queda donde lo vendió. */
  async cambiarSucursal(id: string, sucursalId: string, actor: UsuarioSesion) {
    const objetivo = await this.exigir(id, actor);
    if (objetivo.rol === 'CO_OWNER') throw new ApiError(400, 'Un co-dueño ya trabaja en todas las sucursales');
    await this.revisarPuesto(actor, { rol: objetivo.rol, sucursalId }, id);
    return this.guardar(objetivo, { sucursalId }, actor);
  },

  /** Guarda los cambios de una persona y, si pasa a otra sucursal, anota por dónde pasó. */
  async guardar(antes: { id: string; sucursalId: string | null }, data: Prisma.UsuarioUncheckedUpdateInput & { sucursalId: string | null }, actor: UsuarioSesion) {
    const [de, a] = [antes.sucursalId, data.sucursalId];
    return prisma.$transaction(async (tx) => {
      if (a && a !== de) {
        const ultimo = await tx.traslado.findFirst({ where: { usuarioId: antes.id }, orderBy: { fecha: 'desc' } });
        if (ultimo && ultimo.aId === de && ultimo.deId === a && Date.now() - ultimo.fecha.getTime() < ARREPENTIRSE_MS) {
          await tx.traslado.delete({ where: { id: ultimo.id } });
        } else {
          const sucursales = await tx.sucursal.findMany({ where: { id: { in: [a, ...(de ? [de] : [])] } }, select: { id: true, nombre: true } });
          const nombre = (id: string | null) => sucursales.find((s) => s.id === id)?.nombre;
          const quien = await tx.usuario.findUniqueOrThrow({ where: { id: actor.userId }, select: { nombreCompleto: true } });
          await tx.traslado.create({ data: { usuarioId: antes.id, deId: de, de: nombre(de), aId: a, a: nombre(a)!, movidoPor: quien.nombreCompleto } });
        }
      }
      return tx.usuario.update({ where: { id: antes.id }, data, select: VISIBLE });
    });
  },

  /** Cuánto vendió y por qué sucursales pasó. Quien administra una sucursal ve lo que vendió en la suya; los dueños, y cada quien de sí mismo, todo. */
  async recorrido(id: string, user: UsuarioSesion) {
    const todo = isOwnerRole(user.rol) || id === user.userId;
    const persona = await prisma.usuario.findFirst({ where: { id, empresaId: user.empresaId!, ...(todo ? {} : { sucursalId: user.sucursalId ?? '' }) }, select: { id: true } });
    if (!persona || (!todo && user.rol === 'EMPLEADO')) throw new ApiError(404, 'No encontramos a esa persona');

    const suyas = { empresaId: user.empresaId!, vendedorId: id, sucursalId: todo ? undefined : user.sucursalId! };
    const [mes, total, traslados] = await Promise.all([
      ventasService.porSucursal({ ...suyas, fecha: { gte: inicioDeMes() } }),
      prisma.venta.aggregate({ where: suyas, _count: true, _sum: { totalCobrado: true } }),
      prisma.traslado.findMany({ where: { usuarioId: id }, select: { id: true, fecha: true, de: true, a: true, movidoPor: true }, orderBy: { fecha: 'desc' }, take: 30 }),
    ]);
    return { mes, total: { ventas: total._count, ingresos: redondear(total._sum.totalCobrado ?? 0) }, traslados };
  },

  async cambiarEstado(id: string, estado: 'ACTIVO' | 'BLOQUEADO', actor: UsuarioSesion) {
    await this.exigir(id, actor);
    return prisma.usuario.update({ where: { id }, data: { estado }, select: VISIBLE });
  },

  /** No se borra de verdad: sus ventas deben seguir diciendo quién las hizo. */
  async eliminar(id: string, actor: UsuarioSesion) {
    await this.exigir(id, actor);
    await prisma.usuario.update({ where: { id }, data: { estado: 'CERRADO' } });
  },
};
