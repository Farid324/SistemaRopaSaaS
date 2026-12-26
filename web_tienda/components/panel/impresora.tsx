"use client";

import { type Ref, useLayoutEffect, useRef } from "react";
import { animar } from "@/lib/movimiento";
import type { Venta } from "@/lib/tipos";
import { Comprobante } from "./comprobante";

/** La boca de la impresora: de aquí sale el papel. */
export function Ranura({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="relative z-10 h-6 shrink-0 rounded-control border border-barra-linea bg-barra-2 shadow-flotante">
      <span className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-black" />
    </div>
  );
}

/** Un comprobante que sale entero de la ranura, a saltitos, cada vez que cambia la venta. */
export function PapelVenta({ venta, tienda, dura = 950 }: { venta: Venta; tienda: string; dura?: number }) {
  const papel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    papel.current?.scrollTo({ top: 0 });
    animar(papel.current, [{ transform: "translateY(-100%)" }, { transform: "none" }], { duration: dura, easing: `steps(${Math.round(dura / 25)}, end)` });
  }, [venta.id, dura]);
  return (
    <div ref={papel} className="papel max-h-full overflow-y-auto overscroll-contain" tabIndex={0} role="region" aria-label="Comprobante">
      <Comprobante venta={venta} tienda={tienda} className="max-w-none pt-8 pb-12! [mask:none]" />
      {/* Si no entra entero, el final se desvanece: hay más abajo */}
      <span aria-hidden className="pointer-events-none sticky bottom-0 -mt-12 block h-12 bg-linear-to-t from-papel from-25% to-transparent" />
    </div>
  );
}
