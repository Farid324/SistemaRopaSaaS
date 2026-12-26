import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoatHangerIcon } from "@phosphor-icons/react/ssr";
import { Catalogo } from "@/components/publico/catalogo";
import { DondeEsta, EncabezadoTienda } from "@/components/publico/pagina-tienda";
import { BotonEnlace } from "@/components/ui/boton";
import { Vacio } from "@/components/ui/estados";
import { enDireccion, filtrosDe } from "@/lib/catalogo";
import { BARRA_ACCESO } from "@/lib/colores";
import { cuantas, enLista } from "@/lib/formato";
import { buscar, origen } from "@/lib/servidor";
import type { CatalogoPublico, TiendaPublica } from "@/lib/tipos";

type Props = PageProps<"/tiendas/[enlace]">;

export const viewport = BARRA_ACCESO;

// Next junta los dos pedidos iguales de una misma visita en uno solo
async function pedir(params: Props["params"]) {
  const { enlace } = await params;
  return /^[a-z0-9-]{1,60}$/.test(enlace) ? buscar<TiendaPublica>(`/tienda/tiendas/${enlace}`) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await pedir(params);
  if (!t) return { title: "Tienda no disponible" };
  const ciudades = [...new Set(t.sucursales.flatMap((s) => s.ciudad ?? []))];
  const description = `${t.prendas ? `${cuantas(t.prendas, "prenda")} a la venta` : "Tienda de ropa"}${ciudades.length ? ` en ${enLista(ciudades)}` : ""}. Mira tallas, colores y precios, y escríbele por WhatsApp.`;
  const url = `/tiendas/${t.enlace}`;
  return { title: t.nombre, description, alternates: { canonical: url }, openGraph: { title: t.nombre, description, url, siteName: "Wearti", locale: "es_BO", type: "website", images: { url: `${url}/tarjeta`, width: 1200, height: 630, alt: `${t.nombre}, con su propia huella` } } };
}

export default async function PaginaDeTienda({ params, searchParams }: Props) {
  const t = await pedir(params);
  if (!t) notFound();
  const filtros = { ...filtrosDe(await searchParams), tienda: [] }; // aquí la tienda ya está elegida
  const [datos, sitio] = await Promise.all([buscar<CatalogoPublico>(`/tienda/prendas${enDireccion({ ...filtros, tienda: [t.enlace] })}`), origen()]);
  const enlace = `${sitio}/tiendas/${t.enlace}`;
  // Para que los buscadores muestren dónde queda y su teléfono
  const locales = t.sucursales.map((s) => ({
    "@context": "https://schema.org", "@type": "ClothingStore", name: t.nombre, url: enlace, telephone: s.telefono ?? undefined,
    address: s.direccion ? { "@type": "PostalAddress", streetAddress: s.direccion, addressLocality: s.ciudad ?? undefined, addressCountry: "BO" } : undefined,
  }));
  return (
    <main id="contenido" className="pb-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(locales).replace(/</g, "\\u003c") }} />
      <EncabezadoTienda tienda={t} enlace={enlace} />
      <div className="contenedor pt-14 lg:pt-18">
        {t.prendas
          ? <Catalogo valores={filtros} datos={datos!} tienda={t.enlace} />
          : <Vacio icono={<CoatHangerIcon size={52} aria-hidden />} titulo="Todavía no publicó prendas" accion={<BotonEnlace href="/prendas">Ver las de otras tiendas</BotonEnlace>}>Cuando publique, aparecen aquí.</Vacio>}
      </div>
      <DondeEsta tienda={t} enlace={enlace} />
    </main>
  );
}
