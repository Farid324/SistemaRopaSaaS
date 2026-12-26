import type { Viewport } from "next";

// Barra del navegador en el celular: lleva el color de lo que la página tenga arriba del todo, en cada tema.
const barra = (claro: string, oscuro: string): Viewport => ({
  themeColor: [{ media: "(prefers-color-scheme: light)", color: claro }, { media: "(prefers-color-scheme: dark)", color: oscuro }],
});
export const BARRA_FONDO = barra("#faf3e3", "#0b0b0b"); // --fondo
export const BARRA_NEGRA = barra("#0b0b0b", "#141210"); // --barra: el panel
export const BARRA_ACCESO = barra("#0b0b0b", "#0b0b0b");

// Colores de tela: cada tipo de prenda tiene siempre el mismo, para reconocerla de un vistazo.

export interface Tono { fondo: string; figura: string }

const TELAS = {
  mezclilla: { fondo: "#31507a", figura: "#cfe0f5" },
  cielo: { fondo: "#c3dff2", figura: "#1d4a68" },
  vino: { fondo: "#7f1a42", figura: "#ffdccb" },
  salvia: { fondo: "#c7dfc8", figura: "#2a5538" },
  durazno: { fondo: "#ffc4a6", figura: "#84330f" },
  lila: { fondo: "#dccff6", figura: "#4c3589" },
  noche: { fondo: "#2b2724", figura: "#e6ddff" },
  mantequilla: { fondo: "#ffe694", figura: "#674600" },
} satisfies Record<string, Tono>;

const POR_TIPO: Record<string, keyof typeof TELAS> = {
  blusa: "lila", pantalón: "mezclilla", vestido: "vino", falda: "mantequilla", short: "durazno",
  camisa: "cielo", chaqueta: "noche", sudadera: "salvia", polera: "durazno",
};

const LISTA = Object.values(TELAS);

/** Un número que sale siempre igual del mismo texto. */
export function numeroDe(texto: string) {
  let n = 0;
  for (const letra of texto) n = (n * 31 + letra.charCodeAt(0)) >>> 0;
  return n;
}

/** Color fijo para un texto cualquiera (el tipo de una prenda, el nombre de una persona). */
export function tonoDe(texto: string): Tono {
  const clave = texto.trim().toLowerCase();
  return POR_TIPO[clave] ? TELAS[POR_TIPO[clave]] : LISTA[numeroDe(clave) % LISTA.length];
}
