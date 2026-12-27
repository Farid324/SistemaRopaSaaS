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
import { planesService, planPublico } from './planes.service';

type Tx = Prisma.TransactionClient;
type Antes = { planId: string; cobro: Cobro | null; venceEl: string | null };

const PAGO = { id: true, fecha: true, plan: true, meses: true, monto: true, desde: true, hasta: true } satisfies Prisma.PagoPlanSelect;
const conDias = <T extends { desde: Date; hasta: Date }>(p: T) => ({ ...p, desde: textoDia(p.desde), hasta: textoDia(p.hasta) });

const AVISO = { fecha: true, planId: true, plan: { select: { nombre: true } }, meses: true, monto: true, quien: true, noLlego: true } satisfies Prisma.AvisoPagoSelect;
/** Lo que se lee del aviso de una tienda, y cómo se muestra. */
export const avisoDePago = {
  select: AVISO,
  mostrar: (a: Prisma.AvisoPagoGetPayload<{ select: typeof AVISO }> | null) => a && { ...a, plan: a.plan.nombre },
};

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

/** Correos de quienes administran Wearti. */
export const superAdmins = async () =>
  (await prisma.usuario.findMany({ where: { rol: 'SUPER_ADMIN', estado: 'ACTIVO' }, select: { correo: true } })).map((u) => u.correo);

/** Los correos salen aparte: si fallan, lo que se hizo ya está hecho. */
const escribirles = (a: Promise<string[]>, enviar: (correo: string) => Promise<void>) =>
  void a.then((correos) => Promise.all(correos.map(enviar))).catch((e) => console.error('Correo de suscripción:', e));

