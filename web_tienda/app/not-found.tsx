import type { Metadata } from "next";
import Link from "next/link";
import { Marca } from "@/components/cinta/marca";
import { Tramo } from "@/components/cinta/tramo";
import { BotonEnlace } from "@/components/ui/boton";

export const metadata: Metadata = { title: "Esta página no existe" };

/** La cinta está cortada justo en el 404. */
export default function NoExiste() {
  return (
    <main id="contenido" className="flex min-h-svh flex-col gap-y-[clamp(3rem,11svh,7rem)] overflow-clip pt-3.5 pb-16 sm:pt-2">
      <div className="contenedor"><Link href="/" className="inline-flex h-11 items-center rounded-sm sm:h-14"><Marca /></Link></div>
      <div className="my-auto flex w-[54vw] justify-end text-[clamp(3.5rem,9.5vw,9rem)] lg:w-[64vw]">
        <Tramo numeros={[396, 397, 398, 399, 400, 401, 402, 403]} corte="derecha" />
        <span className="w-0"><Tramo numeros={[404]} corte="izquierda" className="cae -ml-[0.35em] w-max" /></span>
      </div>
      <div className="contenedor">
        <h1 className="titular text-[clamp(2.5rem,6vw,5.25rem)]">Esta página no existe</h1>
        <p className="mt-5 text-lg lg:text-xl/snug">El enlace está mal escrito o la página se quitó.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <BotonEnlace href="/" variante="primario" tamano="grande">Ir al inicio</BotonEnlace>
          <BotonEnlace href="/prendas" tamano="grande">Ver prendas</BotonEnlace>
        </div>
      </div>
    </main>
  );
}
