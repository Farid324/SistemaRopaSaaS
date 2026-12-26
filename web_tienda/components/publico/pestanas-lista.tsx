"use client";

import Link from "next/link";
import { Ventana } from "@/components/cinta/ventana";
import { numero, unir } from "@/lib/formato";

interface Pestana { valor: string; texto: string; cantidad?: number }

const CLASE = "flex h-11 shrink-0 items-center gap-2 rounded-[5px] px-3.5 text-base font-semibold whitespace-nowrap select-none";
const dentro = (p: Pestana) => <>{p.texto}{p.cantidad !== undefined && <span className="text-sm font-medium tabular-nums opacity-75">{numero(p.cantidad)}</span>}</>;

/** Lo que más se elige de una lista, siempre a la vista. Son enlaces: se pueden abrir aparte. */
export function PestanasLista({ etiqueta, elegida, pestanas, aDonde, alElegir, className }: {
  etiqueta: string;
  elegida: string;
  pestanas: Pestana[];
  aDonde: (valor: string) => string;
  alElegir: (valor: string) => void;
  className?: string;
}) {
  return (
    <nav aria-label={etiqueta} className={unir("max-w-full overflow-clip rounded-control border border-control bg-superficie sm:w-fit", className)}>
      <div className="sigue overflow-x-auto [scrollbar-width:none]">
        <Ventana elegido={elegida} interior="flex w-max p-[3px]" marcas="bottom-[3px]" copia={pestanas.map((p) => <span key={p.valor} className={CLASE}>{dentro(p)}</span>)}>
          {pestanas.map((p) => (
            <Link
              key={p.valor} href={aDonde(p.valor)} replace scroll={false} data-elegido={p.valor === elegida ? "" : undefined} aria-current={p.valor === elegida ? "true" : undefined}
              onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); alElegir(p.valor); } }}
              className={unir(CLASE, "text-tinta-2 transition-colors duration-150 hover:text-tinta focus-visible:-outline-offset-2")}
            >{dentro(p)}</Link>
          ))}
        </Ventana>
      </div>
    </nav>
  );
}
