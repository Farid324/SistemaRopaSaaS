import type { Metadata } from "next";
import { Tiendas } from "@/components/publico/tiendas";
import { enDireccion, filtrosDe } from "@/lib/catalogo";
import { buscar, obtenerSesion } from "@/lib/servidor";
import type { ListaTiendas } from "@/lib/tipos";

export const metadata: Metadata = { title: "Tiendas de ropa", description: "Tiendas de ropa que publican sus prendas en Wearti: búscalas por nombre o por ciudad y mira todo lo que tienen.", alternates: { canonical: "/tiendas" } };

export default async function PaginaTiendas({ searchParams }: PageProps<"/tiendas">) {
  const filtros = filtrosDe(await searchParams);
  const { buscar: texto, ciudad, pagina } = filtros;
  const [datos, perfil] = await Promise.all([buscar<ListaTiendas>(`/tienda/tiendas${enDireccion({ buscar: texto, ciudad: ciudad.slice(0, 1), pagina })}`), obtenerSesion().catch(() => null)]);
  return <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32"><Tiendas valores={filtros} datos={datos!} invita={!perfil || perfil.rol === "CLIENTE"} /></main>;
}
