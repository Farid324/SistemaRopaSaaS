"use client";

import { useLayoutEffect, useRef } from "react";
import { animar } from "@/lib/movimiento";

/**
 * El nombre de la tienda, siempre en un renglón y a la medida: primero se angosta la letra y, si no
 * alcanza, se achica. Al escribir se ve cómo se acomoda.
 */
export function NombreAMedida({ texto }: { texto: string }) {
  const letras = useRef<HTMLSpanElement>(null);
  const antes = useRef("125%");

  useLayoutEffect(() => {
    const s = letras.current!;
    const renglon = s.parentElement!;
    const ajustar = () => {
      s.getAnimations().forEach((a) => a.cancel());
      s.style.fontStretch = "125%";
      s.style.fontSize = "";
      const hay = renglon.clientWidth;
      const ancho = s.offsetWidth;
      let nuevo = "125%";
      if (ancho > hay) {
        s.style.fontStretch = "62%";
        const angosto = s.offsetWidth;
        if (angosto <= hay) nuevo = `${(61.5 + ((hay - angosto) / (ancho - angosto)) * 63).toFixed(1)}%`;
        else { nuevo = "62%"; s.style.fontSize = `${((hay / angosto) * 0.99).toFixed(3)}em`; }
      }
      s.style.fontStretch = nuevo;
      if (nuevo !== antes.current) animar(s, [{ fontStretch: antes.current }, { fontStretch: nuevo }], { duration: 420, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      antes.current = nuevo;
    };
    ajustar();
    let medida = renglon.clientWidth;
    const alMedir = new ResizeObserver(() => { if (renglon.clientWidth !== medida) { medida = renglon.clientWidth; ajustar(); } });
    alMedir.observe(renglon);
    return () => alMedir.disconnect();
  }, [texto]);

  return <span data-cinta="linea-1" className="block"><span ref={letras} className="inline-block whitespace-nowrap">{texto}</span></span>;
}
