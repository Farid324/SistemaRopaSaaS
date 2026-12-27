// Textos, números y fechas como se escriben en Bolivia.

import type { Condicion, EstadoVenta, Metodo, ParaQuien, Rol, Venta } from "./tipos";

const ZONA = "America/La_Paz"; // fija: servidor y navegador deben escribir lo mismo
const enteros = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 });
const centavos = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const numero = (n: number) => enteros.format(n);

/** "Bs 1.250" o "Bs 79,90": los centavos solo aparecen si existen. */
export const bs = (n: number) => `Bs\u00a0${Number.isInteger(Math.round(n * 100) / 100) ? enteros.format(n) : centavos.format(n)}`;

/** Entiende "120", "120,50", "1.250" y "1,250.50". Devuelve NaN si no es un número. */
export function aNumero(texto: string): number {
  let t = texto.replace(/[^\d.,-]/g, "");
  if (!t) return NaN;
  const coma = t.lastIndexOf(",");
  const punto = t.lastIndexOf(".");
  if (coma > punto) t = t.replace(/\./g, "").replace(",", ".");
  else if (punto > -1 && coma > -1) t = t.replace(/,/g, "");
  else if (punto > -1 && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); // "1.250" son mil doscientos cincuenta
  return Number(t);
}

/** Cómo se escribe un número dentro de un campo de texto. */
export const paraCampo = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

const f = (opciones: Intl.DateTimeFormatOptions) => {
  const formato = new Intl.DateTimeFormat("es-BO", { timeZone: ZONA, ...opciones });
  return (fecha: string | Date) => formato.format(new Date(fecha));
};
export const fechaCorta = f({ day: "numeric", month: "short", year: "numeric" });
export const fechaLarga = f({ weekday: "long", day: "numeric", month: "long" });
export const fechaCompleta = f({ day: "numeric", month: "long", year: "numeric" });
export const diaMes = f({ day: "numeric", month: "short" });
/** "viernes 25" */
export const diaSemana = f({ weekday: "long", day: "numeric" });
/** "25 de diciembre" */
export const diaYMes = f({ day: "numeric", month: "long" });
/** "diciembre de 2026" */
export const mesDelAnio = f({ month: "long", year: "numeric" });
export const nombreMes = f({ month: "long" });
export const hora = f({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const fechaHora = (fecha: string | Date) => `${fechaCorta(fecha)}, ${hora(fecha)}`;

const enCifras = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA });
/** Día en Bolivia, "AAAA-MM-DD". */
export const diaDe = (fecha: string | Date) => enCifras.format(new Date(fecha));
export const hoy = () => diaDe(new Date());
/** "Hoy", "Ayer" o la fecha. */
export const queDia = (fecha: string) => ({ [hoy()]: "Hoy", [sumarDias(hoy(), -1)]: "Ayer" })[diaDe(fecha)] ?? fechaCorta(fecha);

