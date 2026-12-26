// backend/src/services/ventas.service.ts

import { MetodoPago, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { redondear } from '../shared/esquemas';
import { precioFinal } from '../shared/helpers';

export interface FiltrosVenta {
  empresaId: string;
  sucursalId?: string;
  vendedorId?: string;
  metodo?: MetodoPago;
  buscar?: string;
  fecha?: { gte?: Date; lt?: Date };
}

const COMPLETA = {
  vendedor: { select: { nombreCompleto: true, rol: true } },
  sucursal: { select: { nombre: true, direccion: true } },
  detallesPrendas: {
    select: {
      id: true, precioVendido: true, rebaja: true, motivoRebaja: true,
      prenda: { select: { id: true, codigo: true, marca: true, tipo: true, talla: true, detalles: true, foto: true, precio: true } },
    },
  },
  metodosDePago: { select: { metodo: true, monto: true } },
} satisfies Prisma.VentaInclude;

function donde(f: FiltrosVenta): Prisma.VentaWhereInput {
  const contiene = f.buscar ? { contains: f.buscar, mode: 'insensitive' as const } : undefined;
  return {
    empresaId: f.empresaId,
    sucursalId: f.sucursalId,
    vendedorId: f.vendedorId,
    fecha: f.fecha,
    metodosDePago: f.metodo ? { some: { metodo: f.metodo } } : undefined,
    OR: contiene
      ? [
          { id: { startsWith: f.buscar!.toLowerCase() } }, // el número de venta son los primeros 8 caracteres
          { vendedor: { nombreCompleto: contiene } },
          { detallesPrendas: { some: { prenda: { OR: [{ codigo: contiene }, { marca: contiene }, { tipo: contiene }] } } } },
        ]
      : undefined,
  };
}

export const ventasService = {
  async listar(f: FiltrosVenta, pagina: number, porPagina: number) {
    const where = donde(f);
    const [items, suma, prendas, porSucursal] = await Promise.all([
      prisma.venta.findMany({ where, include: COMPLETA, orderBy: [{ fecha: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.venta.aggregate({ where, _count: true, _sum: { totalCobrado: true } }),
      prisma.detalleVenta.aggregate({ where: { venta: where }, _count: true, _sum: { rebaja: true } }),
      this.porSucursal(where),
    ]);
    return {
      items, total: suma._count, pagina, porPagina,
      resumen: {
        transacciones: suma._count, ingresos: redondear(suma._sum.totalCobrado ?? 0), prendas: prendas._count,
        rebajado: redondear(prendas._sum.rebaja ?? 0), porSucursal,
      },
    };
  },

  /** Lo vendido, repartido por sucursal: así quien trabajó en dos ve lo de ambas junto y por separado. */
  async porSucursal(where: Prisma.VentaWhereInput) {
    const grupos = await prisma.venta.groupBy({ by: ['sucursalId'], where, _count: true, _sum: { totalCobrado: true } });
    const nombres = new Map((await prisma.sucursal.findMany({ where: { id: { in: grupos.map((g) => g.sucursalId) } }, select: { id: true, nombre: true } })).map((s) => [s.id, s.nombre]));
    return grupos
      .map((g) => ({ sucursalId: g.sucursalId, sucursal: nombres.get(g.sucursalId)!, ventas: g._count, ingresos: redondear(g._sum.totalCobrado ?? 0) }))
      .sort((a, b) => b.ingresos - a.ingresos);
  },

  /** Quiénes vendieron en lo que esa persona puede ver, también si ya no están: para el filtro “Quién vendió”. */
  async vendedores(empresaId: string, sucursalId: string | undefined, propio: string) {
    return prisma.usuario.findMany({
      where: { OR: [{ ventasRealizadas: { some: { empresaId, sucursalId } } }, { id: propio, ventasRealizadas: { some: { empresaId } } }] },
      select: { id: true, nombreCompleto: true },
      orderBy: { nombreCompleto: 'asc' },
    });
  },

  async crear(d: {
    empresaId: string; sucursalId: string; vendedorId: string; prendaIds: string[]; metodosPago: { metodo: MetodoPago; monto: number }[];
    /** Lo que se baja en el mostrador, aparte de la rebaja que ya tenga en la etiqueta. */
    rebajas?: { prendaId: string; monto: number; motivo?: string | null }[];
  }) {
    const ids = [...new Set(d.prendaIds)];
    const rebajas = new Map(d.rebajas?.map((r) => [r.prendaId, r]));

    return prisma.$transaction(async (tx) => {
      // Primero se apartan las prendas. Si otra caja vendió alguna un instante antes,
      // este update no la cuenta y la venta entera se cancela: nadie vende dos veces lo mismo.
      const { count } = await tx.prenda.updateMany({
        where: { id: { in: ids }, empresaId: d.empresaId, estadoVenta: { in: ['DISPONIBLE', 'RESERVADO'] } },
        data: { estadoVenta: 'VENDIDO' },
      });
      const prendas = await tx.prenda.findMany({ where: { id: { in: ids }, empresaId: d.empresaId } });

      if (count !== ids.length) {
        const conVenta = new Set((await tx.detalleVenta.findMany({ where: { prendaId: { in: ids } }, select: { prendaId: true } })).map((x) => x.prendaId));
        const vendidas = prendas.filter((p) => conVenta.has(p.id));
        const nombres = vendidas.map((p) => `${p.tipo} ${p.codigo}`).join(', ');
        throw new ApiError(409, nombres ? `Ya se vendió: ${nombres}. Quítala de la venta para continuar.` : 'Alguna prenda ya no está disponible.', {
          codigo: 'PRENDA_VENDIDA', prendaIds: vendidas.map((p) => p.id),
        });
      }

      const detalles = prendas.map((p) => {
        const precio = precioFinal(p);
        const { monto = 0, motivo = null } = rebajas.get(p.id) ?? {};
        if (monto >= precio) {
          throw new ApiError(400, `${p.tipo} ${p.codigo} cuesta Bs ${precio}: la rebaja tiene que ser menor.`, { codigo: 'REBAJA_ALTA', prendaIds: [p.id] });
        }
        return { prendaId: p.id, precioVendido: redondear(precio - monto), rebaja: monto, motivoRebaja: monto ? motivo : null };
      });
      const total = redondear(detalles.reduce((s, x) => s + x.precioVendido, 0));
      const pagos = d.metodosPago.length ? d.metodosPago : [{ metodo: 'EFECTIVO' as MetodoPago, monto: total }];
      const pagado = redondear(pagos.reduce((s, p) => s + p.monto, 0));
      if (pagado !== total) {
        throw new ApiError(409, `Los pagos suman Bs ${pagado} y el total es Bs ${total}. Revisa los precios y vuelve a cobrar.`, { codigo: 'PAGO_NO_CUADRA', total });
      }

      return tx.venta.create({
        data: {
          totalCobrado: total, empresaId: d.empresaId, sucursalId: d.sucursalId, vendedorId: d.vendedorId,
          detallesPrendas: { create: detalles },
          metodosDePago: { create: pagos },
        },
        include: COMPLETA,
      });
    });
  },
};
