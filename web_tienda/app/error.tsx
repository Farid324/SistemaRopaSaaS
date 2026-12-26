"use client";

import Link from "next/link";
import { useEffect, useTransition } from "react";
import { Marca } from "@/components/cinta/marca";
import { Tramo } from "@/components/cinta/tramo";
import { Boton, BotonEnlace } from "@/components/ui/boton";

/** Casi siempre es la conexión: la cinta está cortada y, al reintentar, las dos puntas vuelven a juntarse. */
export default function ErrorPagina({ error, retry }: { error: unknown; retry: () => void }) {
  const [intentando, intentar] = useTransition();
  useEffect(() => console.error(error), [error]);

  return (
    <main id="contenido" className="flex min-h-svh flex-col gap-y-[clamp(2.5rem,9svh,6rem)] overflow-clip pt-3.5 pb-16 sm:pt-2">
      <div className="contenedor"><Link href="/" className="inline-flex h-11 items-center rounded-sm sm:h-14"><Marca /></Link></div>
      <div data-juntas={intentando || undefined} className="cortada my-auto flex justify-center text-[clamp(3.5rem,9.5vw,9rem)]">
        <span className="flex w-1/2 justify-end"><Tramo numeros={[44, 45, 46, 47, 48, 49, 50]} corte="derecha" /></span>
        <span className="w-1/2"><Tramo numeros={[51, 52, 53, 54, 55, 56, 57]} corte="izquierda" className="-ml-[0.35em]" /></span>
      </div>
      <div className="contenedor">
        <h1 className="titular text-[clamp(2.25rem,4.4vw,4.5rem)]">No pudimos cargar esta página</h1>
        <p className="mt-5 max-w-[52ch] text-lg lg:text-xl/snug">Revisa tu conexión. Si está bien, espera unos segundos: puede que el sistema se esté reiniciando.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Boton variante="primario" tamano="grande" cargando={intentando} onClick={() => intentar(() => retry())}>Intentar de nuevo</Boton>
          <BotonEnlace href="/" tamano="grande">Ir al inicio</BotonEnlace>
        </div>
      </div>
    </main>
  );
}
