"use client";

import { type RefObject, useRef, useState } from "react";
import type { ControlCinta } from "@/components/cinta/cinta-viva";
import { FotoGrande } from "@/components/prenda/foto-prenda";
import { Boton } from "@/components/ui/boton";
import { Cobro, type Pago } from "@/components/vender/cobro";
import { Ticket } from "@/components/vender/ticket";
import { aCobrar, bs, cuantas, precioFinal, sumaDe, unir } from "@/lib/formato";
import { volar } from "@/lib/movimiento";
import { reemplazar } from "@/lib/ticket";
import type { EnVenta, Prenda, Venta } from "@/lib/tipos";

const prenda = (codigo: string, tipo: string, marca: string, talla: string, precio: number, rebaja: number | null = null): Prenda => ({
  id: codigo, codigo, tipo, marca, talla, precio, rebaja, color: null, para: null, tipoCodigo: "BARRAS", detalles: null, estado: "NUEVO", foto: null, estadoVenta: "DISPONIBLE", publicadoWeb: true, creadoEn: "", sucursalId: "", sucursal: { nombre: "Casa matriz" },
});
const PRENDAS = [
  prenda("VES-018", "Vestido", "Alba", "M", 240), prenda("CHA-042", "Chaqueta", "Norte", "M", 320), prenda("PAN-107", "Pantalón", "Olmo", "32", 180),
  prenda("BLU-063", "Blusa", "Brisa", "S", 110, 90), prenda("SUD-021", "Sudadera", "Costa", "L", 165), prenda("FAL-035", "Falda", "Lienzo", "S", 130),
];

/** Una venta de punta a punta con las mismas piezas del panel. Todo queda en esta página: no guarda nada. */
export function CajaDemo({ tienda, cinta }: { tienda: string; cinta: RefObject<ControlCinta | null> }) {
  const [elegidas, setElegidas] = useState<EnVenta[]>([PRENDAS[3], PRENDAS[2]]); // empieza con algo leído: se entiende de un vistazo
  const [venta, setVenta] = useState<Venta | null>(null);
  const [vuelto, setVuelto] = useState(0);
  const ranura = useRef<HTMLDivElement>(null);
  const total = sumaDe(elegidas.map(aCobrar));

  function agregar(p: Prenda, foto: Element | null) {
    if (elegidas.some((x) => x.id === p.id)) return;
    setVenta(null);
    setElegidas([p, ...elegidas]);
    volar(foto, ranura.current);
    cinta.current?.tirar(700);
  }
  function cobrar(metodosDePago: Pago[], cambio: number) {
    setVenta({
      id: crypto.randomUUID(), fecha: new Date().toISOString(), totalCobrado: total, sucursalId: "", vendedorId: "", vendedor: { nombreCompleto: "Tú", rol: "EMPLEADO" },
      sucursal: { nombre: "Casa matriz", direccion: null }, metodosDePago,
      detallesPrendas: elegidas.map((p) => ({ id: p.id, precioVendido: aCobrar(p), rebaja: p.menos ?? 0, motivoRebaja: p.motivo ?? null, prenda: p })),
    });
    setVuelto(cambio);
    setElegidas([]);
    cinta.current?.sacudir();
  }

  return (
    <section className="relative py-24 lg:py-36" aria-labelledby="caja">
      <div className="contenedor relative z-10 grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <h2 id="caja" className="titular text-[clamp(2.25rem,5.4vw,5rem)]">Vende algo aquí mismo</h2>
          <p className="mt-5 max-w-[34ch] text-lg text-tinta-2 lg:text-xl/snug">Elige prendas, cobra y mira salir el comprobante. Es de práctica: no se guarda nada.</p>
          <ul data-cinta="prendas" className="mt-9 grid grid-cols-3 gap-3 sm:gap-5 lg:mt-14">
            {PRENDAS.map((p) => {
              const puesta = elegidas.some((x) => x.id === p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button" aria-disabled={puesta} onClick={(e) => agregar(p, e.currentTarget.querySelector("[data-foto]"))}
                    className="group block w-full rounded-panel text-left transition-transform duration-150 ease-salir active:scale-[0.97]"
                  >
                    <span data-foto className="block overflow-clip rounded-panel bg-fondo"><FotoGrande prenda={p} sinAviso className={unir("aspect-square transition-[transform,opacity] duration-300 ease-salir group-hover:scale-[1.05] sm:aspect-[5/4]", puesta && "opacity-60")} /></span>
                    <span className="mt-2 flex flex-col rounded-sm bg-fondo leading-snug sm:flex-row sm:items-baseline sm:justify-between sm:gap-x-2">
                      <span className="font-semibold">{p.tipo}</span>
                      <span className="font-bold tabular-nums">{puesta ? <span className="font-medium text-tinta-2">En la venta</span> : bs(precioFinal(p))}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mx-auto flex w-full max-w-[27rem] flex-col lg:h-[47rem]">
          <Ticket
            prendas={elegidas} venta={venta} tienda={tienda} lugar="Casa matriz" vendidas={[]} ranura={ranura}
            alQuitar={(p) => setElegidas(elegidas.filter((x) => x.id !== p.id))} alRebajar={(nuevas) => setElegidas((l) => reemplazar(l, nuevas))}
          />
          <div className="panel mt-4 shrink-0 p-5 shadow-flotante">
            {venta ? (
              <div role="status">
                <p className="text-lg font-bold">Venta cobrada</p>
                <p className="mt-1 text-2xl font-extrabold [font-stretch:112%]">{vuelto > 0 ? `Vuelto ${bs(vuelto)}` : `${bs(venta.totalCobrado)} en ${cuantas(venta.detallesPrendas.length, "prenda")}`}</p>
                <Boton tamano="grande" ancho className="mt-4" onClick={() => setVenta(null)}>Otra venta</Boton>
              </div>
            ) : <Cobro sinAtajo total={total} cantidad={elegidas.length} rebajado={sumaDe(elegidas.map((p) => p.menos ?? 0))} cobrando={false} alCobrar={cobrar} />}
          </div>
        </div>
      </div>
    </section>
  );
}
