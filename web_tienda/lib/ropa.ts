// Cómo se describe una prenda. Los nombres de los colores son los mismos que conoce el servidor (backend/src/shared/ropa.ts).

import { type Tono, tonoDe } from "./colores";

/** Cada color con la mesa sobre la que mejor se ve. Con una prenda sin foto, así se dibuja. */
export const COLORES: Record<string, Tono> = {
  Negro: { figura: "#1b1917", fondo: "#d9ccf4" },
  Blanco: { figura: "#ffffff", fondo: "#6b8199" },
  Gris: { figura: "#76726c", fondo: "#efe7d6" },
  Beige: { figura: "#e4cba1", fondo: "#574534" },
  Café: { figura: "#6b4226", fondo: "#f1dcbd" },
  Rojo: { figura: "#c0271d", fondo: "#fbdfcc" },
  Vino: { figura: "#7a1a3f", fondo: "#f1d0c2" },
  Rosado: { figura: "#f0a0bd", fondo: "#5a1c39" },
  Naranja: { figura: "#cf560e", fondo: "#ffeecb" },
  Amarillo: { figura: "#ffd34a", fondo: "#2c3d5e" },
  Verde: { figura: "#2d6843", fondo: "#cfe3ca" },
  Celeste: { figura: "#8fc9ea", fondo: "#1d4460" },
  Azul: { figura: "#264a85", fondo: "#cbdef2" },
  Lila: { figura: "#bda6f2", fondo: "#392a66" },
  Morado: { figura: "#6739a3", fondo: "#e3d6f8" },
  Dorado: { figura: "#cd9f35", fondo: "#2b2622" },
  Plateado: { figura: "#c8ccd2", fondo: "#3d424b" },
  "Varios colores": { figura: "#fff8e8", fondo: "#2c3d5e" },
};

/** Lo que se ve al elegir un color: un redondel de esa tela. */
export const muestraDe = (color: string) =>
  color === "Varios colores" ? "conic-gradient(#c0271d 0 20%, #ffd34a 0 40%, #2d6843 0 60%, #264a85 0 80%, #bda6f2 0)" : (COLORES[color]?.figura ?? "var(--control)");

/** Con qué tela se dibuja una prenda sin foto: la de su color y, si no lo tiene anotado, siempre la misma para el mismo texto. */
export const telaDe = (color: string | null | undefined, texto: string): Tono => (color && COLORES[color]) || tonoDe(texto);

/** Las que se eligen de la lista: si una tienda está en otra, la escribe. */
export const CIUDADES = ["Cochabamba", "Santa Cruz", "La Paz", "El Alto", "Oruro", "Potosí", "Sucre", "Tarija", "Trinidad", "Cobija", "Montero", "Quillacollo", "Sacaba", "Warnes", "Yacuiba", "Riberalta"];
