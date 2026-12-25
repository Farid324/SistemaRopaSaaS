import type { Viewport } from "next";

// Barra del navegador en el celular: lleva el color de lo que la página tenga arriba del todo, en cada tema.
const barra = (claro: string, oscuro: string): Viewport => ({
  themeColor: [{ media: "(prefers-color-scheme: light)", color: claro }, { media: "(prefers-color-scheme: dark)", color: oscuro }],
});
export const BARRA_FONDO = barra("#faf6ea", "#000000"); // --fondo
export const BARRA_NEGRA = barra("#000000", "#0e0d0b"); // --barra: el panel
export const BARRA_ACCESO = barra("#000000", "#000000");

// Colores de tela: cada tipo de prenda tiene siempre el mismo, para reconocerla de un vistazo.

export interface Tono { fondo: string; figura: string }

const TELAS = {
  mezclilla: { fondo: "#2f4b6e", figura: "#c9dcf2" },
  cielo: { fondo: "#bfddee", figura: "#1d4b66" },
  arena: { fondo: "#e9ddbf", figura: "#6a5320" },
  salvia: { fondo: "#c4dcc4", figura: "#2c5637" },
  coral: { fondo: "#ffb9a3", figura: "#7c2a14" },
  lila: { fondo: "#d8cdf2", figura: "#4b3786" },
  grafito: { fondo: "#403d37", figura: "#e4decf" },
  limon: { fondo: "#f4e58a", figura: "#5c4d00" },
} satisfies Record<string, Tono>;

const POR_TIPO: Record<string, keyof typeof TELAS> = {
  blusa: "lila", pantalón: "mezclilla", vestido: "coral", falda: "limon", short: "arena",
  camisa: "cielo", chaqueta: "grafito", sudadera: "salvia", polera: "arena",
};

const LISTA = Object.values(TELAS);

/** Color fijo para un texto cualquiera (el tipo de una prenda, el nombre de una persona). */
export function tonoDe(texto: string): Tono {
  const clave = texto.trim().toLowerCase();
  if (POR_TIPO[clave]) return TELAS[POR_TIPO[clave]];
  let n = 0;
  for (const letra of clave) n = (n * 31 + letra.charCodeAt(0)) >>> 0;
  return LISTA[n % LISTA.length];
}
