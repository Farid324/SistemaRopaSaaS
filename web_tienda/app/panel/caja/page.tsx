"use client";

import { useState } from "react";
import useSWR from "swr";
import { CaretLeftIcon, CaretRightIcon, CashRegisterIcon, CoinsIcon, ForkKnifeIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { FormularioCambio } from "@/components/caja/cambio";
import { CintaDeCaja } from "@/components/caja/cinta-caja";
import { FormularioGasto } from "@/components/caja/gasto";
import { DiasDelMes, GastosDelMes } from "@/components/caja/mes";
import { Rodante } from "@/components/cinta/rodante";
import { usePanel } from "@/components/panel/contexto";
import { Pagina } from "@/components/panel/marco";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { Entrada } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { api, consulta, mensajeDe } from "@/lib/api";
import { bs, diaDe, diaMes, enMinuscula, fechaDia, hora, hoy, mediodia, sumaDe, sumarDias, unir } from "@/lib/formato";
import { refrescarPanel, useFiltros } from "@/lib/ganchos";
import type { CajaDelDia, CajaDeSucursal, Gasto } from "@/lib/tipos";

const FILTROS = { dia: "" };
const esDia = (t: string) => /^20\d\d-\d\d-\d\d$/.test(t) && !Number.isNaN(Date.parse(mediodia(t))) && sumarDias(t, 0) === t;

export default function Caja() {
  const { perfil, alDia, puedeAdministrar, sucursalId } = usePanel();
  const { valores: f, cambiar } = useFiltros(FILTROS);
  const confirmar = useConfirmar();
  const dia = puedeAdministrar && esDia(f.dia) && f.dia < hoy() ? f.dia : hoy(); // un empleado ve solo la de hoy
  const deHoy = dia === hoy();
  const { data, error, mutate } = useSWR<CajaDelDia>(`/panel/caja${consulta({ dia: deHoy ? "" : dia, sucursalId })}`, { refreshInterval: 60_000 });
  const [gasto, setGasto] = useState({ n: 0, abierto: false });
  const [cambio, setCambio] = useState({ n: 0, abierto: false, sucursal: "" });

  const ir = (d: string) => cambiar({ dia: d === hoy() ? "" : d });
  const irArriba = (d: string) => { ir(d); window.scrollTo({ top: 0 }); }; // la lista de días queda abajo, y lo que cambia está arriba
  const cajas = data?.cajas ?? [];
  const varias = cajas.length > 1;
  const puedePonerCambio = puedeAdministrar && alDia && deHoy && cajas.length > 0;
  const abrirGasto = () => setGasto({ n: gasto.n + 1, abierto: true });
  const abrirCambio = () => setCambio({ n: cambio.n + 1, abierto: true, sucursal: (cajas.find((c) => !c.cambio) ?? cajas[0]).sucursalId });

  async function borrar(g: Gasto) {
    if (!(await confirmar({ titulo: "¿Borrar este gasto?", detalle: `${bs(g.monto)} en ${enMinuscula(g.motivo)}, que anotó ${g.usuarioId === perfil.id ? "tu cuenta" : g.usuario.nombreCompleto}.`, accion: "Borrar gasto", peligro: true }))) return;
    try {
      await api(`/panel/caja/gastos/${g.id}`, "DELETE");
      toast.success("Gasto borrado");
      refrescarPanel();
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }

  return (
    <Pagina
      titulo="Caja" detalle="El efectivo que tiene que haber: el cambio, más lo vendido, menos los gastos."
      acciones={alDia && (
        <>
          {puedePonerCambio && <Boton icono={<CoinsIcon size={18} aria-hidden />} onClick={abrirCambio}>Cambio del día</Boton>}
          <Boton variante="primario" icono={<PlusIcon size={18} weight="bold" aria-hidden />} onClick={abrirGasto}>Anotar gasto</Boton>
        </>
      )}
    >
      {error && !data ? <div className="panel"><ErrorCarga error={error} reintentar={() => void mutate()} /></div> : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:grid-rows-[auto_auto_1fr]">
          <section className="panel overflow-clip lg:col-span-12" aria-labelledby="dia">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-linea px-5 py-3 sm:px-8">
              <h2 id="dia" className="text-lg font-bold first-letter:uppercase">{deHoy && "Hoy, "}{fechaDia(mediodia(dia)).replace(",", "")}</h2>
              {puedeAdministrar && (
                <div className="-mx-2 flex items-center gap-1">
                  <BotonIcono etiqueta="Día anterior" onClick={() => ir(sumarDias(dia, -1))}><CaretLeftIcon size={18} weight="bold" aria-hidden /></BotonIcono>
                  <Entrada etiqueta="Ir a un día" etiquetaOculta type="date" max={hoy()} value={dia} alCambiar={(d) => { if (esDia(d) && d <= hoy()) ir(d); }} />
                  <BotonIcono etiqueta="Día siguiente" disabled={deHoy} onClick={() => ir(sumarDias(dia, 1))}><CaretRightIcon size={18} weight="bold" aria-hidden /></BotonIcono>
                  {!deHoy && <Boton variante="simple" onClick={() => ir(hoy())}>Hoy</Boton>}
                </div>
              )}
            </div>
            {!data ? (
              <div role="status" aria-label="Cargando" className="px-5 py-5 sm:px-8 sm:py-7">
                <div className="hueso h-[1lh] w-44" />
                <div className="hueso mt-1 h-[1em] w-[4.6em] max-w-full text-[clamp(2.75rem,6vw,4.5rem)]" />
                <div className="hueso mt-6 h-14" />
              </div>
            ) : cajas.length === 0 ? <Vacio icono={<CashRegisterIcon size={40} aria-hidden />} titulo="No hay ninguna caja ese día">Las sucursales cerradas aparecen solo los días en que tuvieron movimiento.</Vacio> : (
              <div className={unir("divide-y divide-linea transition-opacity duration-200", data.dia !== dia && "opacity-60")}>
                {cajas.map((c) => <DeSucursal key={c.sucursalId} caja={c} conNombre={varias} deHoy={deHoy} />)}
                {puedePonerCambio && cajas.every((c) => !c.cambio) && (
                  <p className="px-5 py-4 text-tinta-2 sm:px-8">¿Dejas dinero para dar vuelto? <button type="button" className="enlace font-semibold" onClick={abrirCambio}>Pon el cambio</button> una vez y se cuenta todos los días.</p>
                )}
              </div>
            )}
          </section>

          <section className={unir("panel", puedeAdministrar ? "lg:col-span-7" : "lg:col-span-12")} aria-labelledby="gastos">
            <div className="flex items-baseline justify-between gap-4 px-5 py-4">
              <h2 id="gastos" className="font-semibold">{deHoy ? "Gastos de hoy" : `Gastos del ${diaMes(mediodia(dia))}`}</h2>
              {!!data?.gastos.length && <span className="font-bold tabular-nums">{bs(sumaDe(data.gastos.map((g) => g.monto)))}</span>}
            </div>
            {!data ? <Huesos filas={3} /> : data.gastos.length === 0 ? (
              <Vacio className="pt-6 pb-12" icono={<ForkKnifeIcon size={36} aria-hidden />} titulo={deHoy ? "Hoy no se gastó nada" : "Ese día no se gastó nada"} accion={alDia && (deHoy || puedeAdministrar) && <Boton onClick={abrirGasto}>Anotar gasto</Boton>}>
                El almuerzo, un refresco, los pasajes: si salió de la caja, anótalo y las cuentas cuadran.
              </Vacio>
            ) : (
              <ul className="divide-y divide-linea border-t border-linea">
                {data.gastos.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold wrap-break-word">{g.motivo}</p>
                      <p className="text-sm text-tinta-2">
                        {g.usuario.nombreCompleto}{varias && ` en ${g.sucursal.nombre}`}, {diaDe(g.creadoEn) === g.dia ? hora(g.creadoEn) : `anotado el ${diaMes(g.creadoEn)}`}{g.factura && `, factura ${g.factura}`}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">{bs(g.monto)}</span>
                    {(puedeAdministrar || (g.usuarioId === perfil.id && g.dia === hoy())) ? <BotonIcono etiqueta={`Borrar ${enMinuscula(g.motivo)}`} onClick={() => void borrar(g)}><TrashIcon size={18} aria-hidden /></BotonIcono> : <span className="w-2" />}
                  </li>
                ))}
              </ul>
            )}
          </section>
          {puedeAdministrar && (
            <>
              <div className="lg:col-span-5 lg:row-span-2"><GastosDelMes dia={dia} alIr={ir} /></div>
              <div className="empty:hidden lg:col-span-7"><DiasDelMes dia={dia} alIr={irArriba} /></div>
            </>
          )}
        </div>
      )}
      <FormularioGasto key={`g${gasto.n}`} abierto={gasto.abierto} dia={dia} alCerrar={() => setGasto({ ...gasto, abierto: false })} />
      <FormularioCambio key={`c${cambio.n}`} abierto={cambio.abierto} sucursal={cambio.sucursal} cajas={cajas} alCerrar={() => setCambio({ ...cambio, abierto: false })} />
    </Pagina>
  );
}

