"use client";

import Link, { useLinkStatus } from "next/link";
import { ViewTransition } from "react";
import { FotoGrande, Lamina } from "@/components/prenda/foto-prenda";
import { bs, descuento, nombrePrenda, precioFinal, unir } from "@/lib/formato";
import type { PrendaPublica } from "@/lib/tipos";

/** Mientras llega la ficha, una cinta se estira al pie de la foto. */
function Abriendo() {
  const { pending } = useLinkStatus();
  return (
    <span aria-hidden className={unir("absolute inset-x-0 bottom-0 h-3 bg-cinta transition-[clip-path]", pending ? "delay-100 duration-1000 ease-salir [clip-path:inset(0_6%_0_0)]" : "duration-150 [clip-path:inset(0_100%_0_0)]")}>
      <span className="marcas absolute inset-0 [--mm:6px]" />
    </span>
  );
}

/** Prenda del catálogo. Su foto es la misma que crece al abrir la ficha. */
export function TarjetaPrenda({ prenda: p, prioridad, enSuTienda, className }: { prenda: PrendaPublica; prioridad?: boolean; /** En la página de la tienda, su nombre está de más. */ enSuTienda?: boolean; className?: string }) {
  const Foto = p.foto ? FotoGrande : Lamina;
  return (
    <Link href={`/prendas/${p.id}`} transitionTypes={["ficha"]} className={unir("group block rounded-panel transition-transform duration-150 ease-salir active:scale-[0.98]", className)}>
      <span className="relative block overflow-clip rounded-panel">
        <ViewTransition name={`prenda-${p.id}`} share="prenda" default="none">
          <Foto prenda={p} prioridad={prioridad} className="aspect-[4/5] transition-transform duration-500 ease-salir group-hover:scale-[1.04]" />
        </ViewTransition>
        {!!p.rebaja && <span className="absolute top-3 right-3 rounded-sm bg-impresion px-2 py-0.5 text-sm font-bold text-acento">-{descuento(p)} %</span>}
        <Abriendo />
      </span>
      <span className="mt-3 flex items-baseline justify-between gap-x-3 leading-snug max-md:flex-col">
        <span className="max-w-full min-w-0 truncate text-base font-semibold">{nombrePrenda(p)}</span>
        <span className="shrink-0 font-bold tabular-nums">{!!p.rebaja && <s className="mr-1.5 font-normal text-tinta-2">{bs(p.precio)}</s>}{bs(precioFinal(p))}</span>
      </span>
      <span className="block truncate text-sm text-tinta-2">{[p.talla && `Talla ${p.talla}`, enSuTienda ? p.color : p.empresa.nombre].filter(Boolean).join(", ")}</span>
    </Link>
  );
}
