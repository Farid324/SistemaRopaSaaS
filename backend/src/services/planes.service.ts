// backend/src/services/planes.service.ts

import { PlanSuscripcion } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { hoyReloj } from '../shared/fechas';
import { textoDia } from '../shared/suscripcion';

export type Recurso = 'sucursales' | 'empleados' | 'prendas';
type Uso = Record<Recurso, number>;

/** En la base, 999 significa "sin límite" (así viene del plan Corporativo). */
const SIN_LIMITE = 999;

const contar: Record<Recurso, (empresaId: string) => Promise<number>> = {
  sucursales: (empresaId) => prisma.sucursal.count({ where: { empresaId } }),
  // El dueño principal no ocupa cupo, y tampoco quien ya fue dado de baja.
  empleados: (empresaId) =>
    prisma.usuario.count({ where: { empresaId, estado: { not: 'CERRADO' }, rol: { not: 'OWNER_PRINCIPAL' } } }),
  // Lo vendido no ocupa lugar: si no, una tienda que vende bien se quedaría sin cupo por vender.
  prendas: (empresaId) => prisma.prenda.count({ where: { empresaId, estadoVenta: { not: 'VENDIDO' } } }),
};

const NOMBRE: Record<Recurso, string> = { sucursales: 'sucursales', empleados: 'personas en tu equipo', prendas: 'prendas sin vender' };

async function planDe(empresaId: string) {
  const empresa = await prisma.empresa.findUnique({ where: { id: empresaId }, include: { plan: true } });
  if (!empresa) throw new ApiError(404, 'No encontramos tu empresa');
  return empresa.plan;
}

/** Hasta dónde llega un plan (null = sin límite). */
const limitesDe = (plan: PlanSuscripcion): Record<Recurso, number | null> => ({
  sucursales: plan.limiteSucursal >= SIN_LIMITE ? null : plan.limiteSucursal,
  empleados: plan.limiteEmpleados >= SIN_LIMITE ? null : plan.limiteEmpleados,
  prendas: plan.limitePrendas,
});

/** El plan como lo ve la gente. El precio con rebaja se calcula solo aquí: la web lo muestra, no lo inventa. */
export function planPublico(plan: PlanSuscripcion, hoy = hoyReloj()) {
  const conRebaja = plan.rebajaPct > 0 && (!plan.rebajaHasta || plan.rebajaHasta >= hoy);
  const precios = ([[1, plan.precioBsMensual], [3, plan.precioBsTrimestral], [12, plan.precioBsAnual]] as const)
    .flatMap(([meses, lista]) => (lista ? [{ meses, lista, final: conRebaja ? Math.max(1, Math.round((lista * (100 - plan.rebajaPct)) / 100)) : lista }] : []));
  return {
    id: plan.id, nombre: plan.nombre, visible: plan.visible, novedad: plan.novedad,
    limitePrendas: plan.limitePrendas, limiteSucursal: plan.limiteSucursal, limiteEmpleados: plan.limiteEmpleados, accesoWeb: plan.accesoWeb,
    precios,
    rebaja: conRebaja ? { pct: plan.rebajaPct, hasta: plan.rebajaHasta && textoDia(plan.rebajaHasta) } : null,
  };
}

export const planesService = {
  /** Los que se ofrecen en la portada y en Suscripción, del más barato al más caro. */
  async listar() {
    return (await prisma.planSuscripcion.findMany({ where: { visible: true }, orderBy: { precioBsMensual: 'asc' } })).map((p) => planPublico(p));
  },

  planDe,

  async contarUso(empresaId: string): Promise<Uso> {
    const [sucursales, empleados, prendas] = await Promise.all([contar.sucursales(empresaId), contar.empleados(empresaId), contar.prendas(empresaId)]);
    return { sucursales, empleados, prendas };
  },

  /** Plan vigente con lo que ya se usó y hasta dónde llega. */
  async uso(empresaId: string) {
    const [plan, uso] = await Promise.all([planDe(empresaId), this.contarUso(empresaId)]);
    return { plan: planPublico(plan), uso, limites: limitesDe(plan) };
  },

  /** Antes de pasarse a un plan más chico, todo lo que ya tiene la tienda debe entrar en él. */
  async exigirQueEntre(empresaId: string, plan: PlanSuscripcion) {
    const [uso, limites] = [await this.contarUso(empresaId), limitesDe(plan)];
    const sobra = (Object.keys(uso) as Recurso[]).filter((r) => limites[r] !== null && uso[r] > limites[r]!);
    if (!sobra.length) return;
    throw new ApiError(409, `${plan.nombre} permite ${sobra.map((r) => `${limites[r]} ${NOMBRE[r]} (tienes ${uso[r]})`).join(' y ')}.`, { codigo: 'NO_ENTRA_EN_EL_PLAN' });
  },

  /** Se llama antes de crear algo. Si el plan no alcanza, explica cuánto queda. */
  async exigirCupo(empresaId: string, recurso: Recurso, cantidad = 1) {
    const plan = await planDe(empresaId);
    const limite = limitesDe(plan)[recurso];
    if (limite === null) return;

    const actual = await contar[recurso](empresaId);
    if (actual + cantidad <= limite) return;

    const libres = Math.max(0, limite - actual);
    throw new ApiError(
      403,
      cantidad > 1
        ? `Quieres agregar ${cantidad} y en tu ${plan.nombre} solo queda lugar para ${libres} ${NOMBRE[recurso]}.`
        : `Tu ${plan.nombre} permite ${limite} ${NOMBRE[recurso]} y ya llegaste a ese número.`,
      { codigo: 'LIMITE_PLAN', recurso, actual, limite, plan: plan.nombre },
    );
  },

  async exigirAccesoWeb(empresaId: string) {
    const plan = await planDe(empresaId);
    if (!plan.accesoWeb) {
      throw new ApiError(403, `Tu ${plan.nombre} no incluye publicar prendas en la web.`, { codigo: 'PLAN_SIN_WEB' });
    }
  },
};
