"use client";

import { bs, cuantas, hora, horaDecimal, unir } from "@/lib/formato";
import { useAhora } from "@/lib/ganchos";
import type { Venta } from "@/lib/tipos";

/** El día de ventas sobre una cinta: cada venta es un alfiler clavado en su hora, más alto cuanto mayor fue. */
export function CintaDelDia({ ventas, alAbrir }: { ventas: Venta[]; alAbrir: (v: Venta) => void }) {
  const ahora = useAhora();
  const horas = ventas.map((v) => horaDecimal(v.fecha));
  const desde = Math.min(8, ...horas.map(Math.floor));
  const hasta = Math.max(21, ...horas.map((h) => Math.floor(h) + 1));
  const lugar = (h: number) => ((h - desde) / (hasta - desde)) * 100;
  const mayor = Math.max(...ventas.map((v) => v.totalCobrado), 1);
  const reloj = ahora ? horaDecimal(new Date(ahora)) : null;
  const ordenadas = [...ventas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const conEtiqueta = ordenadas.findLast((v) => v.totalCobrado === mayor)?.id;

  return (
    <div>
      {/* El mismo contenido está en la lista de ventas de hoy, que se recorre con teclado */}
      <div aria-hidden className="relative mx-5 h-40 sm:mx-8">
        {ordenadas.map((v, i) => {
          const x = lugar(horaDecimal(v.fecha));
          return (
            <button
              key={v.id} type="button" tabIndex={-1} onClick={() => alAbrir(v)} className="alfiler group absolute bottom-0 w-4 -translate-x-1/2 cursor-pointer hover:z-10"
              style={{ left: `${x}%`, height: `${20 + (v.totalCobrado / mayor) * 60}%`, "--turno": Math.min(i, 24) } as React.CSSProperties}
            >
              <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-tinta" />
              <span className="absolute top-0 left-1/2 size-3.5 -translate-x-1/2 rounded-full border-2 border-tinta bg-acento transition-transform duration-200 ease-resorte group-hover:scale-140" />
              <span
                className={unir(
                  "absolute bottom-full mb-1.5 rounded-control px-2 py-1 text-left text-sm whitespace-nowrap", x < 12 ? "left-0" : x > 88 ? "right-0" : "left-1/2 -translate-x-1/2",
                  v.id === conEtiqueta ? "font-bold group-hover:bg-tinta group-hover:text-fondo" : "bg-tinta text-fondo opacity-0 group-hover:opacity-100",
                )}
              >
                <span className="block font-bold tabular-nums">{bs(v.totalCobrado)}</span>
                <span className="hidden text-xs group-hover:block">{hora(v.fecha)}, {cuantas(v.detallesPrendas.length, "prenda")}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="relative overflow-clip bg-cinta text-impresion">
        <div className="relative mx-5 h-14 sm:mx-8" aria-hidden>
          {Array.from({ length: hasta - desde + 1 }, (_, i) => (
            <span key={i} className="absolute top-0 h-full" style={{ left: `${(i / (hasta - desde)) * 100}%` }}>
              <span className="absolute top-0 h-5 w-0.5 -translate-x-1/2 bg-impresion" />
              <span className={unir("absolute bottom-2 -translate-x-1/2 text-lg leading-none font-bold [font-stretch:70%]", (desde + i) % 10 === 0 && "text-decena", i % 2 === 1 && "max-sm:hidden")}>{desde + i}</span>
            </span>
          ))}
          <svg className="absolute inset-x-0 top-0 h-3.5 w-full" preserveAspectRatio="none" viewBox={`0 0 ${(hasta - desde) * 10} 14`}>
            {Array.from({ length: (hasta - desde) * 10 }, (_, i) => i % 10 !== 0 && (
              <line key={i} x1={i} x2={i} y1="0" y2={i % 5 === 0 ? 14 : 8} stroke="var(--impresion)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {reloj !== null && reloj >= desde && reloj <= hasta && (
            <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-decena" style={{ left: `${lugar(reloj)}%` }}>
              <span className="absolute -top-px left-1/2 size-0 -translate-x-1/2 border-x-[6px] border-t-[8px] border-x-transparent border-t-decena" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
