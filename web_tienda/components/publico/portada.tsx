"use client";

import Form from "next/form";
import Link from "next/link";
import { useRef, useState } from "react";
import { CintaViva, type ControlCinta } from "@/components/cinta/cinta-viva";
import { BotonEnlace, claseBoton } from "@/components/ui/boton";
import { cuantas } from "@/lib/formato";
import { useMedia } from "@/lib/ganchos";
import type { Plan, PrendaPublica } from "@/lib/tipos";
import { CajaDemo } from "./caja-demo";
import { Cargos } from "./cargos";
import { Cierre } from "./cierre";
import { EscenaCodigo } from "./escena-codigo";
import { Perchero } from "./perchero";
import { Planes } from "./planes";
import { Preguntas } from "./preguntas";
import { recorrer } from "./recorrido";
import { TarjetaPrenda } from "./tarjeta-prenda";
import { NombreAMedida } from "./titular";

export function Portada({ planes, dias, prendas, total }: { planes: Plan[] | null; /** Días gratis de una tienda nueva. */ dias: number; prendas: PrendaPublica[]; total: number }) {
  const [escrito, setEscrito] = useState("");
  const tienda = escrito.trim().replace(/\s+/g, " ");
  const cinta = useRef<ControlCinta>(null);
  const grande = useMedia("(min-width: 768px)");

  return (
    <main id="contenido" className="relative isolate overflow-clip">
      <CintaViva control={cinta} trazo={recorrer} nombre={tienda || "Wearti"} grosor={grande ? 62 : 44} nudos={480} sigue />

      {/* La sección no lleva z: el texto va por detrás de la cinta de adelante y la ropa que cuelga de ella, por delante */}
      <section className="contenedor flex min-h-[max(100svh,40rem)] flex-col justify-center pt-32 pb-12 [--hueco:clamp(6.5rem,19svh,12rem)] sm:pt-40 lg:pt-24">
        <h1 className="titular relative z-10 text-[17.4vw] leading-[0.94]! md:text-[clamp(4.5rem,11.2vw,10.5rem)] md:leading-[0.92]!">
          <NombreAMedida texto={`${tienda || "Tu tienda"},`} />
          <span data-cinta="linea-2" className="block w-max max-md:w-min">a&nbsp;la medida.</span>
        </h1>
        <div className="relative lg:mt-(--hueco)">
          <Perchero className="relative mt-8 [--alto:clamp(6rem,22svh-4.2rem,36cqi)] md:mt-16 md:[--alto:min(24svh,36cqi)] lg:absolute lg:-top-[calc(var(--hueco)/2)] lg:right-0 lg:left-160 lg:mt-0 lg:[--alto:min(30svh,60cqi)] xl:[--alto:min(30svh,39cqi)]" />
          <div className="relative z-10 w-full max-w-[36rem] max-lg:mt-4 md:max-lg:mt-8">
            <p className="max-w-[40ch] text-lg lg:text-xl/snug"><span className="font-semibold">El sistema para tu tienda de ropa:</span> vende, controla tu inventario y lleva tus sucursales.</p>
            <Form action="/crear-negocio" className="mt-5 flex gap-2 max-sm:flex-col sm:mt-6">
              <label htmlFor="nombre-tienda" className="sr-only">Nombre de tu tienda</label>
              <input id="nombre-tienda" name="tienda" maxLength={40} autoComplete="organization" placeholder="Nombre de tu tienda" value={escrito} onChange={(e) => { setEscrito(e.target.value); cinta.current?.tirar(260); }} className="campo h-14 min-w-0 flex-1 px-4 text-lg" />
              <button type="submit" className={`${claseBoton({ variante: "primario", tamano: "grande" })} h-14!`}>Crear mi negocio</button>
            </Form>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">{dias > 0 && <span className="font-semibold">{cuantas(dias, "día")} gratis, sin pagar nada.</span>}<Link href="/prendas" className="enlace">Ver prendas publicadas</Link></p>
          </div>
        </div>
      </section>

      <EscenaCodigo />
      <CajaDemo tienda={tienda || "Tu tienda"} cinta={cinta} />
      <Cargos tienda={tienda || "Tu tienda"} />
      <Planes planes={planes} dias={dias} tienda={tienda} />

      <section className="contenedor relative z-10 pt-24 lg:pt-36" aria-labelledby="publicadas">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h2 id="publicadas" className="titular text-[clamp(2.25rem,5vw,4.5rem)]">Recién publicadas</h2>
          {total > 0 && <BotonEnlace href="/prendas" tamano="grande">Ver las {total}</BotonEnlace>}
        </div>
        {prendas.length ? (
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6">
            {prendas.map((p) => <li key={p.id}><TarjetaPrenda prenda={p} /></li>)}
          </ul>
        ) : <p className="mt-6 max-w-[48ch] text-lg text-tinta-2">Todavía no hay ninguna. Con un plan que incluya catálogo, publicas las tuyas desde Inventario y aparecen aquí.</p>}
      </section>

      <Preguntas dias={dias} />
      <Cierre tienda={tienda} dias={dias} />
    </main>
  );
}
