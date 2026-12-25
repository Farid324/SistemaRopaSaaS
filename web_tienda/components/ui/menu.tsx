"use client";

import { type ReactNode, useId, useRef } from "react";
import { unir } from "@/lib/formato";

/** Lista de acciones que se abre desde un botón. Usa el popover nativo: se cierra con Esc o tocando fuera. */
export function Menu({ boton, etiqueta, claseBoton, children, className }: {
  boton: ReactNode;
  /** Solo si el botón es un icono; si tiene texto, su nombre es ese texto. */
  etiqueta?: string;
  claseBoton: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const disparador = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  function ubicar(abre: boolean) {
    const cerrar = () => lista.current?.hidePopover();
    if (!abre) return window.removeEventListener("scroll", cerrar);
    const r = disparador.current!.getBoundingClientRect();
    const s = lista.current!.style;
    const haciaArriba = window.innerHeight - r.bottom < 280 && r.top > window.innerHeight - r.bottom;
    const alaDerecha = r.right > window.innerWidth / 2;
    s.top = haciaArriba ? "auto" : `${r.bottom + 6}px`;
    s.bottom = haciaArriba ? `${window.innerHeight - r.top + 6}px` : "auto";
    s.right = alaDerecha ? `${Math.max(8, document.documentElement.clientWidth - r.right)}px` : "auto";
    s.left = alaDerecha ? "auto" : `${Math.max(8, r.left)}px`;
    s.transformOrigin = `${haciaArriba ? "bottom" : "top"} ${alaDerecha ? "right" : "left"}`;
    window.addEventListener("scroll", cerrar, { once: true, passive: true });
  }

  return (
    <>
      <button ref={disparador} type="button" popoverTarget={id} aria-label={etiqueta} title={etiqueta} className={claseBoton} onClick={(e) => e.stopPropagation()}>{boton}</button>
      <div
        ref={lista} id={id} popover="auto" className={unir("menu", className)}
        onBeforeToggle={(e) => ubicar(e.newState === "open")}
        onClick={(e) => { e.stopPropagation(); if ((e.target as Element).closest("button, a")) lista.current?.hidePopover(); }}
      >
        {children}
      </div>
    </>
  );
}

export const claseOpcion = (peligro = false) =>
  unir(
    "flex min-h-9 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-sm font-medium disabled:opacity-45 tactil:min-h-11",
    peligro ? "text-peligro hover:bg-peligro-suave" : "hover:bg-superficie-2",
  );

export function Opcion({ icono, peligro, children, ...resto }: React.ComponentProps<"button"> & { icono?: ReactNode; peligro?: boolean }) {
  return <button type="button" {...resto} className={claseOpcion(peligro)}>{icono}{children}</button>;
}

export const SeparadorMenu = () => <hr className="my-1.5 border-linea" />;
