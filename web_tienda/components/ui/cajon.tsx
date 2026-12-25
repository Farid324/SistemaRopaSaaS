"use client";

import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react/ssr";
import { mostrar, mudarAvisos } from "@/lib/movimiento";
import { BotonIcono } from "./boton";
import { useConfirmar } from "./confirmar";

interface Contenido { titulo: string; descripcion?: ReactNode; children: ReactNode; pie?: ReactNode }

/**
 * Panel que entra por la derecha (en el celular, desde abajo) para ver o editar algo
 * sin perder de vista la lista. Usa <dialog>: el foco queda dentro y Esc lo cierra.
 */
export function Cajon({ abierto, alCerrar, sinGuardar, ancho, ...contenido }: Contenido & {
  abierto: boolean;
  alCerrar: () => void;
  /** Con cambios pendientes pregunta antes de cerrar. */
  sinGuardar?: boolean;
  ancho?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const confirmar = useConfirmar();

  // Al cerrar, el contenido se conserva hasta que termina de salir.
  const [ultimo, setUltimo] = useState<Contenido | null>(null);
  if (abierto && ultimo?.children !== contenido.children) setUltimo(contenido);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto) {
      mostrar(d);
      d.querySelector("h2")?.focus(); // el lector de pantalla empieza por el título, no por "Cerrar"
      return;
    }
    if (d.open) d.close();
    const t = setTimeout(() => setUltimo(null), 260);
    return () => clearTimeout(t);
  }, [abierto]);

  // Si la página cambia con el cajón abierto, los avisos que estaban dentro no deben irse con él
  useLayoutEffect(() => { const d = ref.current; return () => mudarAvisos(d); }, []);

  // Cerrar la pestaña con cambios a medias también pregunta
  useEffect(() => {
    if (!abierto || !sinGuardar) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [abierto, sinGuardar]);

  async function cerrar() {
    if (sinGuardar && !(await confirmar({ titulo: "¿Salir sin guardar?", detalle: "Se perderán los cambios que hiciste.", accion: "Salir sin guardar", cancelar: "Seguir editando", peligro: true }))) return;
    alCerrar();
  }

  const c = abierto ? contenido : ultimo;
  return (
    <dialog
      ref={ref} className="cajon" aria-labelledby={titulo} style={ancho ? ({ "--ancho-cajon": ancho } as React.CSSProperties) : undefined}
      // El selector de archivos también lanza "cancel": solo cuenta el del propio cajón.
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); void cerrar(); } }}
      onClose={(e) => { if (e.target === e.currentTarget && abierto) alCerrar(); }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) void cerrar(); }}
    >
      {c && (
        <>
          <span aria-hidden className="cajon-borde"><span className="marcas-v absolute inset-0" /></span>
          <header className="flex items-start justify-between gap-4 border-b border-linea px-5 py-4 sm:pl-9">
            <div className="min-w-0">
              <h2 id={titulo} tabIndex={-1} className="text-lg font-bold outline-none">{c.titulo}</h2>
              {c.descripcion && <div className="mt-0.5 text-sm text-tinta-2">{c.descripcion}</div>}
            </div>
            <BotonIcono etiqueta="Cerrar" onClick={() => void cerrar()} className="-mt-1 -mr-2"><XIcon size={20} aria-hidden /></BotonIcono>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:pl-9">{c.children}</div>
          {c.pie && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-linea px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">{c.pie}</footer>}
        </>
      )}
    </dialog>
  );
}
