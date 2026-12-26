"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { BarcodeIcon, CameraIcon, CoatHangerIcon, HandCoinsIcon, SpeakerHighIcon, SpeakerSlashIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { FormularioGasto } from "@/components/caja/gasto";
import { FotoGrande } from "@/components/prenda/foto-prenda";
import { EnPausa } from "@/components/panel/aviso-plan";
import { usePanel } from "@/components/panel/contexto";
import { AccionesVenta } from "@/components/panel/detalle-venta";
import { Pagina } from "@/components/panel/marco";
import { Boton, BotonEnlace, BotonIcono } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { ErrorCarga, Vacio } from "@/components/ui/estados";
import { Camara } from "@/components/vender/camara";
import { Cobro, type Pago } from "@/components/vender/cobro";
import { Ticket } from "@/components/vender/ticket";
import { api, consulta, ErrorApi, mensajeDe } from "@/lib/api";
import { aCobrar, bs, cuantas, descuento, nombrePrenda, precioFinal, sumaDe, unir } from "@/lib/formato";
import { refrescarPanel, useAtajos, useMedia } from "@/lib/ganchos";
import { animar, volar } from "@/lib/movimiento";
import { conSonido, ponerSonido, sonar } from "@/lib/sonido";
import { cambiarTicket, conRebaja, reemplazar, useTicket } from "@/lib/ticket";
import type { EnVenta, Pagina as PaginaDe, Prenda, Venta } from "@/lib/tipos";

export default function Vender() {
  const { alDia } = usePanel();
  return alDia ? <Caja /> : <Pagina titulo="Vender"><EnPausa /></Pagina>;
}

