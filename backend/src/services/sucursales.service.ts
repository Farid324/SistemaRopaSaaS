// backend/src/services/sucursales.service.ts

import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { inicioDeMes } from '../shared/fechas';
import { redondear } from '../shared/esquemas';
import { isOwnerRole } from '../shared/helpers';
import type { UsuarioSesion } from '../shared/middlewares/authMiddleware';
import { cajaService } from './caja.service';
import { fotosService } from './fotos.service';
import { planesService } from './planes.service';

export interface DatosSucursal {
  nombre: string;
  ciudad?: string | null;
  direccion?: string | null;
  detalles?: string | null;
  horarios?: string | null;
  telefono?: string | null;
  maxAdministradores: number;
  estado: 'ACTIVO' | 'CERRADO';
}

export const sucursalesService = {
  /** Con lo que tiene cada una y lo que vendió este mes, para compararlas. */
  async listar(empresaId: string) {
    const [sucursales, delMes] = await Promise.all([
      prisma.sucursal.findMany({
        where: { empresaId },
        include: {
          _count: {
            select: {
              usuarios: { where: { estado: { not: 'CERRADO' } } },
              prendas: { where: { estadoVenta: { not: 'VENDIDO' } } },
              ventas: true,
            },
          },
        },
        orderBy: { nombre: 'asc' },
      }),
      prisma.venta.groupBy({ by: ['sucursalId'], where: { sucursal: { empresaId }, fecha: { gte: inicioDeMes() } }, _sum: { totalCobrado: true } }),
    ]);
    const ingresos = new Map(delMes.map((v) => [v.sucursalId, v._sum.totalCobrado]));
    return sucursales.map((s) => ({ ...s, ingresosMes: redondear(ingresos.get(s.id) ?? 0) }));
  },

  async exigir(id: string, empresaId: string) {
    const sucursal = await prisma.sucursal.findFirst({ where: { id, empresaId } });
    if (!sucursal) throw new ApiError(404, 'No encontramos esa sucursal');
    return sucursal;
  },

  /**
   * Sucursal donde se guarda algo nuevo (prenda, venta, importación).
   * Los dueños la eligen y se comprueba que sea suya; el resto usa siempre la propia.
   */
  async destino(user: UsuarioSesion, pedida?: string): Promise<string> {
    if (!isOwnerRole(user.rol)) {
      if (!user.sucursalId) throw new ApiError(403, 'Todavía no tienes una sucursal asignada.', { codigo: 'SIN_SUCURSAL' });
      return user.sucursalId;
    }
    if (pedida) return (await this.exigir(pedida, user.empresaId!)).id;
    const [unica, ...otras] = await prisma.sucursal.findMany({ where: { empresaId: user.empresaId! }, select: { id: true }, take: 2 });
    if (unica && !otras.length) return unica.id;
    throw new ApiError(400, unica ? 'Elige una sucursal' : 'Primero crea una sucursal', { campo: 'sucursalId' });
  },

  /** Con dos iguales no se sabría cuál es cuál en los filtros, los reportes ni al importar. */
  async exigirNombreLibre(nombre: string, empresaId: string) {
    const otra = await prisma.sucursal.findFirst({ where: { empresaId, nombre: { equals: nombre, mode: 'insensitive' } }, select: { id: true } });
    if (otra) throw new ApiError(409, 'Ya tienes una sucursal con ese nombre', { campo: 'nombre' });
  },

  async crear(datos: DatosSucursal, empresaId: string) {
    await planesService.exigirCupo(empresaId, 'sucursales');
    await this.exigirNombreLibre(datos.nombre, empresaId);
    return prisma.sucursal.create({ data: { ...datos, empresaId } });
  },

  async actualizar(id: string, datos: DatosSucursal, empresaId: string) {
    const { nombre } = await this.exigir(id, empresaId);
    if (datos.nombre.toLowerCase() !== nombre.toLowerCase()) await this.exigirNombreLibre(datos.nombre, empresaId);
    return prisma.sucursal.update({ where: { id }, data: datos });
  },

  /** Todo lo que se perdería al eliminar la sucursal. */
  async resumenParaEliminar(id: string, empresaId: string) {
    const { nombre } = await this.exigir(id, empresaId);
    const [usuarios, prendas, ventas, gastos] = await Promise.all([
      prisma.usuario.count({ where: { sucursalId: id, estado: { not: 'CERRADO' } } }),
      prisma.prenda.count({ where: { sucursalId: id } }),
      prisma.venta.count({ where: { sucursalId: id } }),
      prisma.gasto.count({ where: { sucursalId: id } }),
    ]);
    return { id, nombre, usuarios, prendas, ventas, gastos };
  },

  async exportar(id: string, empresaId: string) {
    const { nombre } = await this.exigir(id, empresaId);
    const [prendas, ventas, gastos] = await Promise.all([
      prisma.prenda.findMany({
        where: { sucursalId: id },
        select: {
          codigo: true, tipoCodigo: true, marca: true, tipo: true, para: true, color: true, talla: true, detalles: true,
          estado: true, precio: true, rebaja: true, estadoVenta: true,
        },
        orderBy: { codigo: 'asc' },
      }),
      prisma.venta.findMany({
        where: { sucursalId: id },
        select: {
          id: true, fecha: true, totalCobrado: true,
          vendedor: { select: { nombreCompleto: true } },
          detallesPrendas: { select: { precioVendido: true, rebaja: true, motivoRebaja: true, prenda: { select: { codigo: true, tipo: true, marca: true } } } },
          metodosDePago: { select: { metodo: true, monto: true } },
        },
        orderBy: { fecha: 'desc' },
      }),
      cajaService.gastos(empresaId, id, {}),
    ]);
    return { nombre, prendas, ventas, gastos };
  },

  /** Borra la sucursal con sus prendas, ventas, cambios y gastos (estos dos se van solos con ella). El personal no se borra: queda sin sucursal. */
  async eliminar(id: string, empresaId: string) {
    await this.exigir(id, empresaId);
    if ((await prisma.sucursal.count({ where: { empresaId } })) === 1) {
      throw new ApiError(409, 'Es tu única sucursal. Crea otra antes de eliminar esta.');
    }
    const fotos = await prisma.prenda.findMany({ where: { sucursalId: id, foto: { not: null } }, select: { foto: true } });

    await prisma.$transaction(
      [
        prisma.pagoVenta.deleteMany({ where: { venta: { sucursalId: id } } }),
        prisma.detalleVenta.deleteMany({ where: { venta: { sucursalId: id } } }),
        prisma.venta.deleteMany({ where: { sucursalId: id } }),
        // Prendas de esta sucursal que se vendieron en otra
        prisma.detalleVenta.deleteMany({ where: { prenda: { sucursalId: id } } }),
        prisma.prenda.deleteMany({ where: { sucursalId: id } }),
        prisma.usuario.updateMany({ where: { sucursalId: id }, data: { sucursalId: null } }),
        prisma.sucursal.delete({ where: { id } }),
      ],
    );
    await fotosService.borrar(...fotos.map((f) => f.foto));
  },
};
