// backend/src/services/suscripciones.service.ts
//
// El cobro de los planes. Los pagos los registra el Super Admin cuando comprueba que el
// dinero llegó: aquí se decide hasta cuándo queda pagada la tienda.

import { Cobro, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { hoyReloj } from '../shared/fechas';
import { aDia, sumarDias, sumarMeses, suscripcionDe, textoDia } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';
import { correoService } from './correo.service';
import { planesService } from './planes.service';

type Tx = Prisma.TransactionClient;
type Antes = { planId: string; cobro: Cobro | null; venceEl: string | null };

const PAGO = { id: true, fecha: true, plan: true, meses: true, monto: true, desde: true, hasta: true } satisfies Prisma.PagoPlanSelect;
const conDias = <T extends { desde: Date; hasta: Date }>(p: T) => ({ ...p, desde: textoDia(p.desde), hasta: textoDia(p.hasta) });

/** Lee la tienda y la aparta mientras dura la operación: dos pagos a la vez no se pisan. */
async function apartar(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT 1 FROM "Empresa" WHERE "id" = ${id} FOR UPDATE`;
  const empresa = await tx.empresa.findUnique({ where: { id }, include: { plan: true } });
  if (!empresa) throw new ApiError(404, 'No encontramos esa tienda');
  return empresa;
}

/** Correos de quienes mandan en la tienda y pueden entrar a pagar. */
export const duenosDe = async (empresaId: string) =>
  (await prisma.usuario.findMany({ where: { empresaId, rol: { in: ['OWNER_PRINCIPAL', 'CO_OWNER'] }, estado: 'ACTIVO' }, select: { correo: true } })).map((u) => u.correo);

export const suscripcionesService = {
  /** Lo que ve el dueño: su plan, cuánto usa, hasta cuándo le alcanza y lo que pagó. */
  async deLaTienda(empresaId: string) {
    const [empresa, uso, pagos, { diasGracia }] = await Promise.all([
      prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { cobro: true, venceEl: true } }),
      planesService.uso(empresaId),
      prisma.pagoPlan.findMany({ where: { empresaId }, select: PAGO, orderBy: { fecha: 'desc' }, take: 60 }),
      ajustesService.leer(),
    ]);
    return { ...uso, suscripcion: suscripcionDe(empresa, diasGracia), pagos: pagos.map(conDias) };
  },

  /** Mientras prueba, el dueño cambia de plan cuando quiere. Después el plan se elige al pagar. */
  async elegirPlan(empresaId: string, planId: string) {
    const plan = await prisma.planSuscripcion.findFirst({ where: { id: planId, visible: true } });
    if (!plan) throw new ApiError(404, 'Ese plan ya no se ofrece');
    await planesService.exigirQueEntre(empresaId, plan);
    const { count } = await prisma.empresa.updateMany({ where: { id: empresaId, cobro: { in: ['PRUEBA', 'SIN_ACTIVAR'] } }, data: { planId } });
    if (!count) throw new ApiError(409, 'Ya tienes un plan pagado. Elige el nuevo cuando hagas tu próximo pago.');
  },

  // ═══════════════════ Super administrador ═══════════════════

  async pagosDe(empresaId: string) {
    const pagos = await prisma.pagoPlan.findMany({ where: { empresaId }, select: { ...PAGO, nota: true, registradoPor: true }, orderBy: { fecha: 'desc' }, take: 60 });
    return pagos.map(conDias);
  },

  async registrarPago(empresaId: string, d: { planId?: string; meses: number; monto: number; nota?: string | null }, quien: string) {
    const [{ diasGracia }, admin] = await Promise.all([
      ajustesService.leer(),
      prisma.usuario.findUniqueOrThrow({ where: { id: quien }, select: { nombreCompleto: true } }),
    ]);
    const pago = await prisma.$transaction(async (tx) => {
      const empresa = await apartar(tx, empresaId);
      const plan = d.planId && d.planId !== empresa.planId ? await tx.planSuscripcion.findUnique({ where: { id: d.planId } }) : empresa.plan;
      if (!plan) throw new ApiError(404, 'No encontramos ese plan');

      // Pagar antes no hace perder días: se suma a lo que le quedaba. Lo que estuvo en pausa no se cobra.
      const hoy = hoyReloj();
      const sigue = ['PRUEBA', 'ACTIVA', 'GRACIA'].includes(suscripcionDe(empresa, diasGracia, hoy).situacion);
      const hasta = sumarMeses(sigue ? empresa.venceEl! : hoy, d.meses);
      const antes: Antes = { planId: empresa.planId, cobro: empresa.cobro, venceEl: empresa.venceEl && textoDia(empresa.venceEl) };
      await tx.empresa.update({ where: { id: empresaId }, data: { planId: plan.id, cobro: 'PAGADO', venceEl: hasta, avisadaEl: null } });
      return tx.pagoPlan.create({
        data: {
          empresaId, tienda: empresa.nombre, plan: plan.nombre, meses: d.meses, monto: d.monto, nota: d.nota,
          desde: sigue ? sumarDias(empresa.venceEl!, 1) : hoy, hasta, registradoPor: admin.nombreCompleto, antes,
        },
      });
    });
    const resumen = conDias(pago);
    void duenosDe(empresaId).then((correos) => Promise.all(correos.map((c) => correoService.reciboPago(c, resumen)))).catch((e) => console.error('Recibo de pago:', e));
    return resumen;
  },

  /** Deshace el último pago: la tienda vuelve al plan y a la fecha que tenía antes de él. */
  async anularPago(id: string) {
    await prisma.$transaction(async (tx) => {
      const pago = await tx.pagoPlan.findUnique({ where: { id } });
      if (!pago) throw new ApiError(404, 'Ese pago ya no existe');
      if (pago.empresaId) {
        const empresa = await apartar(tx, pago.empresaId);
        const ultimo = await tx.pagoPlan.findFirst({ where: { empresaId: pago.empresaId }, orderBy: { fecha: 'desc' }, select: { id: true } });
        if (ultimo?.id !== id) throw new ApiError(409, 'Solo se puede anular el último pago. Para corregir uno anterior, cambia la fecha en que vence.');
        const antes = pago.antes as Antes;
        // Si después del pago la pusiste de cortesía, eso no se toca.
        if (empresa.cobro !== 'CORTESIA') {
          await tx.empresa.update({ where: { id: empresa.id }, data: { planId: antes.planId, cobro: antes.cobro, venceEl: antes.venceEl ? aDia(antes.venceEl) : null, avisadaEl: null } });
        }
      }
      await tx.pagoPlan.delete({ where: { id } });
    });
  },

  /** Regalar días o corregir la fecha a mano. A una tienda sin activar le da días de prueba. */
  async fijarVencimiento(empresaId: string, venceEl: string) {
    await prisma.$transaction(async (tx) => {
      const { cobro } = await apartar(tx, empresaId);
      if (cobro === 'CORTESIA') throw new ApiError(409, 'Esta tienda está de cortesía: no vence. Quítale la cortesía para ponerle una fecha.');
      await tx.empresa.update({ where: { id: empresaId }, data: { cobro: cobro === 'PAGADO' ? 'PAGADO' : 'PRUEBA', venceEl: aDia(venceEl), avisadaEl: null } });
    });
  },

  /** Gratis y sin vencimiento. Al quitarla vence hoy, y le quedan los días de gracia para pagar. */
  async cortesia(empresaId: string, activar: boolean) {
    await prisma.$transaction(async (tx) => {
      const { cobro } = await apartar(tx, empresaId);
      if ((cobro === 'CORTESIA') === activar) return;
      await tx.empresa.update({ where: { id: empresaId }, data: activar ? { cobro: 'CORTESIA', venceEl: null, avisadaEl: null } : { cobro: 'PAGADO', venceEl: hoyReloj(), avisadaEl: null } });
    });
  },
};
