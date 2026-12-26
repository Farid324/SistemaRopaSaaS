// backend/src/shared/suscripcion.ts
//
// En qué situación está una tienda con su plan. Se calcula con la fecha de hoy cada vez
// que se pregunta: no depende de un proceso nocturno que algún día puede fallar.
// Los días son medianoches UTC del calendario de Bolivia, igual que las columnas @db.Date.

import { Cobro, EstadoGeneral, Prisma } from '@prisma/client';
import { hoyReloj } from './fechas';

const DIA = 86400000;

export type Situacion = 'CORTESIA' | 'PRUEBA' | 'ACTIVA' | 'GRACIA' | 'PAUSA' | 'SIN_ACTIVAR';

export interface Suscripcion {
  situacion: Situacion;
  /** Puede vender, agregar y publicar. Si no, solo mirar, exportar, dar de baja y pagar. */
  alDia: boolean;
  /** Último día gratis o pagado, incluido (AAAA-MM-DD). */
  venceEl: string | null;
  /** Último día en que la tienda funciona: el mismo, más los días de gracia si ya pagó. */
  cortaEl: string | null;
  /** Días hasta venceEl, o hasta cortaEl si ya está en gracia. 0 = hoy es el último; negativo = ya pasó. */
  quedan: number | null;
}

export const textoDia = (d: Date) => d.toISOString().slice(0, 10);
export const aDia = (texto: string) => new Date(`${texto}T00:00:00Z`);
export const sumarDias = (d: Date, dias: number) => new Date(d.getTime() + dias * DIA);

/** Un mes de calendario: del 25 de enero al 25 de febrero, y del 31 de enero al 28. */
export function sumarMeses(d: Date, meses: number): Date {
  const [anio, mes, dia] = [d.getUTCFullYear(), d.getUTCMonth() + meses, d.getUTCDate()];
  return new Date(Date.UTC(anio, mes, Math.min(dia, new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate())));
}

export function suscripcionDe(empresa: { cobro: Cobro | null; venceEl: Date | null }, diasGracia: number, hoy = hoyReloj()): Suscripcion {
  if (empresa.cobro === 'CORTESIA') return { situacion: 'CORTESIA', alDia: true, venceEl: null, cortaEl: null, quedan: null };
  if (!empresa.cobro || empresa.cobro === 'SIN_ACTIVAR' || !empresa.venceEl) return { situacion: 'SIN_ACTIVAR', alDia: false, venceEl: null, cortaEl: null, quedan: null };

  // La prueba no tiene gracia: los días de gracia son para quien ya pagó y se atrasó.
  const corta = empresa.cobro === 'PAGADO' ? sumarDias(empresa.venceEl, diasGracia) : empresa.venceEl;
  const faltan = (hasta: Date) => Math.round((hasta.getTime() - hoy.getTime()) / DIA);
  const situacion = hoy > corta ? 'PAUSA' : hoy > empresa.venceEl ? 'GRACIA' : empresa.cobro === 'PRUEBA' ? 'PRUEBA' : 'ACTIVA';
  return {
    situacion, alDia: situacion !== 'PAUSA',
    venceEl: textoDia(empresa.venceEl), cortaEl: textoDia(corta),
    quedan: faltan(situacion === 'PRUEBA' || situacion === 'ACTIVA' ? empresa.venceEl : corta),
  };
}

/** Lo mismo que `alDia`, dicho para una consulta: el catálogo solo muestra tiendas así. */
export const empresaAlDia = (diasGracia: number, hoy = hoyReloj()) => ({
  estado: 'ACTIVO' as EstadoGeneral,
  OR: [
    { cobro: 'CORTESIA' as Cobro },
    { cobro: 'PRUEBA' as Cobro, venceEl: { gte: hoy } },
    { cobro: 'PAGADO' as Cobro, venceEl: { gte: sumarDias(hoy, -diasGracia) } },
  ],
}) satisfies Prisma.EmpresaWhereInput;
