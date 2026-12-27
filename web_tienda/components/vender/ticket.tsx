"use client";

import { type Ref, useLayoutEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { PapelVenta, Ranura } from "@/components/panel/impresora";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { aCobrar, bs, nombrePrenda, unir } from "@/lib/formato";
import { animar } from "@/lib/movimiento";
import type { EnVenta, Venta } from "@/lib/tipos";
import { Rebaja } from "./rebaja";

/** La venta como papel que sale de una impresora: lo último escaneado queda arriba, junto a la ranura. */
export function Ticket({ prendas, venta, tienda, lugar, vendidas, alQuitar, alRebajar, ranura }: {
  prendas: EnVenta[];
  /** Cuando se cobra, el mismo papel se reemplaza por el comprobante. */
  venta: Venta | null;
  tienda: string;
  lugar: string;
  /** Prendas que otra caja vendió mientras tanto. */
  vendidas: string[];
  alQuitar: (p: EnVenta) => void;
  /** Las mismas prendas, con lo que se les bajó. */
  alRebajar: (nuevas: EnVenta[]) => void;
  ranura?: Ref<HTMLDivElement>;
}) {
  const papel = useRef<HTMLDivElement>(null);
  const antes = useRef(prendas.length);

  // A qué prenda se le está rebajando, o "todas". Al leer otra prenda, o al cobrar, se cierra
  const [rebajando, setRebajando] = useState("");
  const [habia, setHabia] = useState(prendas.length);
  if (habia !== prendas.length) {
    setHabia(prendas.length);
    if (rebajando && (prendas.length > habia || prendas.length < 2)) setRebajando("");
  }
  const alternar = (cual: string) => setRebajando(rebajando === cual ? "" : cual);
  const cerrar = () => {
    papel.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    setRebajando("");
  };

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
            <div className="@container px-5 py-7">
              <p className="flex items-baseline justify-between gap-3 border-b border-dashed border-current/40 pb-2.5 text-sm [font-stretch:88%]">
                <span className="font-bold">{tienda}</span><span className="truncate">{lugar}</span>
              </p>
              {prendas.length === 0 ? (
                <p className="py-6 text-center text-sm text-tinta-2">Lo que escanees o elijas aparece aquí.</p>
              ) : (
                <>
                  {prendas.length > 1 && (
                    <div className="border-b border-dashed border-current/20 py-2">
                      <div className="flex justify-end pr-9 tactil:pr-7">
                        <Boton tamano="chico" aria-expanded={rebajando === "todas"} onClick={() => alternar("todas")} className="aria-expanded:bg-superficie-2">Rebajar a todas</Boton>
                      </div>
                      {rebajando === "todas" && <Rebaja prendas={prendas} alRebajar={alRebajar} alCerrar={cerrar} />}
                    </div>
                  )}
                  <ul>
                    {prendas.map((p) => {
                      const perdida = vendidas.includes(p.id);
                      return (
                        <li key={p.id} className="border-b border-dashed border-current/20 py-2.5 last:border-0 last:pb-0">
                          <div className="flex items-center gap-3">
                            <Miniatura prenda={p} className="size-10" />
                            <div className="min-w-0 flex-1 text-sm leading-snug [font-stretch:92%]">
                              <p className={unir("truncate font-semibold", perdida && "line-through")}>{nombrePrenda(p)}</p>
                              {/* Con esto se comprueba que es la prenda que se tiene en la mano: baja de renglón antes que cortarse */}
                              <p className={unir("wrap-anywhere", perdida ? "font-semibold text-peligro" : "text-tinta-2")}>
                                {perdida ? "Ya se vendió. Quítala para seguir." : <>{p.codigo}{p.talla && <>, <span className="inline-block"><span className="@max-2xs:hidden">talla </span>{p.talla}</span></>}</>}
                              </p>
                              {p.motivo && !perdida && <p className="truncate text-xs">{p.motivo}</p>}
                            </div>
                            {/* El precio es el botón: ahí se mira cuando piden rebaja */}
                            <button
                              type="button" disabled={perdida} aria-expanded={rebajando === p.id} aria-label={`Rebajar ${nombrePrenda(p)} ${p.codigo}, ahora ${bs(aCobrar(p))}`} onClick={() => alternar(p.id)}
                              className="group flex shrink-0 flex-col items-end text-sm leading-snug font-semibold whitespace-nowrap tabular-nums tactil:min-h-11 tactil:justify-center"
                            >
                              <span>{!!p.rebaja && <s className="mr-1.5 text-xs font-normal opacity-60">{bs(p.precio)}</s>}{bs(aCobrar(p))}</span>
                              {!perdida && (p.menos ? <span className="rounded-sm bg-acento px-1 text-xs font-bold text-impresion">-{bs(p.menos)}</span> : <span className="mt-0.5 rounded-control border border-control px-2 py-0.5 text-xs transition-[background-color,transform] duration-150 ease-salir group-active:scale-[0.97] group-hover:bg-superficie-2 group-aria-expanded:bg-superficie-2">Rebajar</span>)}
                            </button>
                            <BotonIcono etiqueta={`Quitar ${p.tipo} ${p.codigo}`} tamano="chico" onClick={() => alQuitar(p)} className="-mr-2 tactil:-mx-3"><XIcon size={16} aria-hidden /></BotonIcono>
                          </div>
                          {rebajando === p.id && <Rebaja prendas={[p]} sola={prendas.length === 1} alRebajar={alRebajar} alCerrar={cerrar} />}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
