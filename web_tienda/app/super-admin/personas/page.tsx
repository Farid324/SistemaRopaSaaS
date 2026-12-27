"use client";

import { useState } from "react";
import useSWR from "swr";
import { IdentificationBadgeIcon, StorefrontIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { FichaPersona, otrasCuentas } from "@/components/admin/ficha-persona";
import { Regalar } from "@/components/admin/regalar";
import { Pagina } from "@/components/panel/marco";
import { Avatar } from "@/components/ui/avatar";
import { Boton } from "@/components/ui/boton";
import { Buscador, Entrada, Segmentado, Selector } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { InsigniaEstado } from "@/components/ui/insignias";
import { Paginacion } from "@/components/ui/paginacion";
import { consulta } from "@/lib/api";
import { fechaCorta, hora, hoy, NOMBRE_ROL, numero, unir } from "@/lib/formato";
import { useFiltros } from "@/lib/ganchos";
import { type Periodo, rangoDe } from "@/lib/periodos";
import type { Pagina as Lista, PersonaAdmin, Rol, TipoCuenta } from "@/lib/tipos";

const FILTROS = { tipo: "", rol: "", periodo: "todo", desde: "", hasta: "", buscar: "", pagina: "1" };
const POR_PAGINA = 30;
const TIPOS: { valor: TipoCuenta; texto: string; detalle: string }[] = [
  { valor: "NEGOCIO", texto: "Negocios", detalle: "Quienes abrieron una tienda, desde el día en que la abrieron." },
  { valor: "CLIENTE", texto: "Clientes", detalle: "Quienes crearon su cuenta y no tienen una tienda." },
  { valor: "PERSONAL", texto: "Personal", detalle: "A quienes una tienda agregó a su equipo. No se registran por su cuenta." },
];
const CARGOS: Rol[] = ["CO_OWNER", "ADMINISTRADOR", "EMPLEADO"];
const CUANDO: { valor: Periodo | "rango"; texto: string }[] = [
  { valor: "todo", texto: "Desde siempre" }, { valor: "hoy", texto: "Hoy" }, { valor: "semana", texto: "Esta semana" },
  { valor: "mes", texto: "Este mes" }, { valor: "anio", texto: "Este año" }, { valor: "rango", texto: "Entre fechas" },
];

/** Con qué entra: su negocio, su cuenta de cliente o su cargo en una tienda. */
function Cuenta({ persona: p }: { persona: PersonaAdmin }) {
  const negocio = p.rol === "OWNER_PRINCIPAL";
  const Icono = negocio ? StorefrontIcon : p.rol === "CLIENTE" ? UserIcon : IdentificationBadgeIcon;
  const otras = otrasCuentas(p);
  const detalle = [p.empresa?.nombre, otras && `También ${otras}`].filter(Boolean).join(". ");
  return (
    <>
      <span className="flex items-center gap-1.5 font-semibold"><Icono size={18} className="shrink-0 text-tinta-2" aria-hidden />{negocio ? "Negocio" : NOMBRE_ROL[p.rol]}</span>
      {detalle && <span className="block text-tinta-2 md:truncate">{detalle}</span>}
    </>
  );
}

export default function Personas() {
  const { valores: f, cambiar, hayFiltros, limpiar } = useFiltros(FILTROS);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [regalo, setRegalo] = useState<string | null>(null); // el correo de quien recibe una tienda

  const entreFechas = f.periodo === "rango";
  const alReves = !!f.desde && !!f.hasta && f.desde > f.hasta;
  const rango = entreFechas ? { desde: alReves ? f.hasta : f.desde, hasta: alReves ? f.desde : f.hasta } : rangoDe(f.periodo as Periodo);
  const { data, error, mutate } = useSWR<Lista<PersonaAdmin> & { conteos: Record<TipoCuenta, number> }>(
    `/superadmin/usuarios${consulta({ tipo: f.tipo, rol: f.rol, buscar: f.buscar, ...rango, pagina: f.pagina === "1" ? "" : f.pagina, porPagina: POR_PAGINA })}`,
    { refreshInterval: 120_000 },
  );
  const cuenta = (n: number) => data && <span className="font-normal tabular-nums opacity-80">{numero(n)}</span>;
  const todas = data ? data.conteos.NEGOCIO + data.conteos.CLIENTE + data.conteos.PERSONAL : 0;

  return (
    <Pagina titulo="Personas" detalle={TIPOS.find((t) => t.valor === f.tipo)?.detalle ?? "Todas las cuentas de Wearti, menos la tuya."}>
      <div className="mb-4 space-y-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
          <Segmentado
            etiqueta="Cómo llegaron" etiquetaOculta className="w-max" valor={f.tipo} alCambiar={(tipo) => cambiar({ tipo, rol: "" })}
            opciones={[{ valor: "", texto: <>Todas{cuenta(todas)}</> }, ...TIPOS.map((t) => ({ valor: t.valor as string, texto: <>{t.texto}{cuenta(data?.conteos[t.valor] ?? 0)}</> }))]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Buscador etiqueta="Buscar personas" className="flex-1 max-sm:min-w-full sm:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} placeholder="Nombre, correo, CI o tienda" />
          {(f.tipo === "PERSONAL" || f.rol) && <Selector etiqueta="Cargo" etiquetaOculta className="max-sm:flex-1" value={f.rol} alCambiar={(rol) => cambiar({ rol })} opciones={[{ valor: "", texto: "Todo cargo" }, ...CARGOS.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] }))]} />}
          <Selector etiqueta="Cuándo se registraron" etiquetaOculta className="max-sm:flex-1" value={f.periodo} alCambiar={(periodo) => cambiar({ periodo, desde: "", hasta: "" })} opciones={CUANDO} />
        </div>
        {entreFechas && (
          <div className="grid max-w-md animate-[asomar_220ms_var(--resorte)] grid-cols-2 gap-3">
            <Entrada etiqueta="Desde" type="date" max={hoy()} value={f.desde} alCambiar={(desde) => cambiar({ desde })} opcional />
            <Entrada etiqueta="Hasta" type="date" max={hoy()} value={f.hasta} alCambiar={(hasta) => cambiar({ hasta })} opcional />
          </div>
        )}
      </div>

      <div className="panel overflow-clip">
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={8} /> : data.items.length === 0 ? (
          <Vacio icono={<UsersThreeIcon size={44} aria-hidden />} titulo={hayFiltros ? "Nadie coincide" : "Todavía nadie se registró"} accion={hayFiltros && <Boton onClick={limpiar}>Quitar filtros</Boton>}>
            {hayFiltros ? "Prueba con otra palabra u otras fechas, o quita los filtros." : "Cuando alguien cree su cuenta o abra su negocio, aparecerá aquí con el día y la hora."}
          </Vacio>
        ) : (
          <>
            <table className="tabla table-fixed">
              <thead>
                <tr>
                  <th scope="col">Persona</th>
                  <th scope="col" className="w-[36%] max-md:hidden">Cuenta</th>
                  <th scope="col" className="w-32 md:w-36">Registro</th>
                  <th scope="col" className="w-40 max-lg:hidden">Acceso</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => {
                  const pendiente = p.rol === "CLIENTE" && !p.emailVerificado;
                  const acceso = p.estado === "BLOQUEADO" ? <InsigniaEstado estado="BLOQUEADO" /> : pendiente ? <InsigniaEstado estado="PENDIENTE" texto="Sin confirmar" /> : null;
                  return (
                    <tr key={p.id} data-abre data-elegida={abierta === p.id ? "" : undefined} onClick={() => setAbierta(p.id)}>
                      <td className="max-md:align-top">
                        <div className="flex items-start gap-3 md:items-center">
                          <Avatar nombre={p.nombreCompleto} foto={p.fotoPerfil} className={unir("size-11 text-base", p.estado === "BLOQUEADO" && "opacity-60 grayscale")} />
                          <div className="min-w-0">
                            <button type="button" className="block max-w-full truncate text-base font-semibold">{p.nombreCompleto}</button>
                            <span className="block truncate text-tinta-2 max-md:hidden">{p.correo}</span>
                            <div className="mt-0.5 md:hidden"><Cuenta persona={p} /></div>
                            {acceso && <div className="mt-1 lg:hidden">{acceso}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="max-md:hidden"><Cuenta persona={p} /></td>
                      <td className="whitespace-nowrap max-md:align-top max-md:pt-2.5">{fechaCorta(p.registro)}<span className="block text-tinta-2">{hora(p.registro)}</span></td>
                      <td className="max-lg:hidden">{acceso ?? <InsigniaEstado estado="ACTIVO" texto="Con acceso" />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Paginacion pagina={data.pagina} porPagina={data.porPagina} total={data.total} alCambiar={(n) => { cambiar({ pagina: String(n) }); window.scrollTo({ top: 0 }); }} />
          </>
        )}
      </div>
      <FichaPersona persona={data?.items.find((p) => p.id === abierta) ?? null} alRegalar={(correo) => { setAbierta(null); setRegalo(correo); }} alCerrar={() => setAbierta(null)} />
      <Regalar abierto={regalo !== null} correo={regalo ?? ""} alCerrar={() => setRegalo(null)} />
    </Pagina>
  );
}
