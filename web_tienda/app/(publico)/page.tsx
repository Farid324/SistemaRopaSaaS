import { Portada } from "@/components/publico/portada";
import { leer } from "@/lib/servidor";
import type { Ajustes, Pagina, Plan, PrendaPublica } from "@/lib/tipos";

/** De las más nuevas, cuatro de tipos distintos. Si no alcanzan, se completa con las que siguen. */
function variadas(prendas: PrendaPublica[]) {
  const unaPorTipo = prendas.filter((p, i) => prendas.findIndex((otra) => otra.tipo === p.tipo) === i);
  return [...new Set([...unaPorTipo, ...prendas])].slice(0, 4);
}

export default async function Inicio() {
  const [planes, ajustes, prendas] = await Promise.all([leer<Plan[]>("/tienda/planes"), leer<Ajustes>("/tienda/ajustes"), leer<Pagina<PrendaPublica>>("/tienda/prendas")]);
  return <Portada planes={planes} dias={ajustes?.diasPrueba ?? 0} prendas={variadas(prendas?.items ?? [])} total={prendas?.total ?? 0} />;
}
