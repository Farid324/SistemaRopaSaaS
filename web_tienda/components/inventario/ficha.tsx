"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarcodeIcon, PencilSimpleIcon, PrinterIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Colgante } from "@/components/cinta/colgante";
import { usePanel } from "@/components/panel/contexto";
import { CodigoBarras } from "@/components/prenda/codigo-barras";
import { FotoGrande } from "@/components/prenda/foto-prenda";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { InsigniaVenta } from "@/components/ui/insignias";
import { api, mensajeDe } from "@/lib/api";
import { bs, descuento, fechaCorta, NOMBRE_CONDICION, NOMBRE_PARA, nombrePrenda, precioFinal } from "@/lib/formato";
import { refrescarPanel } from "@/lib/ganchos";
import { muestraDe } from "@/lib/ropa";
import { cambiarTicket } from "@/lib/ticket";
import type { Prenda } from "@/lib/tipos";

/** Todo sobre una prenda y lo que se puede hacer con ella. */
export function FichaPrenda({ prenda: p, alCerrar, alCambiar, alEditar, alImprimir }: {
  prenda: Prenda | null;
  alCerrar: () => void;
  alCambiar: (p: Prenda) => void;
  alEditar: (p: Prenda) => void;
  alImprimir: (p: Prenda) => void;
}) {
  const { perfil, alDia, puedeEditar, puedeAdministrar, tieneWeb, sucursales } = usePanel();
  const router = useRouter();
  const confirmar = useConfirmar();
  const [ocupada, setOcupada] = useState(false);
  const nombre = p ? nombrePrenda(p) : "";

  async function guardar(cambio: Partial<Pick<Prenda, "estadoVenta" | "publicadoWeb">>) {
    if (!p) return;
    alCambiar({ ...p, ...cambio }); // se ve al instante; si falla, vuelve
    setOcupada(true);
    try {
      alCambiar(await api<Prenda>(`/panel/prendas/${p.id}`, "PUT", cambio));
      refrescarPanel();
    } catch (e) {
      alCambiar(p);
      toast.error(mensajeDe(e));
    } finally {
      setOcupada(false);
    }
  }

  async function eliminar() {
    if (!p || !(await confirmar({ titulo: `¿Eliminar ${nombre}?`, detalle: `Se borra ${p.codigo} con su foto. No se puede deshacer.`, accion: "Eliminar prenda", peligro: true }))) return;
    try {
      await api(`/panel/prendas/${p.id}`, "DELETE");
      toast.success("Prenda eliminada");
      refrescarPanel();
      alCerrar();
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }

  function vender() {
    if (!p) return;
    cambiarTicket(perfil.id, (l) => (l.some((x) => x.id === p.id) ? l : [p, ...l]));
    router.push("/panel/vender", { transitionTypes: ["arriba"] });
  }

  return (
    <Cajon
      abierto={!!p} alCerrar={alCerrar} titulo={nombre}
      pie={p && (
        <>
          {puedeEditar && <Boton icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => alEditar(p)}>Editar</Boton>}
          {alDia && p.estadoVenta !== "VENDIDO" && <Boton variante="primario" icono={<BarcodeIcon size={18} aria-hidden />} onClick={vender}>Vender</Boton>}
        </>
      )}
    >
      {p && (
        <div className="space-y-5">
          <div className="relative">
            <FotoGrande prenda={p} className="aspect-[4/3] rounded-control" />
            <Colgante key={p.id} aria-hidden className="absolute -top-1 right-6 w-36">
              <svg aria-hidden viewBox="0 0 144 44" className="block w-full" fill="none"><path d="M72 0C71 16 73 24 72 38" stroke="var(--impresion)" strokeWidth="1.5" /></svg>
              <div className="-mt-3 rounded-sm bg-white px-3 pt-3 pb-2 text-center text-xs text-impresion shadow-flotante [clip-path:polygon(18%_0,82%_0,100%_16%,100%_100%,0_100%,0_16%)]">
                <span className="mx-auto mb-1.5 block size-2.5 rounded-full border-2 border-impresion/70" />
                <CodigoBarras codigo={p.codigo} className="h-9 w-full" />
                <span className="mt-1 block font-semibold">{p.codigo}</span>
              </div>
            </Colgante>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-3xl font-extrabold tracking-[-0.03em] [font-stretch:112%]">{bs(precioFinal(p))}</p>
            {!!p.rebaja && <p className="text-tinta-2"><s>{bs(p.precio)}</s> <span className="font-semibold text-exito">-{descuento(p)} %</span></p>}
            <span className="ml-auto"><InsigniaVenta estado={p.estadoVenta} /></span>
          </div>

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
            {([
              ["Código", p.codigo], ["Talla", p.talla],
              ["Color", p.color && <span className="inline-flex items-center gap-2"><span aria-hidden className="size-4 rounded-full ring-1 ring-control" style={{ background: muestraDe(p.color) }} />{p.color}</span>],
              ["Para", p.para && NOMBRE_PARA[p.para]], ["Condición", NOMBRE_CONDICION[p.estado]], ["Sucursal", p.sucursal.nombre], ["Agregada", fechaCorta(p.creadoEn)], ["Detalles", p.detalles],
            ] as const).map(([titulo, valor]) => valor && (
              <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium break-words">{valor}</dd></div>
            ))}
          </dl>

          {p.estadoVenta === "VENDIDO" ? (
            <Link href={`/panel/ventas?periodo=todo&buscar=${encodeURIComponent(p.codigo)}`} transitionTypes={["abajo"]} className="enlace inline-block font-semibold">Ver la venta</Link>
          ) : puedeEditar && (
            <div className="space-y-3 border-t border-linea pt-4">
              <Interruptor etiqueta="Reservada" ayuda="Sigue en el inventario y avisa si alguien la quiere vender." disabled={ocupada} activo={p.estadoVenta === "RESERVADO"} alCambiar={(si) => void guardar({ estadoVenta: si ? "RESERVADO" : "DISPONIBLE" })} />
              {tieneWeb && <Interruptor etiqueta="Publicada en la tienda web" ayuda={p.estadoVenta === "RESERVADO" ? "Mientras esté reservada no se muestra." : undefined} disabled={ocupada} activo={p.publicadoWeb} alCambiar={(si) => void guardar({ publicadoWeb: si })} />}
              {tieneWeb && alDia && p.publicadoWeb && p.estadoVenta === "DISPONIBLE" && sucursales.find((s) => s.id === p.sucursalId)?.estado !== "CERRADO" && <a href={`/prendas/${p.id}`} target="_blank" rel="noreferrer" className="enlace inline-block text-sm font-semibold">Ver cómo se ve en la web</a>}
            </div>
          )}

          <div className="-ml-3 flex flex-wrap gap-1 border-t border-linea pt-3">
            <Boton variante="neutro" icono={<PrinterIcon size={18} aria-hidden />} onClick={() => alImprimir(p)}>Imprimir etiqueta</Boton>
            {puedeAdministrar && p.estadoVenta !== "VENDIDO" && <Boton variante="borrar" icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar()}>Eliminar</Boton>}
          </div>
        </div>
      )}
    </Cajon>
  );
}