/** Para lo que está por pasar: "hoy", "mañana", "en 3 días". */
export const enCuanto = (dias: number) => (dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`);

const conAnio = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** "jueves, 25 de diciembre". Dice el año solo si no es el actual. */
export const fechaDia = (fecha: string | Date) => (diaDe(fecha).slice(0, 4) === hoy().slice(0, 4) ? fechaLarga(fecha) : conAnio(fecha));

/** El mediodía de una fecha "AAAA-MM-DD", para escribirla con cualquier formato sin que la zona horaria la mueva. */
export const mediodia = (dia: string) => `${dia}T12:00:00-04:00`;

/** Suma días a una fecha "AAAA-MM-DD" sin que la zona horaria la mueva. */
export function sumarDias(dia: string, dias: number): string {
  const d = new Date(mediodia(dia));
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Meses de calendario, igual que los cuenta el backend: del 31 de enero al 28 de febrero. */
export function sumarMeses(dia: string, meses: number): string {
  const [anio, mes, d] = dia.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, mes + meses, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

/** Hora del día en Bolivia, con decimales: 14.5 son las 14:30. */
export function horaDecimal(fecha: string | Date): number {
  const [h, m] = hora(fecha).split(":").map(Number);
  return h + m / 60;
}

export function saludo(): string {
  const h = horaDecimal(new Date());
  return h >= 5 && h < 12 ? "Buenos días" : h >= 12 && h < 19 ? "Buenas tardes" : "Buenas noches";
}

export const NOMBRE_ROL: Record<Rol, string> = {
  SUPER_ADMIN: "Super administrador", OWNER_PRINCIPAL: "Dueña/o principal", CO_OWNER: "Co-dueña/o",
  ADMINISTRADOR: "Administrador/a", EMPLEADO: "Empleada/o", CLIENTE: "Cliente",
};
export const NOMBRE_CONDICION: Record<Condicion, string> = { NUEVO: "Nueva", SEMI_NUEVO: "Seminueva", USADO: "Usada" };
export const NOMBRE_PARA: Record<ParaQuien, string> = { MUJER: "Mujer", HOMBRE: "Hombre", UNISEX: "Unisex", NINA: "Niña", NINO: "Niño", BEBE: "Bebé" };
export const NOMBRE_ESTADO: Record<EstadoVenta, string> = { DISPONIBLE: "Disponible", RESERVADO: "Reservada", VENDIDO: "Vendida" };
export const NOMBRE_METODO: Record<Metodo, string> = { EFECTIVO: "Efectivo", QR: "QR", TARJETA: "Tarjeta" };

/** "Blusa Alba", o solo "Blusa" si no tiene marca. */
export const nombrePrenda = (p: { tipo: string; marca?: string | null }) => [p.tipo, p.marca].filter(Boolean).join(" ");

/** Lo que de verdad se cobra por una prenda. */
export const precioFinal = (p: { precio: number; rebaja: number | null }) => p.rebaja || p.precio;
export const descuento = (p: { precio: number; rebaja: number | null }) => (p.rebaja ? Math.round((1 - p.rebaja / p.precio) * 100) : 0);

const redondo = (n: number) => Math.round(n * 100) / 100;
/** Lo que se cobra por una prenda en el mostrador, con lo que se le baja ahí mismo. */
export const aCobrar = (p: { precio: number; rebaja: number | null; menos?: number }) => redondo(precioFinal(p) - (p.menos ?? 0));
export const sumaDe = (montos: number[]) => redondo(montos.reduce((s, n) => s + n, 0));

/** Lo que se bajó en el mostrador en una venta, entre todas sus prendas. */
export const rebajadoEn = (v: Pick<Venta, "detallesPrendas">) => sumaDe(v.detallesPrendas.map((d) => d.rebaja));

/** Número corto con el que se busca una venta. */
export const numeroVenta = (id: string) => id.slice(0, 8).toUpperCase();

/** Para seguir una frase con algo que alguien escribió: "Mancha" → "mancha". */
export const enMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

export const iniciales = (nombre: string) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

/** Cuánto ocupa un texto, en letras comunes: una mayúscula es más ancha y una "i", mucho menos. */
export const anchoDe = (texto: string) => [...texto].reduce((s, l) => s + (/[MWmw&]/.test(l) ? 1.45 : /[A-ZÁÉÍÓÚÑ0-9]/.test(l) ? 1.2 : /[fijlrtí\s.,'’-]/.test(l) ? 0.7 : 1), 0);

/** Un nombre en dos renglones, lo más parejos que se pueda. Si es una sola palabra, en uno. */
export function enRenglones(nombre: string) {
  const palabras = nombre.trim().split(/\s+/);
  const ancho = (r: string[]) => Math.max(...r.map(anchoDe));
  return palabras.map((_, i) => [palabras.slice(0, i + 1).join(" "), palabras.slice(i + 1).join(" ")]).reduce((mejor, r) => (ancho(r) < ancho(mejor) ? r : mejor)).filter(Boolean);
}

/** "Cochabamba, La Paz y Santa Cruz" */
export const enLista = (cosas: string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(cosas);

/** "1 prenda", "3 prendas" */
export const cuantas = (n: number, singular: string, plural = `${singular}s`) => `${numero(n)} ${n === 1 ? singular : plural}`;

export const unir = (...clases: (string | false | null | undefined)[]) => clases.filter(Boolean).join(" ");
