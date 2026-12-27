"use client";

import { useState } from "react";
import useSWR from "swr";
import { ClockIcon, ReceiptIcon, StorefrontIcon } from "@phosphor-icons/react";
import { type Abierta, FichaTienda } from "@/components/admin/ficha-tienda";
import { BotonRegalar } from "@/components/admin/regalar";
import { Pagina } from "@/components/panel/marco";
import { Boton } from "@/components/ui/boton";
import { Buscador, Segmentado, Selector } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { Insignia, InsigniaTienda } from "@/components/ui/insignias";
import { enCuanto, fechaCorta, mediodia, numero } from "@/lib/formato";
import { useFiltros } from "@/lib/ganchos";
import { type EstadoTienda, estadoTienda, NOMBRE_ESTADO_TIENDA, porActivar, porVencer } from "@/lib/planes";
import type { EmpresaAdmin, PlanAdmin } from "@/lib/tipos";

const FILTROS = { estado: "", plan: "", buscar: "" };
/** Las que esperan algo de quien administra. Se suman a cómo está cada tienda. */
const ESPERAN: Record<string, { texto: string; es: (e: EmpresaAdmin) => boolean }> = { POR_ACTIVAR: { texto: "Por activar", es: porActivar }, POR_VENCER: { texto: "Por vencer", es: porVencer } };
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Tiendas() {
  const { valores: f, cambiar, hayFiltros, limpiar } = useFiltros(FILTROS);
  const { data, error, mutate } = useSWR<EmpresaAdmin[]>("/superadmin/empresas");
  const { data: planes = [] } = useSWR<PlanAdmin[]>("/superadmin/planes");
  const [abierta, setAbierta] = useState<Abierta | null>(null);

  const buscado = plano(f.buscar);
  const coinciden = (data ?? []).filter((e) => (!f.plan || e.plan.id === f.plan) && (!buscado || plano(`${e.nombre} ${e.dueno?.nombreCompleto ?? ""} ${e.dueno?.correo ?? ""} ${e.dueno?.telefono ?? ""} ${e.dueno?.ci ?? ""}`).includes(buscado)));
  const lista = coinciden.filter((e) => !f.estado || (ESPERAN[f.estado]?.es(e) ?? estadoTienda(e) === f.estado));
  if (f.estado === "POR_VENCER") lista.sort((a, b) => a.suscripcion.venceEl!.localeCompare(b.suscripcion.venceEl!));
  const esperan = Object.entries(ESPERAN).map(([valor, { texto, es }]) => ({ valor, texto, n: coinciden.filter(es).length })).filter(({ valor, n }) => n || valor === f.estado);
  // Solo las situaciones en que hay alguna tienda: así caben en una fila
  const estados = (Object.keys(NOMBRE_ESTADO_TIENDA) as EstadoTienda[]).filter((s) => s === f.estado || data?.some((e) => estadoTienda(e) === s));
  const cuenta = (n: number) => data && <span className="font-normal tabular-nums opacity-80">{n}</span>;

  return (
    <Pagina titulo="Tiendas" acciones={<BotonRegalar />}>
      <div className="mb-4 space-y-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
          <Segmentado
            etiqueta="Cómo están" etiquetaOculta className="w-max" valor={f.estado} alCambiar={(estado) => cambiar({ estado })}
            opciones={[{ valor: "", texto: <>Todas{cuenta(coinciden.length)}</> }, ...esperan.map(({ valor, texto, n }) => ({ valor, texto: <>{texto}{cuenta(n)}</> })), ...estados.map((s) => ({ valor: s as string, texto: <>{NOMBRE_ESTADO_TIENDA[s][1]}{cuenta(coinciden.filter((e) => estadoTienda(e) === s).length)}</> }))]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Buscador etiqueta="Buscar tiendas" className="flex-1 sm:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} placeholder="Tienda, dueño, correo o teléfono" />
          <Selector etiqueta="Plan" etiquetaOculta className="max-sm:w-full" value={f.plan} alCambiar={(plan) => cambiar({ plan })} opciones={[{ valor: "", texto: "Todos los planes" }, ...planes.map((p) => ({ valor: p.id, texto: p.nombre }))]} />
        </div>
      </div>

      <div className="panel overflow-clip">
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos /> : lista.length === 0 ? (
          <Vacio icono={<StorefrontIcon size={44} aria-hidden />} titulo={hayFiltros ? "Ninguna tienda coincide" : "Todavía no hay tiendas"} accion={hayFiltros && <Boton onClick={limpiar}>Quitar filtros</Boton>}>
            {hayFiltros ? "Prueba con otra palabra o quita los filtros." : "Cuando alguien cree su negocio, aparecerá aquí."}
          </Vacio>
        ) : (
          <table className="tabla table-fixed">
            <thead>
              <tr>
                <th scope="col">Tienda</th>
                <th scope="col" className="w-44 max-md:hidden">Plan</th>
                <th scope="col" className="w-32 max-md:hidden">Vence</th>
                <th scope="col" className="num w-24 max-lg:hidden">Prendas</th>
                <th scope="col" className="num w-24 max-lg:hidden">Ventas</th>
                <th scope="col" className="w-32 max-xl:hidden">Creada</th>
                <th scope="col" className="w-40">Situación</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((e) => (
                <tr key={e.id} data-abre data-elegida={abierta?.id === e.id ? "" : undefined} onClick={() => setAbierta({ id: e.id, modo: "ver" })}>
                  <td>
                    <button type="button" className="block max-w-full truncate text-base font-semibold">{e.nombre}</button>
                    <span className="block truncate text-tinta-2">{e.dueno?.nombreCompleto ?? "Sin dueño principal"}</span>
                  </td>
                  <td className="max-md:hidden">{e.plan.nombre}</td>
                  <td className="whitespace-nowrap max-md:hidden">{e.suscripcion.venceEl ? fechaCorta(mediodia(e.suscripcion.venceEl)) : e.suscripcion.situacion === "CORTESIA" ? "No vence" : ""}</td>
                  <td className="num max-lg:hidden">{numero(e.tiene.prendas)}</td>
                  <td className="num max-lg:hidden">{numero(e.tiene.ventas)}</td>
                  <td className="whitespace-nowrap max-xl:hidden">{fechaCorta(e.fechaRegistro)}</td>
                  <td><span className="flex flex-col items-start gap-1"><InsigniaTienda estado={estadoTienda(e)} />{porActivar(e) && <Insignia tono="aviso" icono={<ReceiptIcon size={14} weight="fill" aria-hidden />}>Dice que pagó</Insignia>}{porVencer(e) && <Insignia tono="aviso" icono={<ClockIcon size={14} weight="fill" aria-hidden />}>Vence {enCuanto(e.suscripcion.quedan!)}</Insignia>}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <FichaTienda empresas={data} abierta={abierta} planes={planes} alCambiar={setAbierta} />
    </Pagina>
  );
}
