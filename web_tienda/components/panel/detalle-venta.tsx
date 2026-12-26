"use client";

import { DownloadSimpleIcon, PrinterIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { useImprimir } from "@/components/ui/imprimir";
import { mensajeDe } from "@/lib/api";
import { bs, cuantas, enMinuscula, nombrePrenda, numeroVenta } from "@/lib/formato";
import type { Venta } from "@/lib/tipos";
import { Comprobante } from "./comprobante";

/** Lo que se bajó en el mostrador y por qué. Va fuera del comprobante: es para la tienda, no para quien compra. */
export function RebajasVenta({ venta, className }: { venta: Venta; className?: string }) {
  // Si a varias se les bajó lo mismo por lo mismo, se dicen juntas
  const grupos: Record<string, Venta["detallesPrendas"]> = {};
  for (const d of venta.detallesPrendas) if (d.rebaja > 0) (grupos[`${d.rebaja} ${d.motivoRebaja ?? ""}`] ??= []).push(d);
  if (!Object.keys(grupos).length) return null;
  return (
    <ul aria-label="Rebajado al vender" className={className}>
      {Object.entries(grupos).map(([clave, [d, ...otras]]) => (
        <li key={clave} className="flex items-baseline gap-2 py-0.5 text-sm text-tinta">
          <span className="shrink-0 rounded-sm bg-acento px-1.5 font-bold text-impresion tabular-nums">-{bs(d.rebaja)}</span>
          <span className="min-w-0">{otras.length ? `a cada una de ${cuantas(otras.length + 1, "prenda")}` : nombrePrenda(d.prenda)}{d.motivoRebaja && `: ${enMinuscula(d.motivoRebaja)}`}</span>
        </li>
      ))}
    </ul>
  );
}

/** Imprimir y descargar una nota de venta. */
export function AccionesVenta({ venta, tienda }: { venta: Venta; tienda: string }) {
  const { imprimir, hoja } = useImprimir();
  const descargar = () => import("@/lib/pdf").then((m) => m.pdfVenta(venta, tienda)).catch((e) => toast.error(mensajeDe(e)));
  return (
    <>
      <Boton icono={<DownloadSimpleIcon size={18} aria-hidden />} onClick={descargar}>Descargar<span className="-ml-1 max-sm:sr-only">PDF</span></Boton>
      <Boton icono={<PrinterIcon size={18} aria-hidden />} onClick={() => imprimir(<Comprobante venta={venta} tienda={tienda} />)}>Imprimir</Boton>
      {hoja}
    </>
  );
}

export function CajonVenta({ venta, tienda, alCerrar }: { venta: Venta | null; tienda: string; alCerrar: () => void }) {
  return (
    <Cajon
      abierto={!!venta} alCerrar={alCerrar} ancho="27rem" titulo={venta ? `Venta ${numeroVenta(venta.id)}` : ""} descripcion={venta && <RebajasVenta venta={venta} className="mt-1.5" />}
      pie={venta && <AccionesVenta venta={venta} tienda={tienda} />}
    >
      {venta && <div className="-mx-5 -my-5 min-h-full bg-superficie-2 px-5 py-6 sm:-ml-9 sm:pl-9"><Comprobante venta={venta} tienda={tienda} /></div>}
    </Cajon>
  );
}
