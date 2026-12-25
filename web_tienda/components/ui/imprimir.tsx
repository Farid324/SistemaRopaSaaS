"use client";

import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Imprime solo lo que se le pasa, sin el resto de la página. `hoja` debe quedar puesta en el componente que lo usa. */
export function useImprimir() {
  const [contenido, setContenido] = useState<ReactNode>(null);

  useEffect(() => {
    if (!contenido) return;
    const limpiar = () => setContenido(null);
    window.addEventListener("afterprint", limpiar);
    const t = setTimeout(() => window.print(), 80); // deja que se dibuje antes de abrir el diálogo
    return () => { clearTimeout(t); window.removeEventListener("afterprint", limpiar); };
  }, [contenido]);

  return { imprimir: setContenido, hoja: contenido ? createPortal(<div className="hoja">{contenido}</div>, document.body) : null };
}
