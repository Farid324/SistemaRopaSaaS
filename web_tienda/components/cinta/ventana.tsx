"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";
import { unir } from "@/lib/formato";

/**
 * Lista donde lo elegido se ve a través de una ventana que corre sobre una cinta métrica fija.
 * Se pinta dos veces: `children` es la lista de verdad (con [data-elegido] en la opción actual) y
 * `copia` es la misma impresa sobre la cinta, recortada a esa opción. Al cambiar solo se mueve el
 * recorte, así el color de cada letra cambia justo cuando la ventana le pasa por encima.
 */
export function Ventana({ elegido, children, copia, className, interior, vertical, redondeo = 5, marcas = "bottom-0" }: {
  elegido: string;
  children: ReactNode;
  copia: ReactNode;
  className?: string;
  /** Clases de distribución (flex, relleno) que comparten la lista y su copia. */
  interior?: string;
  vertical?: boolean;
  redondeo?: number;
  /** Dónde se apoyan las marcas, si la lista tiene relleno. */
  marcas?: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const cinta = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const c = caja.current!;
    const t = cinta.current!;
    const ubicar = (animar: boolean) => {
      const e = c.querySelector<HTMLElement>("[data-elegido]");
      if (!e || !e.offsetWidth) return c.removeAttribute("data-lista");
      const primera = !c.hasAttribute("data-lista");
      if (!animar || primera) t.style.transition = "none";
      t.style.clipPath = `inset(${e.offsetTop}px ${t.offsetWidth - e.offsetLeft - e.offsetWidth}px ${t.offsetHeight - e.offsetTop - e.offsetHeight}px ${e.offsetLeft}px round ${redondeo}px)`;
      void t.offsetWidth; // aplica el recorte antes de volver a permitir la transición
      t.style.transition = "";
      c.setAttribute("data-lista", "");
    };
    ubicar(true);
    const alMedir = new ResizeObserver(() => ubicar(false));
    alMedir.observe(c);
    return () => alMedir.disconnect();
  }, [elegido, redondeo]);

  return (
    <div ref={caja} className={unir("ventana", className)}>
      <div className={interior}>{children}</div>
      <div ref={cinta} aria-hidden className={unir("ventana-cinta", interior)}>
        {copia}
        <span className={vertical ? "marcas-v absolute inset-y-0 right-0 w-2.5" : unir("marcas absolute inset-x-0 h-1.5 opacity-60 [--mm:5px]", marcas)} />
      </div>
    </div>
  );
}
