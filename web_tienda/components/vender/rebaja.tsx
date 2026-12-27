"use client";

import { useEffect, useRef, useState } from "react";
import { Boton } from "@/components/ui/boton";
import { Toques } from "@/components/ui/campos";
import { aNumero, bs, cuantas, nombrePrenda, paraCampo, precioFinal, sumaDe } from "@/lib/formato";
import { conRebaja } from "@/lib/ticket";
import type { EnVenta } from "@/lib/tipos";

const MONTOS = ["10", "20", "30", "40"];
const MOTIVOS = ["Mancha", "Roto", "Regateo", "Lleva varias"];
const enBs = (texto: string) => Math.round((aNumero(texto) || 0) * 100) / 100;

/** Lo que ya tienen en común, para mostrarlo elegido. A la que vale menos que eso no se le pudo bajar. */
function deTodas(prendas: EnVenta[]): EnVenta | undefined {
  const una = prendas.find((p) => p.menos);
  return una && prendas.every((p) => (p.menos ? p.menos === una.menos && p.motivo === una.motivo : precioFinal(p) <= una.menos!)) ? una : undefined;
}

/** Cuánto se le baja a una prenda en el mostrador, o a cada una de varias. Se aplica al tocar: el total cambia en el momento. */
export function Rebaja({ prendas, sola, alRebajar, alCerrar }: {
  prendas: EnVenta[];
  /** Es la única de la venta: no se rebaja porque lleve varias. */
  sola?: boolean;
  alRebajar: (nuevas: EnVenta[]) => void;
  alCerrar: () => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [antes] = useState(prendas); // como estaban al abrir: se puede probar un monto y después otro
  const comun = deTodas(antes);
  const [monto, setMonto] = useState(paraCampo(comun?.menos));
  const [motivo, setMotivo] = useState(comun?.motivo ?? "");
  const [escribiendo, setEscribiendo] = useState(() => !!motivo && !MOTIVOS.includes(motivo));
  const conMonto = !!monto;
  useEffect(() => { caja.current?.scrollIntoView({ block: "nearest" }); }, [conMonto]); // al elegir un monto crece: aparecen los motivos

  const varias = prendas.length > 1;
  const precios = prendas.map(precioFinal);
  const menos = enBs(monto);
  const puesta = menos > 0 && precios.some((p) => p > menos);
  const iguales = prendas.filter((p) => p.menos !== menos).length;

  /** Al rebajar a todas, la que ya tenía más (por una mancha, digamos) se queda como estaba, igual que la que vale menos. */
  const aplicar = (n: number, porque: string) =>
    alRebajar(antes.map((p) => (varias && !comun && ((p.menos ?? 0) > n || precioFinal(p) <= n) ? p : conRebaja(p, n, porque))));

  function bajar(texto: string) {
    setMonto(texto);
    aplicar(enBs(texto), motivo);
  }
  function explicar(porque: string, sigue = false) {
    setMotivo(porque);
    setEscribiendo(sigue);
    aplicar(menos, porque);
    if (porque && !sigue) alCerrar();
  }

  return (
    <div
      ref={caja} role="group" aria-label={varias ? "Rebajar a todas" : `Rebajar ${nombrePrenda(prendas[0])}`} className="animate-[asomar_180ms_var(--salir)] scroll-mb-6 pt-3 pb-1 text-sm [font-stretch:92%]"
      onKeyDown={(e) => {
        if (e.key !== "Escape" && !(e.key === "Enter" && e.target instanceof HTMLInputElement)) return;
        e.preventDefault(); // en el celular la venta está en un cajón: Esc cierra solo esto
        e.stopPropagation();
        alCerrar();
      }}
    >
      <p className="mb-1.5 font-semibold">{varias ? "¿Cuánto le bajas a cada una?" : "¿Cuánto le bajas?"}</p>
      <div className="flex flex-wrap gap-1">
        <Toques etiqueta="Montos" valor={monto} alElegir={bajar} opciones={MONTOS.map((valor) => ({ valor, texto: valor, desactivada: precios.every((p) => p <= Number(valor)) }))} />
        <span className="relative min-w-20 flex-1">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-tinta-2">Bs</span>
          <input
            aria-label="Otro monto" inputMode="decimal" autoComplete="off" placeholder="Otro" maxLength={9} value={MONTOS.includes(monto) ? "" : monto} onChange={(e) => bajar(e.target.value)}
            aria-invalid={menos > 0 && !puesta ? true : undefined} className="campo h-8 min-h-0 py-0 pl-8 text-sm tabular-nums tactil:h-10"
          />
        </span>
      </div>
      {menos > 0 && !puesta && <p role="alert" className="mt-1.5 text-peligro">{varias ? "Ninguna cuesta más que eso." : `Cuesta ${bs(precios[0])}: baja menos que eso.`}</p>}

      {puesta && (
        <>
          {varias && (
            <p className="mt-1.5">
              Son {bs(sumaDe(prendas.map((p) => p.menos ?? 0)))} menos en total.
              {iguales > 0 && ` ${iguales === 1 ? "Una queda como estaba: vale menos que eso" : `${cuantas(iguales, "prenda")} quedan como estaban: valen menos que eso`} o ya tenía${iguales === 1 ? "" : "n"} más.`}
            </p>
          )}
          <p className="mt-3 mb-1.5 font-semibold">¿Por qué? <span className="font-normal text-tinta-2">(opcional)</span></p>
          <Toques
            etiqueta="Motivo" valor={escribiendo ? "otro" : motivo} opciones={[...MOTIVOS.filter((m) => !sola || m !== "Lleva varias" || m === motivo), "otro"].map((valor) => ({ valor, texto: valor === "otro" ? "Otro" : valor }))}
            alElegir={(m) => (m === "otro" ? explicar("", true) : explicar(m))}
          />
          {escribiendo && <input aria-label="Motivo de la rebaja" autoFocus maxLength={80} placeholder="Le falta un botón" value={motivo} onChange={(e) => explicar(e.target.value, true)} className="campo mt-1.5 h-8 min-h-0 py-0 text-sm tactil:h-10" />}
          <div className="mt-3 flex justify-between gap-2">
            <Boton tamano="chico" variante="borrar" className="-ml-2.5" onClick={() => { alRebajar(prendas.map((p) => conRebaja(p))); alCerrar(); }}>{varias ? "Quitar rebajas" : "Quitar rebaja"}</Boton>
            <Boton tamano="chico" onClick={alCerrar}>Listo</Boton>
          </div>
        </>
      )}
    </div>
  );
}
