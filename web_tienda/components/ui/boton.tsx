import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { CircleNotchIcon } from "@phosphor-icons/react/ssr";
import { unir } from "@/lib/formato";

const VARIANTES = {
  primario: "boton-cinta bg-primario text-sobre-primario",
  secundario: "border border-control bg-superficie text-tinta hover:bg-superficie-2",
  simple: "text-enlace hover:bg-superficie-2",
  neutro: "text-tinta-2 hover:bg-superficie-2 hover:text-tinta",
  peligro: "bg-peligro text-sobre-peligro hover:bg-peligro-2",
  /** Para llegar a algo que borra; el que borra de verdad es `peligro`, en la confirmación. */
  borrar: "text-peligro hover:bg-peligro-suave",
  barra: "text-barra-tinta hover:bg-barra-2",
};
const TAMANOS = {
  chico: ["h-8 px-2.5 text-sm gap-1.5 tactil:h-10", "size-8 tactil:size-10"],
  normal: ["h-10 px-4 text-base gap-2 tactil:h-11", "size-10 tactil:size-11"],
  grande: ["h-12 px-6 text-lg gap-2.5", "size-12"],
};

interface Aspecto {
  variante?: keyof typeof VARIANTES;
  tamano?: keyof typeof TAMANOS;
  ancho?: boolean;
}

export const claseBoton = ({ variante = "secundario", tamano = "normal", ancho }: Aspecto = {}, soloIcono = false) =>
  unir(
    "inline-flex shrink-0 items-center justify-center rounded-control font-semibold whitespace-nowrap select-none [&>svg]:shrink-0",
    "transition-[transform,background-color,border-color,color,opacity] duration-150 ease-salir active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-55 aria-busy:pointer-events-none",
    VARIANTES[variante], TAMANOS[tamano][soloIcono ? 1 : 0], ancho && "w-full",
  );

type PropsBoton = Aspecto & ComponentProps<"button"> & { cargando?: boolean; icono?: ReactNode };

export function Boton({ variante, tamano, ancho, cargando, icono, className, children, disabled, type = "button", ...resto }: PropsBoton) {
  return (
    // La clave evita que un botón que abre un formulario se convierta, en el mismo clic, en el que lo envía
    <button key={type} type={type} {...resto} disabled={disabled || cargando} aria-busy={cargando || undefined} className={unir(claseBoton({ variante, tamano, ancho }), className)}>
      {cargando ? <CircleNotchIcon size={18} weight="bold" className="animate-[girar_700ms_linear_infinite]" aria-hidden /> : icono}
      {children}
    </button>
  );
}

/** Botón que solo muestra un icono: la etiqueta es obligatoria porque es lo único que lo explica. */
export function BotonIcono({ etiqueta, variante = "neutro", tamano, className, children, ...resto }: Aspecto & ComponentProps<"button"> & { etiqueta: string }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} {...resto} className={unir(claseBoton({ variante, tamano }, true), className)}>
      {children}
    </button>
  );
}

export function BotonEnlace({ variante, tamano, ancho, icono, className, children, ...resto }: Aspecto & ComponentProps<typeof Link> & { icono?: ReactNode }) {
  return (
    <Link {...resto} className={unir(claseBoton({ variante, tamano, ancho }), className)}>
      {icono}
      {children}
    </Link>
  );
}
