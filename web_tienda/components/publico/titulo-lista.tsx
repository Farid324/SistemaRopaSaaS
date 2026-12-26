import Link from "next/link";
import { ViewTransition } from "react";
import { Rodante } from "@/components/cinta/rodante";
import { numero } from "@/lib/formato";

const LISTAS = [
  { ruta: "/prendas", titulo: "Prendas", una: "prenda", varias: "prendas" },
  { ruta: "/tiendas", titulo: "Tiendas", una: "tienda", varias: "tiendas" },
] as const;

/** Las dos listas públicas en un solo título: la que se mira dice cuántas hay y la otra espera al lado. Al pasar de una a otra, corre la cinta que las subraya. */
export function TituloLista({ en, total }: { en: (typeof LISTAS)[number]["ruta"]; /** Falta mientras carga. */ total?: number }) {
  return (
    <div className="titular flex flex-wrap items-baseline gap-x-[0.65em] gap-y-1 text-[clamp(1.625rem,4.2vw,3.75rem)]">
      {LISTAS.map(({ ruta, titulo, una, varias }) => ruta === en ? (
        <h1 key={ruta} className="relative pb-[0.36em] whitespace-nowrap">
          {total === undefined ? titulo : <><Rodante texto={numero(total)} /> {total === 1 ? una : varias}</>}
          <ViewTransition name="lista-elegida" default="none" share="lista" update={{ filtro: "lista", default: "none" }}>
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[0.22em] overflow-clip bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-full [--mm:0.11em]" /></span>
          </ViewTransition>
        </h1>
      ) : (
        <Link key={ruta} href={ruta} transitionTypes={["lista"]} className="text-tinta-2 transition-colors duration-150 hover:text-tinta">{titulo}</Link>
      ))}
    </div>
  );
}
