"use client";

import { useSyncExternalStore } from "react";
import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { Huella } from "@/components/cinta/huella";
import { Compartir } from "@/components/publico/compartir";
import { BotonEnlace, claseBoton } from "@/components/ui/boton";
import { usePanel } from "./contexto";

/** La página pública de la tienda, con lo que hace falta para verla y pasarla a los clientes. */
export function TuPagina({ className }: { className?: string }) {
  const { perfil, tienda, tieneWeb, alDia } = usePanel();
  const sitio = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const ruta = `/tiendas/${perfil.empresa?.enlace}`;
  if (!perfil.empresa?.enlace) return null;
  return (
    <section data-sobre-barra aria-labelledby="tu-pagina" className={className}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-5 rounded-panel bg-barra p-5 text-barra-tinta sm:px-7">
        <Huella de={perfil.empresa.enlace} className="w-15" />
        <div className="min-w-0 flex-1 basis-48">
          <h2 id="tu-pagina" className="text-lg font-bold">Tu página en Wearti</h2>
          <p className="mt-0.5 break-words text-barra-tinta-2">
            {!tieneWeb ? "Tu plan no incluye la tienda web. Con ella, tus clientes ven lo que publicas y te escriben por WhatsApp."
              : alDia ? sitio.replace(/^https?:\/\//, "") + ruta
              : "Nadie puede verla hasta que pagues tu plan. Lo que publicaste sigue guardado."}
          </p>
        </div>
        {tieneWeb && alDia && (
          <div className="flex flex-wrap gap-2">
            <a href={ruta} target="_blank" rel="noreferrer" className={claseBoton({ variante: "primario" })}><ArrowSquareOutIcon size={18} aria-hidden />Verla</a>
            <Compartir titulo={tienda} enlace={sitio + ruta} className={claseBoton({ variante: "barra" })} />
          </div>
        )}
        {!tieneWeb && <BotonEnlace href="/panel/suscripcion" variante="primario" transitionTypes={["abajo"]}>Ver planes</BotonEnlace>}
      </div>
    </section>
  );
}
