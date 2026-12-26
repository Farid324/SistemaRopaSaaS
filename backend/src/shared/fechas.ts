// backend/src/shared/fechas.ts
//
// La base guarda las fechas en UTC. "Hoy" o "este mes" se calculan con la hora
// de Bolivia, que es UTC-4 todo el año (no cambia de horario).

const DESFASE_MS = 4 * 60 * 60 * 1000;

/** Los campos UTC del resultado son la hora de reloj en Bolivia. */
export const aBolivia = (fecha: Date) => new Date(fecha.getTime() - DESFASE_MS);
export const desdeBolivia = (reloj: Date) => new Date(reloj.getTime() + DESFASE_MS);

/** Medianoche de hoy en Bolivia, como "hora de reloj". */
export function hoyReloj(ahora = new Date()): Date {
  const r = aBolivia(ahora);
  return new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), r.getUTCDate()));
}

/** El primer instante de este mes en Bolivia. */
export function inicioDeMes(ahora = new Date()): Date {
  const hoy = hoyReloj(ahora);
  return desdeBolivia(new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1)));
}

/** Convierte dos días "AAAA-MM-DD" (ambos incluidos) en un filtro para Prisma. */
export function rangoDeDias(desde?: string, hasta?: string): { gte?: Date; lt?: Date } | undefined {
  if (!desde && !hasta) return undefined;
  const rango: { gte?: Date; lt?: Date } = {};
  if (desde) rango.gte = desdeBolivia(new Date(`${desde}T00:00:00Z`));
  if (hasta) rango.lt = desdeBolivia(new Date(new Date(`${hasta}T00:00:00Z`).getTime() + 86400000));
  return rango;
}
