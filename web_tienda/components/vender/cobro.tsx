"use client";

import { useState } from "react";
import { CreditCardIcon, MoneyIcon, QrCodeIcon, SplitHorizontalIcon } from "@phosphor-icons/react";
import { Rodante } from "@/components/cinta/rodante";
import { Boton } from "@/components/ui/boton";
import { Entrada, Segmentado } from "@/components/ui/campos";
import { aNumero, bs, cuantas, NOMBRE_METODO, paraCampo } from "@/lib/formato";
import { useAtajos } from "@/lib/ganchos";
import type { Metodo } from "@/lib/tipos";

type Forma = Metodo | "DIVIDIR";
export interface Pago { metodo: Metodo; monto: number }

const METODOS: Metodo[] = ["EFECTIVO", "QR", "TARJETA"];
const redondo = (n: number) => Math.round(n * 100) / 100;

/** Con qué billetes es probable que paguen: Bs 130 → 150 o 200. */
function billetes(total: number): number[] {
  const montos = [10, 20, 50, 100, 200].map((b) => Math.ceil(total / b) * b).filter((m) => m > total);
  return [...new Set(montos)].sort((a, b) => a - b).slice(0, 3);
}

/** Total y forma de pago. Un toque para el caso común; dividir en dos o tres si hace falta. */
export function Cobro({ total, cantidad, rebajado = 0, cobrando, bloqueado, error, sinAtajo, alCobrar }: {
  total: number;
  cantidad: number;
  /** Lo que se bajó en el mostrador, entre todas las prendas. */
  rebajado?: number;
  cobrando: boolean;
  bloqueado?: string;
  error?: string;
  /** En la portada, F4 sigue siendo la del navegador. */
  sinAtajo?: boolean;
  alCobrar: (pagos: Pago[], vuelto: number) => void;
}) {
  const [forma, setForma] = useState<Forma>("EFECTIVO");
  const [recibido, setRecibido] = useState("");
  const [montos, setMontos] = useState<Record<Metodo, string>>({ EFECTIVO: "", QR: "", TARJETA: "" });

  const valores = METODOS.map((m) => ({ metodo: m, monto: redondo(aNumero(montos[m]) || 0) }));
  const falta = redondo(total - valores.reduce((s, v) => s + v.monto, 0));
  const entrego = aNumero(recibido);
  const vuelto = forma === "EFECTIVO" && entrego > total ? redondo(entrego - total) : 0;
  const corto = forma === "EFECTIVO" && entrego > 0 && entrego < total;
  const listo = cantidad > 0 && !bloqueado && !corto && (forma !== "DIVIDIR" || falta === 0);

  function cobrar() {
    if (!listo || cobrando) return;
    alCobrar(forma === "DIVIDIR" ? valores.filter((v) => v.monto > 0) : [{ metodo: forma, monto: total }], vuelto);
  }
  useAtajos(sinAtajo ? {} : { F4: cobrar });

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div className="pb-1 text-tinta-2">
          {rebajado > 0 && <p className="mb-0.5 w-fit rounded-sm bg-acento px-1.5 text-sm font-bold whitespace-nowrap text-impresion"><span className="sr-only">Rebajaste </span>-{bs(rebajado)}</p>}
          <p>{cantidad ? cuantas(cantidad, "prenda") : "Total"}</p>
        </div>
        <p className="text-[2.75rem] leading-none font-extrabold tracking-[-0.04em] [font-stretch:115%]" aria-live="polite"><Rodante texto={bs(total)} /></p>
      </div>

      <Segmentado
        etiqueta="Cómo paga" etiquetaOculta className="mt-4" valor={forma} alCambiar={setForma}
        opciones={[
          { valor: "EFECTIVO", texto: <><MoneyIcon size={18} aria-hidden className="max-sm:hidden lg:max-xl:hidden" />Efectivo</> },
          { valor: "QR", texto: <><QrCodeIcon size={18} aria-hidden className="max-sm:hidden lg:max-xl:hidden" />QR</> },
          { valor: "TARJETA", texto: <><CreditCardIcon size={18} aria-hidden className="max-sm:hidden lg:max-xl:hidden" />Tarjeta</> },
          { valor: "DIVIDIR", texto: <><SplitHorizontalIcon size={18} aria-hidden className="max-sm:hidden lg:max-xl:hidden" />Dividir</> },
        ]}
      />

      {forma === "EFECTIVO" && cantidad > 0 && (
        <div className="mt-3">
          <div className="flex items-end gap-2">
            <Entrada etiqueta="Recibes" opcional className="flex-1 [&>label]:whitespace-nowrap" inputMode="decimal" antes="Bs" value={recibido} alCambiar={setRecibido} onKeyDown={(e) => { if (e.key === "Enter") cobrar(); }} />
            {billetes(total).map((b) => <Boton key={b} onClick={() => setRecibido(String(b))} className="px-3 tabular-nums">{b}</Boton>)}
          </div>
          {(vuelto > 0 || corto) && (
            <p className={`mt-2 flex items-baseline justify-between font-semibold ${corto ? "text-peligro" : ""}`}>
              <span>{corto ? "Falta" : "Vuelto"}</span><span className="text-xl font-bold tabular-nums">{bs(corto ? redondo(total - entrego) : vuelto)}</span>
            </p>
          )}
        </div>
      )}

      {forma === "DIVIDIR" && (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {METODOS.map((m) => {
              const suyo = aNumero(montos[m]) || 0;
              return (
                <div key={m}>
                  <Entrada etiqueta={NOMBRE_METODO[m]} inputMode="decimal" placeholder="0" value={montos[m]} alCambiar={(v) => setMontos({ ...montos, [m]: v })} onKeyDown={(e) => { if (e.key === "Enter") cobrar(); }} />
                  {falta > 0 && total > 0 && <button type="button" onClick={() => setMontos({ ...montos, [m]: paraCampo(redondo(suyo + falta)) })} className="enlace mt-1 text-sm">Poner {bs(redondo(suyo + falta))}</button>}
                </div>
              );
            })}
          </div>
          {falta !== 0 && total > 0 && <p className="flex justify-between font-semibold text-peligro"><span>{falta > 0 ? "Faltan" : "Sobran"}</span><span className="tabular-nums">{bs(Math.abs(falta))}</span></p>}
        </div>
      )}

      {(error || bloqueado) && <p role="alert" className="mt-3 text-sm font-medium text-peligro">{error || bloqueado}</p>}
      <Boton variante="primario" tamano="grande" ancho className="mt-4" disabled={!listo} cargando={cobrando} onClick={cobrar}>
        {cantidad ? `Cobrar ${bs(total)}` : "Cobrar"}
        {!sinAtajo && <kbd className="ml-1 rounded-sm border border-current/35 px-1.5 text-xs font-semibold max-lg:hidden">F4</kbd>}
      </Boton>
    </div>
  );
}