/** Lo que tiene que haber en una caja y la cuenta de dónde sale. */
function DeSucursal({ caja, conNombre, deHoy }: { caja: CajaDeSucursal; conNombre: boolean; deHoy: boolean }) {
  const { sucursal, cambio, efectivo, gastado, queda } = caja;
  const frase = deHoy ? "Tiene que haber" : "Tuvo que quedar";
  const aviso = queda < 0 ? `Se gastó más de lo que había: faltan ${bs(-queda)}.` : cambio > 0 && gastado > cambio ? `Los gastos pasaron los ${bs(cambio)} de cambio.` : "";
  return (
    <div className="px-5 pt-5 pb-7 sm:px-8 sm:pt-7 sm:pb-9">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <div className="min-w-0">
          {conNombre && <h3 className="text-lg font-bold">{sucursal}</h3>}
          <p className="font-semibold text-tinta-2">{frase}</p>
          <p className={unir("font-extrabold tracking-[-0.04em] [font-stretch:125%]", conNombre ? "text-3xl leading-none" : "-ml-1 text-[clamp(2.75rem,6vw,4.5rem)] leading-none")}><Rodante texto={bs(queda)} /></p>
        </div>
        <dl className="w-full divide-y divide-linea sm:w-72">
          {[["Cambio del día", bs(cambio)], ["Ventas en efectivo", bs(efectivo)], ["Gastos", gastado ? `-${bs(gastado)}` : bs(0)]].map(([nombre, monto]) => (
            <div key={nombre} className="flex items-baseline justify-between gap-4 py-1"><dt className="text-tinta-2">{nombre}</dt><dd className="font-semibold tabular-nums">{monto}</dd></div>
          ))}
        </dl>
      </div>
      <CintaDeCaja caja={caja} chica={conNombre} className="mt-5" />
      {aviso && <p className="mt-4 text-sm font-medium text-aviso">{aviso}</p>}
    </div>
  );
}
