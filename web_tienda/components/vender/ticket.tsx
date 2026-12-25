"use client";

import { type Ref, useLayoutEffect, useRef } from "react";
import { XIcon } from "@phosphor-icons/react";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { PapelVenta, Ranura } from "@/components/panel/impresora";
import { BotonIcono } from "@/components/ui/boton";
import { bs, nombrePrenda, precioFinal, unir } from "@/lib/formato";
import { animar } from "@/lib/movimiento";
import type { Prenda, Venta } from "@/lib/tipos";

/** La venta como papel que sale de una impresora: lo último escaneado queda arriba, junto a la ranura. */
export function Ticket({ prendas, venta, tienda, lugar, vendidas, alQuitar, ranura }: {
  prendas: Prenda[];
  /** Cuando se cobra, el mismo papel se reemplaza por el comprobante. */
  venta: Venta | null;
  tienda: string;
  lugar: string;
  /** Prendas que otra caja vendió mientras tanto. */
  vendidas: string[];
  alQuitar: (p: Prenda) => void;
  ranura?: Ref<HTMLDivElement>;
}) {
  const papel = useRef<HTMLDivElement>(null);
  const antes = useRef(prendas.length);

  // El papel avanza un renglón, a saltitos, por cada prenda nueva
  useLayoutEffect(() => {
    const p = papel.current;
    const crecio = prendas.length - antes.current;
    antes.current = prendas.length;
    if (!p || venta || crecio !== 1) return;
    const renglon = p.querySelector<HTMLElement>("li");
    const lleno = p.scrollHeight > p.clientHeight + 1;
    p.scrollTo({ top: 0 });
    animar(lleno ? p.firstElementChild : p, [{ transform: `translateY(-${renglon?.offsetHeight ?? 0}px)` }, { transform: "none" }], { duration: 260, easing: "steps(9, end)" });
  }, [prendas.length, venta]);

  return (
    <div className="flex min-h-0 flex-col lg:flex-1">
      <Ranura ref={ranura} />
      <div className="-mt-3 flex min-h-0 flex-1 flex-col overflow-clip px-4 drop-shadow-papel">
        {venta ? <PapelVenta venta={venta} tienda={tienda} /> : (
          <div ref={papel} className="papel max-h-full overflow-y-auto overscroll-contain">
            <div className="px-5 py-7">
              <p className="flex items-baseline justify-between gap-3 border-b border-dashed border-current/40 pb-2.5 text-sm [font-stretch:88%]">
                <span className="font-bold">{tienda}</span><span className="truncate">{lugar}</span>
              </p>
              {prendas.length === 0 ? (
                <p className="py-6 text-center text-sm text-tinta-2">Lo que escanees o elijas aparece aquí.</p>
              ) : (
                <ul>
                  {prendas.map((p) => {
                    const perdida = vendidas.includes(p.id);
                    return (
                      <li key={p.id} className="flex items-center gap-3 border-b border-dashed border-current/20 py-2.5 last:border-0 last:pb-0">
                        <Miniatura prenda={p} className="size-10" />
                        <div className="min-w-0 flex-1 text-sm leading-snug [font-stretch:92%]">
                          <p className={unir("truncate font-semibold", perdida && "line-through")}>{nombrePrenda(p)}</p>
                          <p className={unir("truncate", perdida ? "font-semibold text-peligro" : "text-tinta-2")}>{perdida ? "Ya se vendió. Quítala para seguir." : `${p.codigo}${p.talla ? `, talla ${p.talla}` : ""}`}</p>
                        </div>
                        <p className="shrink-0 text-right text-sm font-semibold tabular-nums">
                          {bs(precioFinal(p))}
                          {!!p.rebaja && <span className="block text-xs font-normal line-through opacity-60">{bs(p.precio)}</span>}
                        </p>
                        <BotonIcono etiqueta={`Quitar ${p.tipo} ${p.codigo}`} tamano="chico" onClick={() => alQuitar(p)} className="-mr-2"><XIcon size={16} aria-hidden /></BotonIcono>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
