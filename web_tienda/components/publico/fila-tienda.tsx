import Link from "next/link";
import { Huella } from "@/components/cinta/huella";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { cuantas, enLista, unir } from "@/lib/formato";
import type { ListaTiendas, TiendaResumen } from "@/lib/tipos";

/** Una tienda en una lista: su huella, su nombre, dónde está y, si llegan, las últimas prendas que publicó. */
export function FilaTienda({ tienda: t }: { tienda: TiendaResumen & Partial<Pick<ListaTiendas["items"][number], "muestras">> }) {
  return (
    <Link href={`/tiendas/${t.enlace}`} className={unir("group grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-5 gap-y-5 py-6 lg:gap-x-9 lg:py-8", t.muestras && "lg:grid-cols-[6.5rem_minmax(0,1fr)_auto]")}>
      <Huella de={t.enlace} className="w-full" />
      <span className="min-w-0">
        <span className={unir("titular block break-words underline-offset-[0.12em] decoration-cinta decoration-[0.09em] group-hover:underline", t.muestras ? "text-[clamp(1.625rem,3.8vw,3.25rem)]" : "text-2xl")}>{t.nombre}</span>
        <span className="mt-2 block text-balance text-tinta-2 lg:text-lg">{cuantas(t.prendas, "prenda")}{t.ciudades.length > 0 && ` en ${enLista(t.ciudades)}`}</span>
      </span>
      {t.muestras && (
        <span className="grid grid-cols-3 gap-2 max-lg:col-span-2 lg:grid-cols-[repeat(3,6.5rem)]">
          {t.muestras.map((p) => <Miniatura key={p.id} prenda={p} className="aspect-[4/5] w-full rounded-panel!" />)}
        </span>
      )}
    </Link>
  );
}
