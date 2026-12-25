// backend/src/services/dashboard.service.ts

import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { redondear } from '../shared/esquemas';
import { hoyReloj, desdeBolivia, rangoDeDias } from '../shared/fechas';
import { FiltrosVenta, ventasService } from './ventas.service';

/** Cuántos tramos muestra cada periodo de los gráficos, contando el actual. */
const PERIODOS = {
  diario: { unidad: 'day', tramos: 14 },
  semanal: { unidad: 'week', tramos: 8 },
  mensual: { unidad: 'month', tramos: 12 },
  anual: { unidad: 'year', tramos: 5 },
} as const;
export type Periodo = keyof typeof PERIODOS;

/** Primer día (en hora de Bolivia) del tramo que está `atras` tramos antes del actual. */
function inicioDeTramo(periodo: Periodo, atras: number, hoy = hoyReloj()): Date {
  const [anio, mes, dia] = [hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()];
  if (periodo === 'anual') return new Date(Date.UTC(anio - atras, 0, 1));
  if (periodo === 'mensual') return new Date(Date.UTC(anio, mes - atras, 1));
  if (periodo === 'semanal') return new Date(Date.UTC(anio, mes, dia - ((hoy.getUTCDay() + 6) % 7) - 7 * atras)); // desde el lunes
  return new Date(Date.UTC(anio, mes, dia - atras));
}

export const dashboardService = {
  /** Lo que se ve al abrir el panel. `propias` limita la lista de hoy a las ventas de esa persona. */
  async resumen(empresaId: string, sucursalId?: string, propias?: string) {
    const hoy = hoyReloj().toISOString().slice(0, 10);
    const donde = { empresaId, sucursalId };

    const [grupos, stock, totales, prendasVendidas, ventasDeHoy] = await Promise.all([
      prisma.prenda.groupBy({ by: ['estadoVenta'], where: donde, _count: true }),
      prisma.$queryRaw<{ valor: number | null }[]>`
        SELECT SUM(COALESCE(NULLIF("rebaja", 0), "precio")) AS valor FROM "Prenda"
        WHERE "empresaId" = ${empresaId} AND "estadoVenta" <> 'VENDIDO'
        ${sucursalId ? Prisma.sql`AND "sucursalId" = ${sucursalId}` : Prisma.empty}`,
      prisma.venta.aggregate({ where: donde, _count: true, _sum: { totalCobrado: true } }),
      prisma.detalleVenta.count({ where: { venta: donde } }),
      ventasService.listar({ ...donde, vendedorId: propias, fecha: rangoDeDias(hoy, hoy) }, 1, 200),
    ]);

    const inventario = { DISPONIBLE: 0, RESERVADO: 0, VENDIDO: 0 };
    for (const g of grupos) inventario[g.estadoVenta] = g._count;

    return {
      inventario: { ...inventario, total: inventario.DISPONIBLE + inventario.RESERVADO + inventario.VENDIDO, valor: redondear(stock[0]?.valor ?? 0) },
      totales: { ingresos: redondear(totales._sum.totalCobrado ?? 0), ventas: totales._count, prendas: prendasVendidas },
      hoy: { fecha: hoy, ...ventasDeHoy.resumen, ventas: ventasDeHoy.items },
    };
  },

  /** Ingresos, ventas y prendas por tramo, incluidos los tramos sin ventas. */
  async series(empresaId: string, periodo: Periodo, sucursalId?: string) {
    const { unidad, tramos } = PERIODOS[periodo];
    const inicios = Array.from({ length: tramos }, (_, i) => inicioDeTramo(periodo, tramos - 1 - i));

    const filas = await prisma.$queryRaw<{ tramo: Date; ingresos: number; ventas: number; prendas: number }[]>`
      SELECT date_trunc(${unidad}, v."fecha" - interval '4 hours') AS tramo,
             SUM(v."totalCobrado") AS ingresos,
             COUNT(*)::int AS ventas,
             SUM((SELECT COUNT(*) FROM "DetalleVenta" d WHERE d."ventaId" = v."id"))::int AS prendas
      FROM "Venta" v
      WHERE v."empresaId" = ${empresaId} AND v."fecha" >= (${desdeBolivia(inicios[0])}::timestamptz AT TIME ZONE 'UTC')
      ${sucursalId ? Prisma.sql`AND v."sucursalId" = ${sucursalId}` : Prisma.empty}
      GROUP BY 1`;

    const porTramo = new Map(filas.map((f) => [f.tramo.getTime(), f]));
    return inicios.map((inicio) => {
      const f = porTramo.get(inicio.getTime());
      return { desde: inicio.toISOString().slice(0, 10), ingresos: redondear(f?.ingresos ?? 0), ventas: f?.ventas ?? 0, prendas: f?.prendas ?? 0 };
    });
  },

  /** Todo lo que necesita un reporte imprimible de un periodo. */
  async reporte(f: FiltrosVenta) {
    const donde: Prisma.VentaWhereInput = { empresaId: f.empresaId, sucursalId: f.sucursalId, vendedorId: f.vendedorId, fecha: f.fecha };
    const [empresa, sucursal, lista, porMetodo, grupos] = await Promise.all([
      prisma.empresa.findUniqueOrThrow({ where: { id: f.empresaId }, select: { nombre: true } }),
      f.sucursalId ? prisma.sucursal.findUnique({ where: { id: f.sucursalId }, select: { nombre: true } }) : null,
      ventasService.listar(f, 1, 20_000),
      prisma.pagoVenta.groupBy({ by: ['metodo'], where: { venta: donde }, _sum: { monto: true } }),
      prisma.prenda.groupBy({ by: ['estadoVenta'], where: { empresaId: f.empresaId, sucursalId: f.sucursalId }, _count: true }),
    ]);

    const metodos = { EFECTIVO: 0, QR: 0, TARJETA: 0 };
    for (const m of porMetodo) metodos[m.metodo] = redondear(m._sum.monto ?? 0);
    const inventario = { DISPONIBLE: 0, RESERVADO: 0, VENDIDO: 0 };
    for (const g of grupos) inventario[g.estadoVenta] = g._count;

    return { empresa: empresa.nombre, sucursal: sucursal?.nombre ?? null, resumen: { ...lista.resumen, porMetodo: metodos }, ventas: lista.items, inventario };
  },
};
