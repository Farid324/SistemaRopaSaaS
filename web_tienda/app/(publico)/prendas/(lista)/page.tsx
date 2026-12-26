import type { Metadata } from "next";
import { Catalogo } from "@/components/publico/catalogo";
import { enDireccion, filtrosDe } from "@/lib/catalogo";
import { buscar } from "@/lib/servidor";
import type { CatalogoPublico } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Prendas publicadas", description: "Ropa de tiendas que usan Wearti: busca por tipo, talla, color, marca, precio, ciudad o tienda y escríbeles por WhatsApp.",
  alternates: { canonical: "/prendas" }, // las combinaciones de filtros son la misma página
};

export default async function PaginaPrendas({ searchParams }: PageProps<"/prendas">) {
  const filtros = filtrosDe(await searchParams);
  const datos = await buscar<CatalogoPublico>(`/tienda/prendas${enDireccion(filtros)}`);
  return <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32"><Catalogo valores={filtros} datos={datos!} /></main>;
}
