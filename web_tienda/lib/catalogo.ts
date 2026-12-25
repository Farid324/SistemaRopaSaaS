// Filtros del catálogo público. Viven en la dirección: se pueden compartir y el botón Atrás los recuerda.

export const SIN_FILTROS = { buscar: "", tipo: "", estado: "", tienda: "", rebajadas: "", hasta: "", orden: "recientes", pagina: "1" };
export type FiltrosCatalogo = typeof SIN_FILTROS;

/** Clave de sessionStorage con la última lista que se miró: la ficha de una prenda vuelve a ella. */
export const ULTIMO_CATALOGO = "catalogo";

const VALIDOS: Record<keyof FiltrosCatalogo, RegExp> = {
  buscar: /^.{1,80}$/, tipo: /^.{1,40}$/, estado: /^(NUEVO|SEMI_NUEVO|USADO)$/, tienda: /^[\w-]{1,60}$/, rebajadas: /^si$/,
  hasta: /^[1-9]\d{0,5}$/, orden: /^(recientes|precioMenor|precioMayor)$/, pagina: /^[1-9]\d{0,3}$/,
};

/** Toma de la dirección solo lo que se entiende; lo demás queda como si no estuviera. */
export function filtrosDe(q: Record<string, string | string[] | undefined>): FiltrosCatalogo {
  const f = { ...SIN_FILTROS };
  for (const k of Object.keys(f) as (keyof FiltrosCatalogo)[]) {
    const v = q[k];
    if (typeof v === "string" && VALIDOS[k].test(v.trim())) f[k] = v.trim();
  }
  return f;
}

/** "?tipo=Blusa&hasta=200", sin lo que está como siempre. */
export function enDireccion(f: Partial<FiltrosCatalogo>): string {
  const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && v !== SIN_FILTROS[k as keyof FiltrosCatalogo]));
  return q.size ? `?${q}` : "";
}
