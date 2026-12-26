// backend/src/services/caja.service.ts
//
// La caja de una sucursal en un día: el cambio que se dejó, más lo que entró en efectivo,
// menos lo que se sacó para gastos. Lo cobrado por QR o tarjeta no pasa por la caja.

import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { redondear } from '../shared/esquemas';
import { desdeBolivia, hoyReloj } from '../shared/fechas';
import { isOwnerRole } from '../shared/helpers';
import type { UsuarioSesion } from '../shared/middlewares/authMiddleware';
import { aDia, sumarDias, sumarMeses, textoDia } from '../shared/suscripcion';

const GASTO = {
  id: true, dia: true, creadoEn: true, monto: true, motivo: true, factura: true, sucursalId: true, usuarioId: true,
  sucursal: { select: { nombre: true } },
  usuario: { select: { nombreCompleto: true } },
} satisfies Prisma.GastoSelect;

const sumar = (lista: { monto: number }[]) => redondear(lista.reduce((s, x) => s + x.monto, 0));

/** Lo que entró en efectivo cada día en cada sucursal, de `desde` a `hasta` incluidos. */
async function enEfectivo(empresaId: string, sucursalId: string | undefined, desde: Date, hasta: Date) {
  const filas = await prisma.$queryRaw<{ dia: Date; sucursalId: string; monto: number }[]>`
    SELECT date_trunc('day', v."fecha" - interval '4 hours') AS dia, v."sucursalId", SUM(p."monto") AS monto
    FROM "PagoVenta" p JOIN "Venta" v ON v."id" = p."ventaId"
    WHERE v."empresaId" = ${empresaId} AND p."metodo" = 'EFECTIVO'
      AND v."fecha" >= (${desdeBolivia(desde)}::timestamptz AT TIME ZONE 'UTC')
      AND v."fecha" < (${desdeBolivia(sumarDias(hasta, 1))}::timestamptz AT TIME ZONE 'UTC')
      ${sucursalId ? Prisma.sql`AND v."sucursalId" = ${sucursalId}` : Prisma.empty}
    GROUP BY 1, 2`;
  return filas.map((f) => ({ ...f, dia: textoDia(f.dia) }));
}

export const cajaService = {
  async gastos(empresaId: string, sucursalId: string | undefined, dias: { desde?: string; hasta?: string }) {
    const gastos = await prisma.gasto.findMany({
      where: { empresaId, sucursalId, dia: { gte: dias.desde && aDia(dias.desde), lte: dias.hasta && aDia(dias.hasta) } },
      select: GASTO,
      orderBy: [{ dia: 'desc' }, { creadoEn: 'desc' }],
    });
    return gastos.map((g) => ({ ...g, dia: textoDia(g.dia) }));
  },

  /** Cómo está la caja de cada sucursal ese día, y en qué se gastó. */
  async delDia(empresaId: string, sucursalId: string | undefined, dia: string) {
    const fecha = aDia(dia);
    const [sucursales, entradas, gastos] = await Promise.all([
      prisma.sucursal.findMany({
        where: { empresaId, id: sucursalId },
        // El cambio de un día es el último que se puso hasta entonces
        select: { id: true, nombre: true, estado: true, cambios: { where: { dia: { lte: fecha } }, orderBy: { dia: 'desc' }, take: 1, select: { monto: true } } },
        orderBy: { nombre: 'asc' },
      }),
      enEfectivo(empresaId, sucursalId, fecha, fecha),
      this.gastos(empresaId, sucursalId, { desde: dia, hasta: dia }),
    ]);
    const cajas = sucursales.map((s) => {
      const cambio = s.cambios[0]?.monto ?? 0;
      const efectivo = sumar(entradas.filter((e) => e.sucursalId === s.id));
      const gastado = sumar(gastos.filter((g) => g.sucursalId === s.id));
      return { sucursalId: s.id, sucursal: s.nombre, abierta: s.estado === 'ACTIVO', cambio, efectivo, gastado, queda: redondear(cambio + efectivo - gastado) };
    });
    return { dia, cajas: cajas.filter((c) => c.abierta || c.efectivo || c.gastado), gastos };
  },

  /** El mes de ese día: sus gastos y, de cada día con movimiento, cuánto entró en efectivo y cuánto se gastó. */
  async delMes(empresaId: string, sucursalId: string | undefined, dia: string) {
    const desde = aDia(`${dia.slice(0, 7)}-01`);
    const hasta = sumarDias(sumarMeses(desde, 1), -1);
    const [entradas, gastos] = await Promise.all([
      enEfectivo(empresaId, sucursalId, desde, hasta),
      this.gastos(empresaId, sucursalId, { desde: textoDia(desde), hasta: textoDia(hasta) }),
    ]);
    const dias = [...new Set([...entradas, ...gastos].map((x) => x.dia))].sort().reverse();
    return {
      desde: textoDia(desde), hasta: textoDia(hasta), gastado: sumar(gastos), gastos,
      dias: dias.map((d) => ({ dia: d, efectivo: sumar(entradas.filter((e) => e.dia === d)), gastado: sumar(gastos.filter((g) => g.dia === d)) })),
    };
  },

  /** Vale desde hoy en adelante. Con `soloHoy`, mañana vuelve al que había. */
  async ponerCambio(sucursalId: string, monto: number, soloHoy: boolean) {
    const hoy = hoyReloj();
    await prisma.$transaction(async (tx) => {
      const habia = await tx.cambioCaja.findFirst({ where: { sucursalId, dia: { lte: hoy } }, orderBy: { dia: 'desc' } });
      await tx.cambioCaja.upsert({ where: { sucursalId_dia: { sucursalId, dia: hoy } }, update: { monto }, create: { sucursalId, dia: hoy, monto } });
      if (!soloHoy) await tx.cambioCaja.deleteMany({ where: { sucursalId, dia: { gt: hoy } } });
      else if (!(await tx.cambioCaja.count({ where: { sucursalId, dia: { gt: hoy } } }))) {
        await tx.cambioCaja.create({ data: { sucursalId, dia: sumarDias(hoy, 1), monto: habia?.monto ?? 0 } });
      }
    });
  },

  async gastar(d: { empresaId: string; sucursalId: string; usuarioId: string; dia: string; monto: number; motivo: string; factura?: string | null }) {
    const gasto = await prisma.gasto.create({ data: { ...d, dia: aDia(d.dia) }, select: GASTO });
    return { ...gasto, dia: d.dia };
  },

  /** Los dueños borran cualquiera; quien administra, los de su sucursal; un empleado, solo los que anotó hoy. */
  async borrarGasto(id: string, user: UsuarioSesion) {
    const gasto = await prisma.gasto.findFirst({ where: { id, empresaId: user.empresaId! } });
    if (!gasto) throw new ApiError(404, 'Ese gasto ya no está');
    const suyoDeHoy = gasto.usuarioId === user.userId && gasto.dia.getTime() === hoyReloj().getTime();
    if (!isOwnerRole(user.rol) && (gasto.sucursalId !== user.sucursalId || (user.rol !== 'ADMINISTRADOR' && !suyoDeHoy))) {
      throw new ApiError(403, 'Solo puedes borrar los gastos que anotaste hoy');
    }
    await prisma.gasto.delete({ where: { id } });
  },
};
