import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FichaPrenda } from "@/components/publico/ficha-prenda";
import { bs, NOMBRE_PARA, nombrePrenda, precioFinal } from "@/lib/formato";
import { buscar, origen } from "@/lib/servidor";
import type { FichaPublica } from "@/lib/tipos";

type Props = PageProps<"/prendas/[id]">;

// Next junta los dos pedidos iguales de una misma visita en uno solo
async function pedir(params: Props["params"]) {
  const { id } = await params;
  return /^[\w-]{1,60}$/.test(id) ? buscar<FichaPublica>(`/tienda/prendas/${id}`) : null;
}
const titulo = (p: FichaPublica) => `${nombrePrenda(p)}${p.talla ? `, talla ${p.talla}` : ""}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await pedir(params);
  if (!p) return { title: "Prenda no disponible" };
  const title = titulo(p);
  const detalles = [p.color && `Color: ${p.color.toLowerCase()}.`, p.para && `Para: ${NOMBRE_PARA[p.para].toLowerCase()}.`, p.detalles].filter(Boolean).join(" ");
  const description = `${bs(precioFinal(p))} en ${p.empresa.nombre}, ${p.sucursal.ciudad ?? p.sucursal.nombre}. ${detalles}`.trim().slice(0, 160);
  const url = `/prendas/${p.id}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "Wearti", locale: "es_BO", type: "website", images: p.foto ? { url: p.foto, alt: title } : { url: `/tiendas/${p.empresa.enlace}/tarjeta`, width: 1200, height: 630, alt: p.empresa.nombre } } };
}

export default async function PaginaPrenda({ params }: Props) {
  const p = await pedir(params);
  if (!p) notFound();
  const sitio = await origen();
  const enlace = `${sitio}/prendas/${p.id}`;
  // Para que los buscadores muestren precio y disponibilidad
  const producto = {
    "@context": "https://schema.org", "@type": "Product", name: titulo(p), sku: p.codigo, description: p.detalles ?? undefined, brand: p.marca ? { "@type": "Brand", name: p.marca } : undefined,
    size: p.talla ?? undefined, color: p.color ?? undefined, image: p.foto ? `${sitio}${p.foto}` : undefined,
    offers: { "@type": "Offer", url: enlace, price: precioFinal(p), priceCurrency: "BOB", availability: "https://schema.org/InStock", itemCondition: `https://schema.org/${p.estado === "NUEVO" ? "New" : "Used"}Condition`, seller: { "@type": "Organization", name: p.empresa.nombre } },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(producto).replace(/</g, "\\u003c") }} />
      <FichaPrenda key={p.id} prenda={p} enlace={enlace} />
    </>
  );
}
