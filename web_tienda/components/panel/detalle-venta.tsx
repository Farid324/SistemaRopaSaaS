"use client";

import { DownloadSimpleIcon, PrinterIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { useImprimir } from "@/components/ui/imprimir";
import { mensajeDe } from "@/lib/api";
import { numeroVenta } from "@/lib/formato";
import type { Venta } from "@/lib/tipos";
import { Comprobante } from "./comprobante";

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
      abierto={!!venta} alCerrar={alCerrar} ancho="27rem" titulo={venta ? `Venta ${numeroVenta(venta.id)}` : ""}
      pie={venta && <AccionesVenta venta={venta} tienda={tienda} />}
    >
      {venta && <div className="-mx-5 -my-5 min-h-full bg-superficie-2 px-5 py-6 sm:-ml-9 sm:pl-9"><Comprobante venta={venta} tienda={tienda} /></div>}
    </Cajon>
  );
}
