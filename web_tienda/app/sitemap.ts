import type { MetadataRoute } from "next";
import { leer, origen } from "@/lib/servidor";
import type { Pagina, PrendaPublica } from "@/lib/tipos";

const POR_PAGINA = 60;
const PAGINAS = 20; // hasta 1200 prendas, las más nuevas

/** Para que los buscadores encuentren cada prenda publicada. Se actualiza cada hora. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitio = await origen();
  const prendas: PrendaPublica[] = [];
  for (let pagina = 1; pagina <= PAGINAS; pagina++) {
    const r = await leer<Pagina<PrendaPublica>>(`/tienda/prendas?porPagina=${POR_PAGINA}&pagina=${pagina}`, 3600);
    prendas.push(...(r?.items ?? []));
    if (!r || prendas.length >= r.total) break;
  }
  return ["/", "/prendas", "/terminos", ...prendas.map((p) => `/prendas/${p.id}`)].map((ruta) => ({ url: sitio + ruta }));
}
