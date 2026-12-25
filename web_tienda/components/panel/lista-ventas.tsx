import { Fragment } from "react";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { bs, diaDe, fechaDia, hora, NOMBRE_METODO, nombrePrenda } from "@/lib/formato";
import type { Venta } from "@/lib/tipos";

/** Ventas una debajo de otra. Con las flechas se pasa de una a la siguiente sin soltar el teclado (por eso se enfoca la que se toca: Safari no lo hace solo). */
export function ListaVentas({ ventas, porDia, conSucursal, elegida, alAbrir }: {
  ventas: Venta[];
  /** Pone la fecha cuando cambia el día. */
  porDia?: boolean;
  conSucursal: boolean;
  elegida?: string;
  alAbrir: (v: Venta) => void;
}) {
  return (
    <ul
      className="divide-y divide-linea"
      onKeyDown={(e) => {
        const paso = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!paso) return;
        const botones = [...e.currentTarget.querySelectorAll("button")];
        const otro = botones[botones.indexOf(document.activeElement as HTMLButtonElement) + paso];
        if (!otro) return;
        e.preventDefault();
        otro.focus();
        otro.click();
      }}
    >
      {ventas.map((v, i) => (
        <Fragment key={v.id}>
          {porDia && (i === 0 || diaDe(ventas[i - 1].fecha) !== diaDe(v.fecha)) && <li className="sticky top-0 z-10 bg-superficie-2 px-5 py-1.5 text-sm font-semibold text-tinta-2 first-letter:uppercase max-lg:top-14">{fechaDia(v.fecha)}</li>}
          <li>
            <button type="button" aria-pressed={elegida === undefined ? undefined : elegida === v.id} onClick={(e) => { e.currentTarget.focus(); alAbrir(v); }} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-superficie-2 focus-visible:-outline-offset-2 aria-pressed:bg-primario-suave sm:gap-4">
              <span className="w-11 shrink-0 font-semibold tabular-nums">{hora(v.fecha)}</span>
              <span className="flex shrink-0 sm:w-[5.25rem] sm:-space-x-3">
                {v.detallesPrendas.slice(0, 3).map((d) => <Miniatura key={d.id} prenda={d.prenda} className="size-9 ring-2 ring-superficie max-sm:not-first:hidden" />)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{v.detallesPrendas.map((d) => nombrePrenda(d.prenda)).join(", ")}</span>
                <span className="block truncate text-sm text-tinta-2">{v.vendedor.nombreCompleto}{conSucursal && ` en ${v.sucursal.nombre}`}</span>
              </span>
              <span className="hidden text-sm text-tinta-2 sm:block">{v.metodosDePago.map((m) => NOMBRE_METODO[m.metodo]).join(" y ")}</span>
              <span className="shrink-0 text-right font-semibold tabular-nums sm:w-24">{bs(v.totalCobrado)}</span>
            </button>
          </li>
        </Fragment>
      ))}
    </ul>
  );
}