export const suscripcionesService = {
  /** Lo que ve el dueño: su plan, cuánto usa, hasta cuándo le alcanza y lo que pagó. */
  async deLaTienda(empresaId: string) {
    const [empresa, uso, pagos, { diasGracia }] = await Promise.all([
      prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { cobro: true, venceEl: true, aviso: { select: AVISO } } }),
      planesService.uso(empresaId),
      prisma.pagoPlan.findMany({ where: { empresaId }, select: PAGO, orderBy: { fecha: 'desc' }, take: 60 }),
      ajustesService.leer(),
    ]);
    return { ...uso, suscripcion: suscripcionDe(empresa, diasGracia), aviso: avisoDePago.mostrar(empresa.aviso), pagos: pagos.map(conDias) };
  },

  /** Mientras prueba, el dueño cambia de plan cuando quiere. Después el plan se elige al pagar. */
  async elegirPlan(empresaId: string, planId: string) {
    const plan = await prisma.planSuscripcion.findFirst({ where: { id: planId, visible: true } });
    if (!plan) throw new ApiError(404, 'Ese plan ya no se ofrece');
    await planesService.exigirQueEntre(empresaId, plan);
    const { count } = await prisma.empresa.updateMany({ where: { id: empresaId, cobro: { in: ['PRUEBA', 'SIN_ACTIVAR'] } }, data: { planId } });
    if (!count) throw new ApiError(409, 'Ya tienes un plan pagado. Elige el nuevo cuando hagas tu próximo pago.');
  },

  /**
   * “Ya pagué”: queda anotado para que el Super Admin lo revise. No activa nada por sí solo.
   * El monto se calcula aquí: es lo que cuesta hoy, no lo que diga el navegador.
   */
  async avisarPago(empresaId: string, d: { planId: string; meses: number }, quien: string) {
    const [empresa, plan, autor] = await Promise.all([
      prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { nombre: true, planId: true, cobro: true, aviso: true } }),
      prisma.planSuscripcion.findUnique({ where: { id: d.planId } }),
      prisma.usuario.findUniqueOrThrow({ where: { id: quien }, select: { nombreCompleto: true, telefono: true } }),
    ]);
    if (empresa.cobro === 'CORTESIA') throw new ApiError(409, 'Tu tienda es gratis: no tienes que pagar nada.');
    if (!plan || (!plan.visible && plan.id !== empresa.planId)) throw new ApiError(404, 'Ese plan ya no se ofrece');
    const precio = planPublico(plan).precios.find((p) => p.meses === d.meses);
    if (!precio) throw new ApiError(400, 'Ese plan no se paga por ese tiempo', { campo: 'meses' });
    if (plan.id !== empresa.planId) await planesService.exigirQueEntre(empresaId, plan);

    const datos = { planId: plan.id, meses: d.meses, monto: precio.final, quien: autor.nombreCompleto, noLlego: false };
    const { aviso } = empresa;
    // Enviar otra vez el mismo comprobante no es otro pago
    if (aviso && !aviso.noLlego && aviso.planId === plan.id && aviso.meses === d.meses) return;
    await prisma.avisoPago.upsert({ where: { empresaId }, create: { empresaId, ...datos }, update: { ...datos, fecha: new Date() } });
    escribirles(superAdmins(), (c) => correoService.pagoAvisado(c, { tienda: empresa.nombre, plan: plan.nombre, meses: d.meses, monto: datos.monto, quien: datos.quien, telefono: autor.telefono }));
  },

  /** El dueño se equivocó de plan o al final no pagó. */
  async retirarAviso(empresaId: string) {
    await prisma.avisoPago.deleteMany({ where: { empresaId } });
  },

  // ═══════════════════ Super administrador ═══════════════════

  async pagosDe(empresaId: string) {
    const pagos = await prisma.pagoPlan.findMany({ where: { empresaId }, select: { ...PAGO, nota: true, registradoPor: true }, orderBy: { fecha: 'desc' }, take: 60 });
    return pagos.map(conDias);
  },

  /** Activa la tienda con lo que pagó: queda con ese plan, al día y con acceso. */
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
      await tx.empresa.update({ where: { id: empresaId }, data: { planId: plan.id, cobro: 'PAGADO', venceEl: hasta, avisadaEl: null, estado: 'ACTIVO' } });
      await tx.avisoPago.deleteMany({ where: { empresaId } });
      return tx.pagoPlan.create({
        data: {
          empresaId, tienda: empresa.nombre, plan: plan.nombre, meses: d.meses, monto: d.monto, nota: d.nota,
          desde: sigue ? sumarDias(empresa.venceEl!, 1) : hoy, hasta, registradoPor: admin.nombreCompleto, antes,
        },
      });
    });
    const resumen = conDias(pago);
    escribirles(duenosDe(empresaId), (c) => correoService.reciboPago(c, resumen));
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
        // Si después del pago la dejaste gratis para siempre, eso no se toca.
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
      if (cobro === 'CORTESIA') throw new ApiError(409, 'Esta tienda es gratis para siempre: no vence. Quítale lo gratis para ponerle una fecha.');
      await tx.empresa.update({ where: { id: empresaId }, data: { cobro: cobro === 'PAGADO' ? 'PAGADO' : 'PRUEBA', venceEl: aDia(venceEl), avisadaEl: null } });
    });
  },

  /** Buscó el dinero y no estaba: el dueño lo ve y puede volver a enviar su comprobante. */
  async noLlego(empresaId: string) {
    const { count } = await prisma.avisoPago.updateMany({ where: { empresaId, noLlego: false }, data: { noLlego: true } });
    if (!count) throw new ApiError(409, 'Esa tienda ya no tiene un pago por revisar');
    const { monto, empresa } = await prisma.avisoPago.findUniqueOrThrow({ where: { empresaId }, select: { monto: true, empresa: { select: { nombre: true } } } });
    escribirles(duenosDe(empresaId), (c) => correoService.pagoNoLlego(c, { tienda: empresa.nombre, monto }));
  },

  /** Gratis hasta un día o para siempre (hasta = null), con el plan que se elija. */
  async darGratis(empresaId: string, d: { planId: string; hasta: string | null }) {
    const { diasGracia } = await ajustesService.leer();
    const { nombre, plan } = await prisma.$transaction(async (tx) => {
      const empresa = await apartar(tx, empresaId);
      const plan = await tx.planSuscripcion.findUnique({ where: { id: d.planId } });
      if (!plan) throw new ApiError(404, 'No encontramos ese plan', { campo: 'planId' });

      const { situacion, venceEl } = suscripcionDe(empresa, diasGracia);
      if (d.hasta && ['PRUEBA', 'ACTIVA'].includes(situacion) && d.hasta <= venceEl!) {
        throw new ApiError(409, 'Esa tienda ya tiene hasta ese día o más. Elige una fecha posterior.', { campo: 'hasta' });
      }
      await tx.empresa.update({
        where: { id: empresaId },
        data: {
          planId: plan.id, estado: 'ACTIVO', avisadaEl: null,
          // Quien pagó y sigue al día no vuelve a estar “de prueba”: solo le dura más
          ...(d.hasta ? { cobro: situacion === 'ACTIVA' ? 'PAGADO' : 'PRUEBA', venceEl: aDia(d.hasta) } : { cobro: 'CORTESIA', venceEl: null }),
        },
      });
      await tx.avisoPago.deleteMany({ where: { empresaId } });
      return { nombre: empresa.nombre, plan: plan.nombre };
    });
    escribirles(duenosDe(empresaId), (c) => correoService.gratis(c, { tienda: nombre, plan, hasta: d.hasta }));
  },

  /** Deja de ser gratis para siempre: vence hoy, y le quedan los días de gracia para pagar. */
  async quitarGratis(empresaId: string) {
    await prisma.empresa.updateMany({ where: { id: empresaId, cobro: 'CORTESIA' }, data: { cobro: 'PAGADO', venceEl: hoyReloj(), avisadaEl: null } });
  },
};
