"use client";

import { useState } from "react";
import useSWR from "swr";
import { DownloadSimpleIcon, FileCsvIcon, FilePdfIcon, ReceiptIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Rodante } from "@/components/cinta/rodante";
import { usePanel } from "@/components/panel/contexto";
import { AccionesVenta, CajonVenta, RebajasVenta } from "@/components/panel/detalle-venta";
import { PapelVenta, Ranura } from "@/components/panel/impresora";
import { ListaVentas } from "@/components/panel/lista-ventas";
import { Pagina } from "@/components/panel/marco";
import { Boton, BotonEnlace, claseBoton } from "@/components/ui/boton";
import { Buscador, Entrada, Segmentado, Selector } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { Menu, Opcion } from "@/components/ui/menu";
import { Paginacion } from "@/components/ui/paginacion";
import { api, consulta, mensajeDe, traerTodo } from "@/lib/api";
import { descargarCsv, paraArchivo } from "@/lib/archivos";
import { bs, cuantas, fechaCorta, hora, hoy, NOMBRE_METODO, nombrePrenda, numeroVenta, rebajadoEn, unir } from "@/lib/formato";
import { useFiltros, useMedia } from "@/lib/ganchos";
import { PERIODOS, type Periodo, rangoDe } from "@/lib/periodos";
import type { Metodo, Pagina as PaginaDe, Reporte, ResumenVentas, Venta } from "@/lib/tipos";

const FILTROS = { periodo: "mes", desde: "", hasta: "", buscar: "", vendedor: "", metodo: "", pagina: "1" };
const METODOS = Object.entries(NOMBRE_METODO) as [Metodo, string][];

