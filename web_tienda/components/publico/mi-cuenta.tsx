"use client";

import { CintaViva } from "@/components/cinta/cinta-viva";
import { rodear } from "@/components/cinta/rodear";
import { MiCredencial, MiPerfil } from "@/components/perfil/mi-perfil";
import { BotonEnlace } from "@/components/ui/boton";
import { cuantas } from "@/lib/formato";
import { useMedia } from "@/lib/ganchos";
import type { Perfil } from "@/lib/tipos";

/** La cuenta de quien todavía no tiene un negocio: desde aquí lo crea. */
export function MiCuenta({ perfil, dias }: { perfil: Perfil; dias: number }) {
  const grande = useMedia("(min-width: 1024px)");
  return (
    <main id="contenido" className="relative isolate overflow-clip pt-26 pb-24 lg:pt-32 oscuro:[--cinta-velo:0.6]">
      <CintaViva trazo={rodear} nombre={perfil.nombreCompleto} grosor={grande ? 62 : 46} nudos={150} />
      <div className="contenedor relative z-10 grid grid-cols-1 items-start gap-x-16 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <h1 className="titular text-[clamp(2.25rem,5vw,4.5rem)]">Hola, {perfil.nombreCompleto.split(" ")[0]}</h1>
          <section data-cinta="rodea" data-sobre-barra aria-labelledby="tu-tienda" className="mt-7 rounded-panel bg-barra px-6 py-8 text-barra-tinta oscuro:bg-barra-2 sm:px-9 sm:py-10">
            <h2 id="tu-tienda" className="text-2xl font-extrabold tracking-[-0.02em] [font-stretch:112%]">¿Tienes una tienda de ropa?</h2>
            <p className="mt-2 max-w-[46ch] text-lg text-barra-tinta-2">Crea tu negocio y lleva tu inventario, tus ventas y tus sucursales con esta misma cuenta.{dias > 0 && ` Los primeros ${cuantas(dias, "día")} son gratis.`}</p>
            <div className="mt-6 flex gap-3 max-sm:flex-col">
              <BotonEnlace href="/crear-negocio" variante="primario" tamano="grande">Crear mi negocio</BotonEnlace>
              <BotonEnlace href="/prendas" variante="barra" tamano="grande" className="oscuro:hover:bg-barra-linea">Ver prendas</BotonEnlace>
            </div>
          </section>
        </div>
        <div data-cuelga="credencial" className="mx-auto max-lg:mt-14 lg:row-span-2">
          <MiCredencial perfil={perfil} correa="h-24" />
        </div>
        <div className="mt-14 min-w-0 lg:mt-10"><MiPerfil perfil={perfil} /></div>
      </div>
    </main>
  );
}
