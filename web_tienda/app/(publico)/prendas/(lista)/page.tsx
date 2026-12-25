import type { Metadata } from "next";
import { Catalogo, type Opciones } from "@/components/publico/catalogo";
import { enDireccion, filtrosDe } from "@/lib/catalogo";
import { buscar } from "@/lib/servidor";
import type { CatalogoPublico } from "@/lib/tipos";

export const metadata: Metadata = { title: "Prendas publicadas", description: "Ropa de tiendas que usan ClickModa: busca por tipo, talla, precio o tienda y escríbeles por WhatsApp." };

export default async function PaginaPrendas({ searchParams }: PageProps<"/prendas">) {
  const filtros = filtrosDe(await searchParams);
  const [datos, opciones] = await Promise.all([buscar<CatalogoPublico>(`/tienda/prendas${enDireccion(filtros)}`), buscar<Opciones>("/tienda/filtros")]);
  return <Catalogo valores={filtros} datos={datos!} opciones={opciones!} />;
}
