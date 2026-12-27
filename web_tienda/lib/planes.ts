import { cuantas, hoy, numero, sumarMeses } from "./formato";
import type { EmpresaAdmin, Meses, Plan, Recurso, Situacion, Suscripcion } from "./tipos";

/** Desde aquí el backend trata los límites de sucursales y de empleados como "sin límite". */
export const SIN_LIMITE = 999;
export const limiteDe = (n: number) => (n >= SIN_LIMITE ? null : n);
const hasta = (n: number, uno: string, varios = `${uno}s`) => (n >= SIN_LIMITE ? `${varios} sin límite` : cuantas(n, uno, varios));

/** Lo que trae un plan, en frases cortas. */
export const incluye = (p: Pick<Plan, "limitePrendas" | "limiteSucursal" | "limiteEmpleados" | "accesoWeb">) => [
  `${cuantas(p.limitePrendas, "prenda")} a la venta`,
  hasta(p.limiteSucursal, "sucursal", "sucursales"),
  hasta(p.limiteEmpleados, "empleado"),
  p.accesoWeb ? "con página propia en la web" : "sin página en la web",
];

const NOMBRE: Record<Recurso, [string, string]> = { prendas: ["prenda por vender", "prendas por vender"], sucursales: ["sucursal", "sucursales"], empleados: ["persona en el equipo", "personas en el equipo"] };

/** Por qué un plan no alcanza para lo que la tienda ya tiene. null si todo entra. */
export function noEntra(p: Pick<Plan, "limitePrendas" | "limiteSucursal" | "limiteEmpleados">, uso: Record<Recurso, number>): string | null {
  const limites: Record<Recurso, number | null> = { prendas: p.limitePrendas, sucursales: limiteDe(p.limiteSucursal), empleados: limiteDe(p.limiteEmpleados) };
  const sobra = (Object.keys(limites) as Recurso[]).filter((r) => limites[r] !== null && uso[r] > limites[r]);
  return sobra.length ? sobra.map((r) => `Permite ${cuantas(limites[r]!, ...NOMBRE[r])} y hay ${numero(uso[r])}.`).join(" ") : null;
}

/** "1 mes", "3 meses", "1 año" */
export const tiempo = (meses: number) => (meses % 12 ? cuantas(meses, "mes", "meses") : cuantas(meses / 12, "año"));

/** Hasta qué día queda pagada una tienda si paga hoy esos meses. Mientras funciona se suman a lo que le queda; lo que estuvo en pausa no se cobra. */
export const pagadaHasta = ({ situacion, venceEl }: Suscripcion, meses: number) => sumarMeses(["PRUEBA", "ACTIVA", "GRACIA"].includes(situacion) ? venceEl! : hoy(), meses);

/** Cómo está una tienda para el Super Admin: si la suspendió, eso manda sobre su plan. */
export type EstadoTienda = Situacion | "SUSPENDIDA";
export const estadoTienda = (e: Pick<EmpresaAdmin, "estado" | "suscripcion">): EstadoTienda => (e.estado === "ACTIVO" ? e.suscripcion.situacion : "SUSPENDIDA");
/** Dicho de una y de varias, en el orden en que se muestran. */
export const NOMBRE_ESTADO_TIENDA: Record<EstadoTienda, [string, string]> = {
  ACTIVA: ["Al día", "Al día"], PRUEBA: ["Días gratis", "Días gratis"], GRACIA: ["Vencida", "Vencidas"], PAUSA: ["En pausa", "En pausa"],
  SIN_ACTIVAR: ["Sin activar", "Sin activar"], CORTESIA: ["Gratis siempre", "Gratis siempre"], SUSPENDIDA: ["Suspendida", "Suspendidas"],
};

/** Dijo que pagó y falta activarla. */
export const porActivar = (e: Pick<EmpresaAdmin, "aviso">) => !!e.aviso && !e.aviso.noLlego;

/** Lo que cuesta un plan por ese tiempo. undefined si no se vende así. */
export const precioDe = (p: Plan, meses: Meses) => p.precios.find((x) => x.meses === meses);
