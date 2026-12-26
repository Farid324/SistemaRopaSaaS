import type { MetadataRoute } from "next";
import { leer, origen } from "@/lib/servidor";
import type { Pagina, PrendaPublica, TiendaResumen } from "@/lib/tipos";

const PAGINAS = 20; // de a 60: hasta 1200 prendas, las más nuevas

async function todas<T>(ruta: string): Promise<T[]> {
  const lista: T[] = [];
  for (let pagina = 1; pagina <= PAGINAS; pagina++) {
    const r = await leer<Pagina<T>>(`${ruta}?porPagina=60&pagina=${pagina}`, 3600);
    lista.push(...(r?.items ?? []));
    if (!r || lista.length >= r.total) break;
  }
  return lista;
}

/** Para que los buscadores encuentren cada tienda y cada prenda publicada. Se actualiza cada hora. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [sitio, tiendas, prendas] = await Promise.all([origen(), todas<TiendaResumen>("/tienda/tiendas"), todas<PrendaPublica>("/tienda/prendas")]);
  return ["/", "/prendas", "/tiendas", "/terminos", ...tiendas.map((t) => `/tiendas/${t.enlace}`), ...prendas.map((p) => `/prendas/${p.id}`)].map((ruta) => ({ url: sitio + ruta }));
}
