// Filtros del catálogo público. Viven en la dirección: se pueden compartir y el botón Atrás los recuerda.

import { bs, NOMBRE_CONDICION, NOMBRE_PARA } from "./formato";
import type { Condicion, FiltroLista, OpcionFiltro, ParaQuien } from "./tipos";

const LISTAS = ["para", "tipo", "talla", "color", "marca", "estado", "ciudad", "tienda"] as const satisfies readonly FiltroLista[];
const SUELTOS = { buscar: "", rebajadas: "", desde: "", hasta: "", orden: "recientes", pagina: "1" };

export type FiltrosCatalogo = Record<FiltroLista, string[]> & typeof SUELTOS;
export const SIN_FILTROS: FiltrosCatalogo = { ...SUELTOS, para: [], tipo: [], talla: [], color: [], marca: [], estado: [], ciudad: [], tienda: [] };

/** Clave de sessionStorage con la última lista que se miró: la ficha de una prenda vuelve a ella. */
export const ULTIMO_CATALOGO = "catalogo";

const VALIDOS: Record<keyof FiltrosCatalogo, RegExp> = {
  buscar: /^.{1,80}$/, rebajadas: /^si$/, desde: /^[1-9]\d{0,5}$/, hasta: /^[1-9]\d{0,5}$/, orden: /^(recientes|precioMenor|precioMayor)$/, pagina: /^[1-9]\d{0,3}$/,
  para: /^(MUJER|HOMBRE|UNISEX|NINA|NINO|BEBE)$/, estado: /^(NUEVO|SEMI_NUEVO|USADO)$/, tipo: /^.{1,40}$/, talla: /^.{1,20}$/, color: /^.{1,20}$/, marca: /^.{1,40}$/, ciudad: /^.{1,40}$/, tienda: /^[a-z0-9-]{1,60}$/,
};

/** Toma de la dirección solo lo que se entiende; lo demás queda como si no estuviera. */
export function filtrosDe(q: Record<string, string | string[] | undefined>): FiltrosCatalogo {
  const de = (k: keyof FiltrosCatalogo) => [q[k] ?? []].flat().map((v) => v.trim()).filter((v) => VALIDOS[k].test(v));
  const f = { ...SIN_FILTROS };
  for (const k of LISTAS) f[k] = [...new Set(de(k))].slice(0, 20);
  for (const k of Object.keys(SUELTOS) as (keyof typeof SUELTOS)[]) f[k] = de(k)[0] ?? SUELTOS[k];
  return f;
}

/** "?tipo=Blusa&tipo=Falda&hasta=200", sin lo que está como siempre. */
export function enDireccion(f: Partial<FiltrosCatalogo>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (Array.isArray(v)) v.forEach((uno) => q.append(k, uno));
    else if (v && v !== SUELTOS[k as keyof typeof SUELTOS]) q.set(k, v);
  }
  return q.size ? `?${q}` : "";
}

/** Cómo se lee una opción. */
export const nombreOpcion = (k: FiltroLista, o: Pick<OpcionFiltro, "valor" | "nombre">) =>
  o.nombre ?? (k === "para" ? NOMBRE_PARA[o.valor as ParaQuien] : k === "estado" ? NOMBRE_CONDICION[o.valor as Condicion] : o.valor);

export function textoPrecio(desde: number | null, hasta: number | null) {
  if (desde && hasta) return `${bs(desde)} a ${bs(hasta)}`;
  return desde ? `Desde ${bs(desde)}` : hasta ? `Hasta ${bs(hasta)}` : "Cualquiera";
}

/** Lo que está puesto, una cosa por vez y con lo que cambia al quitarla. */
export function puestos(f: FiltrosCatalogo, opciones: Record<FiltroLista, OpcionFiltro[]>, menos: FiltroLista[] = []) {
  const lista: { clave: string; texto: string; sin: Partial<FiltrosCatalogo> }[] = LISTAS.filter((k) => !menos.includes(k)).flatMap((k) =>
    f[k].map((valor) => ({
      clave: `${k}-${valor}`, sin: { [k]: f[k].filter((v) => v !== valor) },
      texto: `${k === "talla" ? "Talla " : ""}${nombreOpcion(k, opciones[k].find((o) => o.valor === valor) ?? { valor })}`,
    })));
  if (f.desde || f.hasta) lista.push({ clave: "precio", texto: textoPrecio(Number(f.desde) || null, Number(f.hasta) || null), sin: { desde: "", hasta: "" } });
  if (f.rebajadas) lista.push({ clave: "rebajadas", texto: "Con rebaja", sin: { rebajadas: "" } });
  return lista;
}
