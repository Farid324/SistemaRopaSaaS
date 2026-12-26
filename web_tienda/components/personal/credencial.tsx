import { Colgante } from "@/components/cinta/colgante";
import { Avatar } from "@/components/ui/avatar";
import { NOMBRE_ROL, unir } from "@/lib/formato";
import type { Persona } from "@/lib/tipos";

/** Credencial de una persona del equipo. Cuelga de la cinta métrica, como la lleva puesta quien cose. */
export function Credencial({ persona: p, cargo = NOMBRE_ROL[p.rol], tienda, correa = "h-16", className }: { persona: Pick<Persona, "nombreCompleto" | "fotoPerfil" | "rol" | "sucursal" | "estado">; cargo?: string; tienda: string; /** Largo de la cinta de la que cuelga. */ correa?: string; className?: string }) {
  const sinAcceso = p.estado === "BLOQUEADO";
  return (
    <Colgante desde={9} aria-hidden className={unir("relative w-60 select-none", className)}>
      <span className={unir("relative mx-auto block w-7 bg-cinta", correa)}><span className="marcas-v absolute inset-0 [--mm:5px]" /></span>
      <span className="relative z-10 mx-auto -mt-1 block h-4 w-9 rounded-sm bg-control" />
      <div className="relative -mt-1.5 overflow-clip rounded-panel bg-barra pt-7 text-center oscuro:bg-barra-2 text-barra-tinta shadow-flotante">
        <span className="absolute top-2.5 left-1/2 h-1.5 w-11 -translate-x-1/2 rounded-full bg-barra-linea" />
        <Avatar nombre={p.nombreCompleto} foto={p.fotoPerfil} className={unir("mx-auto size-24 rounded-panel! text-3xl transition-[filter] duration-300", sinAcceso && "grayscale")} />
        <p className="mt-3 px-4 text-lg leading-tight font-extrabold tracking-[-0.02em] [font-stretch:112%]">{p.nombreCompleto}</p>
        <p className="mt-1 truncate px-4 text-sm text-barra-tinta-2">{p.sucursal?.nombre ?? tienda}</p>
        <p className="relative mt-4 bg-cinta pt-2 pb-4 font-bold text-impresion">{cargo}<span className="marcas absolute inset-x-0 bottom-0 h-2.5 [--mm:6px]" /></p>
        {sinAcceso && <p className="tira absolute inset-x-[-12%] top-[4.5rem] -rotate-12 bg-peligro py-1.5 text-sm font-bold text-sobre-peligro">Acceso bloqueado</p>}
      </div>
    </Colgante>
  );
}