export default function Ventas() {
  const { perfil, tienda, esDueno, sucursales, sucursalId: mirando } = usePanel();
  const { valores: f, cambiar } = useFiltros(FILTROS);
  const sucursalId = esDueno ? mirando : ""; // a los demás no se les limita: quien pasó por dos sucursales ve lo que vendió en ambas
  const [abierta, setAbierta] = useState<Venta | null>(null);
  const alLado = useMedia("(min-width: 1280px)");

  const entreFechas = f.periodo === "rango";
  const alReves = !!f.desde && !!f.hasta && f.desde > f.hasta;
  const rango = entreFechas ? { desde: alReves ? f.hasta : f.desde, hasta: alReves ? f.desde : f.hasta } : rangoDe(f.periodo as Periodo);
  const pedido = { ...rango, buscar: f.buscar, vendedorId: f.vendedor, metodo: f.metodo, sucursalId };
  const { data, error, isValidating, mutate } = useSWR<PaginaDe<Venta> & { resumen: ResumenVentas }>(`/panel/ventas${consulta({ ...pedido, pagina: f.pagina === "1" ? "" : f.pagina })}`);

  const { data: equipo = [] } = useSWR<{ id: string; nombreCompleto: string }[]>(perfil.rol === "EMPLEADO" ? null : `/panel/ventas/vendedores${consulta({ sucursalId })}`);

  const frase = PERIODOS.find((p) => p.valor === f.periodo)?.frase ?? "en esas fechas";
  const filtrando = !!(f.buscar || f.vendedor || f.metodo);
  const porSucursal = data && data.resumen.porSucursal.length > 1 ? data.resumen.porSucursal : [];
  const conSucursal = porSucursal.length > 0 || (esDueno && !sucursalId && sucursales.length > 1);
  const elegida = data?.items.find((v) => v.id === abierta?.id) ?? data?.items[0];

  const bajarCsv = () =>
    toast.promise(
      traerTodo<Venta>("/panel/ventas", pedido).then((ventas) => {
        if (!ventas.length) throw new Error("No hay ventas para descargar.");
        const pagado = (v: Venta, metodo: Metodo) => v.metodosDePago.filter((m) => m.metodo === metodo).reduce((s, m) => s + m.monto, 0);
        descargarCsv(
          `ventas-${paraArchivo(tienda)}-${rango.desde || "inicio"}-a-${rango.hasta || hoy()}`,
          ["Venta", "Fecha", "Hora", "Atendió", "Sucursal", "Prendas", "Códigos", ...METODOS.map(([, nombre]) => nombre), "Total", "Rebajado al vender", "Motivo"],
          ventas.map((v) => [
            numeroVenta(v.id), fechaCorta(v.fecha), hora(v.fecha), v.vendedor.nombreCompleto, v.sucursal.nombre,
            v.detallesPrendas.map((d) => nombrePrenda(d.prenda)).join(", "), v.detallesPrendas.map((d) => d.prenda.codigo).join(", "),
            ...METODOS.map(([metodo]) => pagado(v, metodo)), v.totalCobrado, rebajadoEn(v), [...new Set(v.detallesPrendas.map((d) => d.motivoRebaja).filter(Boolean))].join(", "),
          ]),
        );
      }),
      { loading: "Preparando el archivo…", success: "Ventas descargadas", error: (e) => mensajeDe(e) },
    );
  const bajarPdf = () =>
    toast.promise(
      api<Reporte>(`/panel/dashboard/reporte${consulta({ ...rango, sucursalId, vendedorId: f.vendedor })}`).then(async (r) => (await import("@/lib/pdf")).pdfReporte(r)),
      { loading: "Preparando el PDF…", success: "Reporte descargado", error: (e) => mensajeDe(e) },
    );

  return (
    <Pagina
      ancha titulo="Ventas" detalle={perfil.rol === "EMPLEADO" ? "Las que hiciste tú." : undefined} anchoLateral="22rem"
      acciones={
        <Menu claseBoton={claseBoton()} boton={<><DownloadSimpleIcon size={18} aria-hidden />Descargar</>} className="w-60">
          <Opcion icono={<FilePdfIcon size={18} aria-hidden />} onClick={bajarPdf}>Reporte PDF del periodo</Opcion>
          <Opcion icono={<FileCsvIcon size={18} aria-hidden />} onClick={bajarCsv}>CSV de esta lista</Opcion>
        </Menu>
      }
      lateral={alLado && (
        <section aria-label="Comprobante de la venta elegida" className="flex min-h-0 flex-1 flex-col">
          <Ranura />
          <div className="-mt-3 flex min-h-0 flex-1 flex-col overflow-clip px-3 drop-shadow-papel">
            {elegida ? <PapelVenta venta={elegida} tienda={tienda} dura={520} /> : <p className="px-6 pt-12 text-center text-tinta-2">Elige una venta para ver su comprobante.</p>}
          </div>
          {elegida && (
            <>
              <RebajasVenta venta={elegida} className="mt-4 max-h-28 shrink-0 overflow-y-auto" />
              <div className="mt-4 grid grid-cols-2 gap-2"><AccionesVenta venta={elegida} tienda={tienda} /></div>
            </>
          )}
        </section>
      )}
    >
      <div className="mb-4 space-y-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
          <Segmentado
            etiqueta="Periodo" etiquetaOculta className="w-max" valor={f.periodo} alCambiar={(periodo) => cambiar({ periodo, desde: "", hasta: "" })}
            opciones={[...PERIODOS.map(({ valor, texto }) => ({ valor: valor as string, texto })), { valor: "rango", texto: "Fechas" }]}
          />
        </div>
        {entreFechas && (
          <div className="grid max-w-md animate-[asomar_220ms_var(--resorte)] grid-cols-2 gap-3">
            <Entrada etiqueta="Desde" type="date" max={hoy()} value={f.desde} alCambiar={(desde) => cambiar({ desde })} opcional />
            <Entrada etiqueta="Hasta" type="date" max={hoy()} value={f.hasta} alCambiar={(hasta) => cambiar({ hasta })} opcional />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Buscador etiqueta="Buscar ventas" className="flex-1 max-sm:min-w-full sm:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} alEnviar={(buscar) => cambiar({ buscar })} placeholder="Número, prenda o quien atendió" />
          {(equipo.length > 1 || f.vendedor) && (
            <Selector
              etiqueta="Quién vendió" etiquetaOculta className="max-sm:flex-1 sm:max-w-52" value={f.vendedor} alCambiar={(vendedor) => cambiar({ vendedor })}
              opciones={[{ valor: "", texto: "Todo el equipo" }, ...equipo.map((p) => ({ valor: p.id, texto: p.id === perfil.id ? `${p.nombreCompleto} (tú)` : p.nombreCompleto })), ...(f.vendedor && !equipo.some((p) => p.id === f.vendedor) ? [{ valor: f.vendedor, texto: "Una persona" }] : [])]}
            />
          )}
          <Selector etiqueta="Forma de pago" etiquetaOculta className="max-sm:flex-1" value={f.metodo} alCambiar={(metodo) => cambiar({ metodo })} opciones={[{ valor: "", texto: "Toda forma de pago" }, ...METODOS.map(([valor, texto]) => ({ valor, texto }))]} />
        </div>
      </div>

      <div className={unir("panel transition-opacity duration-200", isValidating && data && "opacity-80")}>
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <><div className="hueso h-28 rounded-b-none" /><Huesos filas={8} /></> : (
          <>
            <div className="relative overflow-clip rounded-t-[13px] bg-cinta px-5 pt-4 pb-6 text-impresion">
              <p className="text-3xl leading-none font-extrabold tracking-[-0.03em] [font-stretch:118%] sm:text-[2.75rem]"><Rodante texto={bs(data.resumen.ingresos)} /></p>
              <p className="mt-1.5 font-medium">
                {data.resumen.transacciones
                  ? `${cuantas(data.resumen.transacciones, "venta")} ${frase}, ${cuantas(data.resumen.prendas, "prenda")}, ${bs(Math.round(data.resumen.ingresos / data.resumen.transacciones))} de promedio`
                  : `Sin ventas ${frase}${filtrando ? " con estos filtros" : ""}`}
              </p>
              {(porSucursal.length > 0 || data.resumen.rebajado > 0) && (
                <ul className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium">
                  {porSucursal.map((s) => <li key={s.sucursalId}>{s.sucursal} <span className="font-bold tabular-nums">{bs(s.ingresos)}</span></li>)}
                  {data.resumen.rebajado > 0 && <li className="rounded-sm bg-acento px-1.5 font-bold">{bs(data.resumen.rebajado)} rebajados al vender</li>}
                </ul>
              )}
              <span aria-hidden className="marcas absolute inset-x-0 bottom-0 h-3" />
            </div>
            {data.items.length === 0 ? (
              <Vacio
                icono={<ReceiptIcon size={40} aria-hidden />} titulo={filtrando ? "Ninguna venta coincide" : "Aquí aparecerán tus ventas"}
                accion={filtrando ? <>{f.periodo !== "todo" && <Boton onClick={() => cambiar({ periodo: "todo", desde: "", hasta: "" })}>Buscar en todo el historial</Boton>}<Boton variante="simple" onClick={() => cambiar({ buscar: "", vendedor: "", metodo: "" })}>Quitar filtros</Boton></> : <BotonEnlace href="/panel/vender" variante="primario">Ir a Vender</BotonEnlace>}
              >
                {filtrando ? "Puedes escanear el código de barras de un comprobante para encontrarlo." : "Cada venta queda guardada con su comprobante."}
              </Vacio>
            ) : <ListaVentas porDia ventas={data.items} conVendedor={perfil.rol !== "EMPLEADO" && !f.vendedor} conSucursal={conSucursal} elegida={alLado ? elegida?.id : undefined} alAbrir={setAbierta} />}
            <Paginacion pagina={data.pagina} porPagina={data.porPagina} total={data.total} alCambiar={(n) => { cambiar({ pagina: String(n) }); window.scrollTo({ top: 0 }); }} />
          </>
        )}
      </div>
      <CajonVenta venta={alLado ? null : abierta} tienda={tienda} alCerrar={() => setAbierta(null)} />
    </Pagina>
  );
}