function Caja() {
  const { perfil, tienda, esDueno, puedeEditar, sucursales, sucursalId: mirando, nombreSucursal } = usePanel();
  const prendas = useTicket(perfil.id);
  const grande = useMedia("(min-width: 1024px)");
  const [texto, setTexto] = useState("");
  const [buscar, setBuscar] = useState("");
  const [camara, setCamara] = useState(false);
  const [sonido, setSonido] = useState(true);
  const [ticketAbierto, setTicketAbierto] = useState(false);
  const [venta, setVenta] = useState<Venta | null>(null);
  const [vuelto, setVuelto] = useState(0);
  const [vendidas, setVendidas] = useState<string[]>([]);
  const [cobrando, setCobrando] = useState(false);
  const [error, setError] = useState("");
  const [gasto, setGasto] = useState({ n: 0, abierto: false });
  const campo = useRef<HTMLInputElement>(null);
  const ranura = useRef<HTMLDivElement>(null);
  const barraMovil = useRef<HTMLButtonElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Quien ve todas las sucursales vende desde la de la primera prenda
  const sucursalId = mirando || prendas[0]?.sucursalId || "";
  const lugar = nombreSucursal ?? sucursales.find((s) => s.id === sucursalId)?.nombre ?? "";
  const total = sumaDe(prendas.map(aCobrar));

  const lista = (estadoVenta: string) => `/panel/prendas${consulta({ estadoVenta, buscar, sucursalId: mirando, porPagina: 40 })}`;
  const { data, error: fallo, mutate: recargar } = useSWR<PaginaDe<Prenda>>(lista("DISPONIBLE"));
  const { data: reservadas } = useSWR<PaginaDe<Prenda>>(buscar ? lista("RESERVADO") : null, { keepPreviousData: false });
  const enTicket = new Set(prendas.map((p) => p.id));
  const resultados = data && [...data.items, ...(reservadas?.items ?? [])];

  const cambiar = (f: (l: EnVenta[]) => EnVenta[]) => cambiarTicket(perfil.id, f);

  function agregar(p: Prenda, origen?: Element | null) {
    if (p.estadoVenta === "VENDIDO") { sonar("error"); return toast.error(`${nombrePrenda(p)} ${p.codigo} ya se vendió`); }
    if (enTicket.has(p.id)) {
      sonar("error");
      toast.info(`${nombrePrenda(p)} ${p.codigo} ya está en la venta`);
      return;
    }
    if (venta) setVenta(null); // la siguiente prenda empieza otra venta
    setError("");
    cambiar((l) => (l.some((x) => x.id === p.id) ? l : [p, ...l]));
    sonar("leido");
    volar(origen ?? null, grande ? ranura.current : barraMovil.current);
    if (p.estadoVenta === "RESERVADO") toast.info(`${nombrePrenda(p)} estaba reservada`);
  }

  async function leer(codigo: string) {
    clearTimeout(espera.current);
    setTexto("");
    setBuscar("");
    try {
      agregar(await api<Prenda>(`/panel/prendas/codigo/${encodeURIComponent(codigo)}`));
    } catch (e) {
      if (!(e instanceof ErrorApi && e.codigo === "SIN_PRENDA")) return toast.error(mensajeDe(e));
      // No es un código: quizá escribieron el nombre y hay una sola que coincide
      const r = await api<PaginaDe<Prenda>>(`/panel/prendas${consulta({ estadoVenta: "DISPONIBLE", buscar: codigo, sucursalId: mirando, porPagina: 2 })}`).catch(() => null);
      if (r?.total === 1) return agregar(r.items[0]);
      sonar("error");
      setTexto(codigo);
      setBuscar(codigo);
      campo.current?.select();
      animar(campo.current, [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-3px)" }, { transform: "none" }], { duration: 260 });
      if (!r?.total) toast.error(`No hay ninguna prenda con “${codigo}”`);
    }
  }

  function quitar(p: Prenda) {
    cambiar((l) => l.filter((x) => x.id !== p.id));
    setVendidas((v) => v.filter((id) => id !== p.id));
  }

  function vaciar() {
    const antes = prendas;
    cambiar(() => []);
    setVendidas([]);
    toast(`Quitaste ${cuantas(antes.length, "prenda")}`, { action: { label: "Deshacer", onClick: () => cambiar(() => antes) } });
  }

  async function cobrar(metodosPago: Pago[], cambio: number) {
    setCobrando(true);
    setError("");
    try {
      const v = await api<Venta>("/panel/ventas", "POST", {
        prendaIds: prendas.map((p) => p.id), metodosPago, sucursalId: esDueno ? sucursalId : undefined,
        rebajas: prendas.filter((p) => p.menos).map((p) => ({ prendaId: p.id, monto: p.menos, motivo: p.motivo })),
      });
      cambiar(() => []);
      setVendidas([]);
      setVuelto(cambio);
      setVenta(v);
      sonar("cobrado");
      refrescarPanel(); // inventario, ventas e inicio quedan al día
    } catch (e) {
      setError(mensajeDe(e));
      sonar("error");
      if (e instanceof ErrorApi && e.codigo === "PRENDA_VENDIDA") setVendidas(e.datos.prendaIds as string[]);
      if (e instanceof ErrorApi && (e.codigo === "PAGO_NO_CUADRA" || e.codigo === "REBAJA_ALTA")) {
        // Alguien cambió un precio mientras tanto: se traen los de ahora, con lo que se le bajó a cada prenda
        const nuevas = await Promise.all(prendas.map((p) => api<Prenda>(`/panel/prendas/codigo/${encodeURIComponent(p.codigo)}`).catch(() => p)));
        cambiar(() => nuevas.map((n, i) => conRebaja(n, prendas[i].menos, prendas[i].motivo)));
      }
    } finally {
      setCobrando(false);
    }
  }

  function nuevaVenta() {
    setVenta(null);
    setTicketAbierto(false);
    campo.current?.focus();
  }

  useAtajos({ F2: () => { campo.current?.focus(); campo.current?.select(); } });

  // Escribir en cualquier parte va al buscador: así el lector USB funciona aunque el foco esté en otro lado
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || document.querySelector("dialog[open], :popover-open")) return;
      if ((document.activeElement as HTMLElement | null)?.matches("input:not([type=radio]), textarea, select")) return;
      campo.current?.focus();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  const enCurso = (
    <>
      <Ticket
        prendas={prendas} venta={venta} tienda={tienda} lugar={lugar} vendidas={vendidas} alQuitar={quitar} ranura={ranura}
        alRebajar={(nuevas) => { setError(""); cambiar((l) => reemplazar(l, nuevas)); }}
      />
      <div className="panel mt-4 shrink-0 p-5">
        {venta ? (
          <div role="status">
            <p className="text-lg font-bold">Venta cobrada</p>
            {vuelto > 0 ? <p className="mt-1 text-2xl font-extrabold [font-stretch:112%]">Vuelto {bs(vuelto)}</p> : <p className="mt-1 text-tinta-2">{bs(venta.totalCobrado)} en {cuantas(venta.detallesPrendas.length, "prenda")}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2"><AccionesVenta venta={venta} tienda={tienda} /></div>
            <Boton variante="primario" tamano="grande" ancho className="mt-2 scroll-mb-12" onClick={nuevaVenta} autoFocus>Nueva venta</Boton>
          </div>
        ) : (
          <Cobro total={total} cantidad={prendas.length} rebajado={sumaDe(prendas.map((p) => p.menos ?? 0))} cobrando={cobrando} error={error} bloqueado={vendidas.length ? "Quita las prendas que ya se vendieron." : undefined} alCobrar={cobrar} />
        )}
      </div>
    </>
  );

  return (
    <Pagina
      ancha titulo="Vender" lateral={grande && <section aria-label="Venta en curso" className="flex min-h-0 flex-1 flex-col">{enCurso}</section>}
      acciones={
        <>
          {prendas.length > 0 && !venta && <Boton variante="neutro" icono={<TrashIcon size={18} aria-hidden />} onClick={vaciar}>Vaciar venta</Boton>}
          <Boton variante="neutro" aria-label="Anotar gasto" className="max-sm:px-2.5" icono={<HandCoinsIcon size={20} aria-hidden />} onClick={() => setGasto({ n: gasto.n + 1, abierto: true })}><span className="max-sm:hidden">Anotar gasto</span><span className="sm:hidden">Gasto</span></Boton>
          <BotonIcono etiqueta={sonido ? "Silenciar el bip" : "Activar el bip"} aria-pressed={!sonido} onClick={() => { const si = !conSonido(); ponerSonido(si); setSonido(si); }}>
            {sonido ? <SpeakerHighIcon size={20} aria-hidden /> : <SpeakerSlashIcon size={20} aria-hidden />}
          </BotonIcono>
        </>
      }
    >
      <div className="max-lg:pb-20">
        <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) void leer(texto.trim()); }}>
          <div className="relative min-w-0 flex-1">
            <BarcodeIcon size={24} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-tinta-2" />
            <input
              ref={campo} type="search" enterKeyHint="go" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus={grande}
              aria-label="Código, prenda o marca" placeholder="Escanea o busca" value={texto}
              className="campo h-14 pl-13 text-lg xl:pr-12"
              onKeyDown={(e) => { if (e.key === "Escape") { setTexto(""); setBuscar(""); } }}
              onChange={(e) => {
                setTexto(e.target.value);
                clearTimeout(espera.current);
                const t = e.target.value.trim();
                espera.current = setTimeout(() => setBuscar(t), t ? 220 : 0);
              }}
            />
            <kbd className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 rounded-sm border border-linea px-1.5 text-xs font-semibold text-tinta-2 max-xl:hidden">F2</kbd>
          </div>
          <Boton tamano="grande" aria-pressed={camara} onClick={() => setCamara(!camara)} icono={<CameraIcon size={22} aria-hidden />} className="h-14 max-sm:px-4 lg:max-xl:px-4"><span className="max-sm:sr-only lg:max-xl:sr-only">Cámara</span></Boton>
        </form>
        {camara && <div className="mt-3"><Camara alLeer={leer} alCerrar={() => setCamara(false)} /></div>}

        <div className="mt-6">
          {fallo && !data ? <ErrorCarga error={fallo} reintentar={() => void recargar()} /> : !resultados ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4">{Array.from({ length: 12 }, (_, i) => <div key={i} className="hueso aspect-[4/5]" />)}</div>
          ) : resultados.length === 0 ? (
            <Vacio
              icono={<CoatHangerIcon size={40} aria-hidden />} titulo={buscar ? `Nada disponible con “${buscar}”` : "No hay prendas disponibles"}
              accion={!buscar && puedeEditar && <BotonEnlace href="/panel/inventario" variante="primario">Ir a Inventario</BotonEnlace>}
            >
              {buscar ? "Prueba con el código, el tipo, la marca o la talla." : "Las que se agreguen al inventario aparecerán aquí."}
            </Vacio>
          ) : (
            <>
              <h2 className="mb-3 text-sm font-semibold text-tinta-2">{buscar ? `${cuantas(data!.total + (reservadas?.total ?? 0), "resultado")} para “${buscar}”` : "Últimas en llegar"}</h2>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-4 gap-y-5">
                {resultados.map((p) => {
                  const puesta = enTicket.has(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button" aria-disabled={puesta} onClick={(e) => agregar(p, e.currentTarget.querySelector("[data-foto]"))}
                        className={unir("group block w-full rounded-control text-left transition-[transform,opacity] duration-150 ease-salir active:scale-[0.97]", puesta && "opacity-45")}
                      >
                        <span data-foto className="block overflow-clip rounded-control">
                          <FotoGrande prenda={p} sinAviso className="aspect-square transition-transform duration-300 ease-salir group-hover:scale-[1.04]" />
                        </span>
                        <span className="mt-2 block truncate font-semibold">{nombrePrenda(p)}</span>
                        <span className="block truncate text-sm text-tinta-2">{puesta ? "En la venta" : p.estadoVenta === "RESERVADO" ? `Reservada, ${p.codigo}` : `${p.codigo}${p.talla ? `, ${p.talla}` : ""}`}</span>
                        <span className="mt-0.5 block font-bold tabular-nums">
                          {bs(precioFinal(p))}
                          {!!p.rebaja && <span className="ml-1.5 text-sm font-medium text-exito">-{descuento(p)} %</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {!grande && (
          <>
            <button
              ref={barraMovil} data-flotante type="button" onClick={() => setTicketAbierto(true)} disabled={!prendas.length && !venta}
              className="boton-cinta fixed inset-x-3 bottom-[calc(4.6rem+env(safe-area-inset-bottom,0px))] z-20 flex h-14 items-center justify-between rounded-control bg-primario px-5 font-bold text-sobre-primario shadow-flotante transition-transform duration-150 active:scale-[0.98] disabled:hidden"
            >
              <span>{cuantas(prendas.length, "prenda")}</span><span className="text-lg tabular-nums">Cobrar {bs(total)}</span>
            </button>
            <Cajon abierto={ticketAbierto} alCerrar={() => { setTicketAbierto(false); if (venta) setVenta(null); }} titulo={venta ? "Comprobante" : "Venta en curso"}>{enCurso}</Cajon>
          </>
        )}
      </div>
      <FormularioGasto key={gasto.n} abierto={gasto.abierto} sucursal={sucursalId} alCerrar={() => setGasto({ ...gasto, abierto: false })} />
    </Pagina>
  );
}
