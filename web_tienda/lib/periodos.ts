// Periodos con los que se filtran las ventas y los reportes. Las semanas empiezan en lunes.

import { hoy, sumarDias } from "./formato";

export const PERIODOS = [
  { valor: "hoy", texto: "Hoy", frase: "hoy" },
  { valor: "semana", texto: "Semana", frase: "esta semana" },
  { valor: "mes", texto: "Mes", frase: "este mes" },
  { valor: "anio", texto: "Año", frase: "este año" },
  { valor: "todo", texto: "Todo", frase: "en todo el historial" },
] as const;
export type Periodo = (typeof PERIODOS)[number]["valor"];

export function rangoDe(periodo: Periodo): { desde?: string; hasta?: string } {
  const h = hoy();
  if (periodo === "todo") return {};
  const desde = {
    hoy: h,
    semana: sumarDias(h, -((new Date(`${h}T12:00:00Z`).getUTCDay() + 6) % 7)),
    mes: `${h.slice(0, 7)}-01`,
    anio: `${h.slice(0, 4)}-01-01`,
  }[periodo];
  return { desde, hasta: h };
}
