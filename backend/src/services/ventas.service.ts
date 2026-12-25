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
      id: true, precioVendido: true,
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
    const [items, suma, prendas] = await Promise.all([
      prisma.venta.findMany({ where, include: COMPLETA, orderBy: [{ fecha: 'desc' }, { id: 'desc' }], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.venta.aggregate({ where, _count: true, _sum: { totalCobrado: true } }),
      prisma.detalleVenta.count({ where: { venta: where } }),
    ]);
    return {
      items, total: suma._count, pagina, porPagina,
      resumen: { transacciones: suma._count, ingresos: redondear(suma._sum.totalCobrado ?? 0), prendas },
    };
  },

  async crear(d: {
    empresaId: string; sucursalId: string; vendedorId: string; prendaIds: string[]; metodosPago: { metodo: MetodoPago; monto: number }[];
  }) {
    const ids = [...new Set(d.prendaIds)];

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

      const total = redondear(prendas.reduce((s, p) => s + precioFinal(p), 0));
      const pagos = d.metodosPago.length ? d.metodosPago : [{ metodo: 'EFECTIVO' as MetodoPago, monto: total }];
      const pagado = redondear(pagos.reduce((s, p) => s + p.monto, 0));
      if (pagado !== total) {
        throw new ApiError(409, `Los pagos suman Bs ${pagado} y el total es Bs ${total}. Revisa los precios y vuelve a cobrar.`, { codigo: 'PAGO_NO_CUADRA', total });
      }

      return tx.venta.create({
        data: {
          totalCobrado: total, empresaId: d.empresaId, sucursalId: d.sucursalId, vendedorId: d.vendedorId,
          detallesPrendas: { create: prendas.map((p) => ({ prendaId: p.id, precioVendido: precioFinal(p) })) },
          metodosDePago: { create: pagos },
        },
        include: COMPLETA,
      });
    });
  },
};
