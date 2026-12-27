"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import useSWR from "swr";
import { CaretRightIcon, QrCodeIcon, ReceiptIcon, SealCheckIcon, StorefrontIcon, UserIcon, UserPlusIcon } from "@phosphor-icons/react";
import { type Abierta, FichaTienda } from "@/components/admin/ficha-tienda";
import { PorActivar } from "@/components/admin/por-activar";
import { BotonRegalar } from "@/components/admin/regalar";
import { Rodante } from "@/components/cinta/rodante";
import { Barras } from "@/components/graficos/barras";
import { Pagina } from "@/components/panel/marco";
import { ErrorCarga, Huesos, Nota, Renglon, Vacio } from "@/components/ui/estados";
import { InsigniaTienda } from "@/components/ui/insignias";
import { consulta } from "@/lib/api";
import { bs, cuantas, diaDe, diaYMes, fechaCorta, hora, mediodia, mesDelAnio, numero, queDia } from "@/lib/formato";
import { PERIODOS } from "@/lib/periodos";
import { type EstadoTienda, NOMBRE_ESTADO_TIENDA, porActivar, tiempo } from "@/lib/planes";
import type { Ajustes, EmpresaAdmin, PlanAdmin, ResumenAdmin, Suscripcion } from "@/lib/tipos";

/** Con cuántos días de anticipación una tienda aparece en "Por cobrar". */
const ANTES = { PRUEBA: 5, ACTIVA: 7 };
const porCobrar = (e: EmpresaAdmin) => {
  const { situacion, quedan } = e.suscripcion;
  return e.estado === "ACTIVO" && !porActivar(e) && (situacion === "GRACIA" || situacion === "SIN_ACTIVAR" || ((situacion === "PRUEBA" || situacion === "ACTIVA") && quedan! <= ANTES[situacion]));
};
const desdeCuando = (e: EmpresaAdmin) => e.suscripcion.venceEl ?? diaDe(e.fechaRegistro);

function cuando({ situacion, quedan, venceEl }: Suscripcion): string {
  if (situacion === "SIN_ACTIVAR") return "Falta su primer pago";
  if (situacion === "GRACIA") return `Venció el ${diaYMes(mediodia(venceEl!))}`;
  const falta = quedan === 0 ? "hoy" : quedan === 1 ? "mañana" : `en ${quedan} días`;
  return situacion === "PRUEBA" ? `Sus días gratis terminan ${falta}` : `Vence ${falta}`;
}

function Fila({ alAbrir, href, icono, titulo, detalle, children }: { alAbrir?: () => void; href?: string; icono?: ReactNode; titulo: string; detalle: string; children: ReactNode }) {
  const contenido = (
    <>
      {icono}
      <span className="min-w-0 flex-1"><span className="block truncate text-base font-semibold">{titulo}</span><span className="block text-sm text-tinta-2">{detalle}</span></span>
      {children}
    </>
  );
  const clase = "flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left";
  const seToca = `${clase} transition-colors duration-150 hover:bg-superficie-2 focus-visible:-outline-offset-2`;
  return <li>{href ? <Link href={href} transitionTypes={["abajo"]} className={seToca}>{contenido}</Link> : alAbrir ? <button type="button" onClick={alAbrir} className={seToca}>{contenido}</button> : <div className={clase}>{contenido}</div>}</li>;
}

const CUANDO = ["hoy", "semana", "mes"] as const;
const personas = (filtros: Record<string, string>) => `/super-admin/personas${consulta(filtros)}`;

/** Quiénes llegan a Wearti: cuántos negocios y clientes nuevos, y los últimos con su día y hora. Cada número lleva a su lista. */
function Registros({ registros }: { registros?: ResumenAdmin["registros"] }) {
  return (
    <section className="panel flex flex-col overflow-clip lg:col-span-6" aria-labelledby="registros">
      <div className="flex items-baseline justify-between gap-4 border-b border-linea px-5 py-4">
        <h2 id="registros" className="text-lg font-bold">Registros</h2>
        <Link href="/super-admin/personas" transitionTypes={["abajo"]} className="enlace text-sm font-semibold">Ver todas las cuentas</Link>
      </div>
      {!registros ? <Huesos filas={5} /> : (
        <>
          <table className="tabla table-fixed border-b border-linea">
            <thead><tr><td className="w-[32%]" />{CUANDO.map((c) => <th key={c} scope="col" className="num">{PERIODOS.find((p) => p.valor === c)!.texto}</th>)}</tr></thead>
            <tbody>
              {([["NEGOCIO", "negocios", "Negocios"], ["CLIENTE", "clientes", "Clientes"]] as const).map(([tipo, campo, texto]) => (
                <tr key={tipo}>
                  <th scope="row" className="text-base! text-tinta!">{texto}</th>
                  {CUANDO.map((periodo) => {
                    const n = registros[periodo][campo];
                    return <td key={periodo} className="num text-xl font-bold">{n ? <Link href={personas({ tipo, periodo })} transitionTypes={["abajo"]} aria-label={`${texto} ${PERIODOS.find((p) => p.valor === periodo)!.frase}: ${numero(n)}. Ver quiénes son`} className="-mx-2 inline-flex min-h-9 items-center rounded-control px-2 transition-colors duration-150 hover:bg-superficie-2 tactil:min-h-11">{numero(n)}</Link> : <span className="inline-flex min-h-9 items-center font-normal text-tinta-2">0</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {registros.ultimos.length === 0 ? (
            <Vacio className="my-auto" icono={<UserPlusIcon size={40} aria-hidden />} titulo="Todavía nadie se registró">Cuando alguien cree su cuenta o abra su negocio, aparecerá aquí.</Vacio>
          ) : (
            <ul className="divide-y divide-linea">
              {registros.ultimos.map(({ id, tipo, tienda, nombre, registro }) => {
                const negocio = tipo === "NEGOCIO";
                const Icono = negocio ? StorefrontIcon : UserIcon;
                return (
                  <Fila key={id} href={personas({ tipo, buscar: nombre })} icono={<Icono size={22} className="shrink-0 text-tinta-2" aria-hidden />} titulo={(negocio && tienda) || nombre} detalle={negocio ? `Negocio de ${nombre}` : "Cliente"}>
                    <span className="shrink-0 text-right"><span className="block">{queDia(registro)}</span><span className="block text-sm text-tinta-2 tabular-nums">{hora(registro)}</span></span>
                  </Fila>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default function Resumen() {
  const { data, error, mutate } = useSWR<ResumenAdmin>("/superadmin/resumen", { refreshInterval: 120_000 });
  const { data: empresas } = useSWR<EmpresaAdmin[]>("/superadmin/empresas", { refreshInterval: 120_000 });
  const { data: planes = [] } = useSWR<PlanAdmin[]>("/superadmin/planes");
  const { data: ajustes } = useSWR<Ajustes>("/tienda/ajustes");
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const abrir = (id: string) => setAbierta({ id, modo: "ver" });

  const mes = data?.cobros.at(-1);
  const deudoras = empresas?.filter(porCobrar).sort((a, b) => desdeCuando(a).localeCompare(desdeCuando(b)));
  const mayor = Math.max(...(data?.planes ?? []).map((p) => p.tiendas), 1);
  const falta = ajustes && [!ajustes.qr && "el QR", !ajustes.whatsapp && "tu WhatsApp"].filter(Boolean).join(" y ");

  if (error && !data) return <Pagina titulo="Resumen"><div className="panel"><ErrorCarga error={error} reintentar={() => void mutate()} /></div></Pagina>;
  return (
    <Pagina titulo="Resumen" acciones={<BotonRegalar />}>
      {falta && <Nota tono="aviso" className="mb-5" icono={<QrCodeIcon size={18} aria-hidden />}>Falta {falta} para que las tiendas sepan cómo pagarte. <Link href="/super-admin/planes#cobro" transitionTypes={["abajo"]} className="font-semibold underline underline-offset-2">Ponerlo ahora</Link></Nota>}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <PorActivar empresas={empresas} alAbrir={abrir} alActivar={(id) => setAbierta({ id, modo: "activar" })} />

        <section className="panel flex flex-col p-5 lg:col-span-7" aria-labelledby="cobrado">
          <h2 id="cobrado" className="font-semibold text-tinta-2">Cobrado en {mes ? mesDelAnio(mediodia(mes.desde)).split(" ")[0] : "el mes"}</h2>
          {mes ? <p className="mt-1 -ml-1 text-[clamp(2.5rem,5vw,3.75rem)] leading-none font-extrabold tracking-[-0.04em] [font-stretch:125%]"><Rodante texto={bs(mes.monto)} /></p> : <div className="hueso mt-1 h-[1em] w-[4em] text-[clamp(2.5rem,5vw,3.75rem)]" />}
          <p className="mt-2 mb-7 text-tinta-2">{mes ? (mes.pagos ? cuantas(mes.pagos, "pago") : "Todavía no registras pagos este mes.") : <Renglon className="w-24" />}</p>
          {data ? (
            <Barras
              titulo="Mes a mes" resumen={`${bs(data.cobros.reduce((s, c) => s + c.monto, 0))} en los últimos 12 meses`} formato={bs}
              datos={data.cobros.map((c) => { const nombre = mesDelAnio(mediodia(c.desde)); return { clave: c.desde, etiqueta: nombre.slice(0, 3), detalle: `${nombre}, ${cuantas(c.pagos, "pago")}`, valor: c.monto }; })}
            />
          ) : <div className="hueso min-h-[17.9rem]" />}
        </section>

        <section className="panel flex flex-col overflow-clip lg:col-span-5" aria-labelledby="por-cobrar">
          <h2 id="por-cobrar" className="border-b border-linea px-5 py-4 text-lg font-bold">Por cobrar</h2>
          {!deudoras ? <Huesos filas={3} /> : deudoras.length === 0 ? (
            <Vacio className="my-auto" icono={<SealCheckIcon size={40} aria-hidden />} titulo="Nadie te debe">Cuando a una tienda se le acabe el plan o los días gratis, aparecerá aquí unos días antes.</Vacio>
          ) : (
            <ul className="divide-y divide-linea">
              {deudoras.map((e) => (
                <Fila key={e.id} alAbrir={() => abrir(e.id)} titulo={e.nombre} detalle={cuando(e.suscripcion)}>
                  <span className="shrink-0 text-right text-sm text-tinta-2">{e.plan.nombre}</span>
                  <CaretRightIcon size={18} className="shrink-0 text-tinta-2" aria-hidden />
                </Fila>
              ))}
            </ul>
          )}
        </section>

        <Registros registros={data?.registros} />

        <section className="panel overflow-clip lg:col-span-6" aria-labelledby="ultimos">
          <h2 id="ultimos" className="border-b border-linea px-5 py-4 text-lg font-bold">Últimos pagos</h2>
          {!data ? <Huesos filas={4} /> : data.ultimosPagos.length === 0 ? (
            <Vacio icono={<ReceiptIcon size={40} aria-hidden />} titulo="Todavía no hay pagos">Cuando actives una tienda, su pago aparece aquí.</Vacio>
          ) : (
            <ul className="divide-y divide-linea">
              {data.ultimosPagos.map((p) => (
                <Fila key={p.id} alAbrir={p.empresaId ? () => abrir(p.empresaId!) : undefined} titulo={p.tienda} detalle={`${p.plan}, ${tiempo(p.meses)}`}>
                  <span className="shrink-0 text-right"><span className="block text-base font-bold tabular-nums">{bs(p.monto)}</span><span className="block text-sm text-tinta-2">{fechaCorta(p.fecha)}</span></span>
                </Fila>
              ))}
            </ul>
          )}
        </section>

        <section className="panel lg:col-span-12" aria-labelledby="tiendas">
          <h2 id="tiendas" className="border-b border-linea px-5 py-4 text-lg font-bold">Tiendas</h2>
          {!data ? <Huesos filas={3} /> : (
            <div className="grid grid-cols-1 divide-linea max-lg:divide-y lg:grid-cols-3 lg:divide-x [&>*]:p-5">
              <div>
                <h3 className="mb-2 font-semibold">Cómo están</h3>
                <ul className="-mx-2">
                  {(Object.keys(NOMBRE_ESTADO_TIENDA) as EstadoTienda[]).filter((s) => data.tiendas[s]).map((s) => (
                    <li key={s}><Link href={`/super-admin/tiendas?estado=${s}`} transitionTypes={["abajo"]} className="flex min-h-10 items-center justify-between gap-3 rounded-control px-2 transition-colors duration-150 hover:bg-superficie-2"><InsigniaTienda estado={s} /><span className="font-semibold tabular-nums">{numero(data.tiendas[s])}</span></Link></li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-3 font-semibold">Qué plan tienen</h3>
                <ul className="space-y-3">
                  {data.planes.filter((p) => p.tiendas).map((p) => (
                    <li key={p.id}>
                      <div className="mb-1 flex justify-between gap-3 text-sm"><span className="font-semibold">{p.nombre}</span><span className="text-tinta-2 tabular-nums">{cuantas(p.tiendas, "tienda")}</span></div>
                      <div aria-hidden className="h-4 overflow-clip rounded-sm bg-superficie-2"><span className="tira relative block h-full bg-cinta" style={{ "--falta": `${100 - (p.tiendas / mayor) * 100}%` } as React.CSSProperties}><span className="marcas absolute inset-x-0 bottom-0 h-2" /></span></div>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-3 font-semibold">En total</h3>
                <dl className="grid grid-cols-[1fr_auto] gap-y-2">
                  {([["Personal de las tiendas", data.personal], ["Clientes", data.clientes], ["Prendas por vender", data.prendas]] as const).map(([texto, n]) => <div key={texto} className="contents"><dt className="text-tinta-2">{texto}</dt><dd className="text-right font-semibold tabular-nums">{numero(n)}</dd></div>)}
                </dl>
              </div>
            </div>
          )}
        </section>
      </div>
      <FichaTienda empresas={empresas} abierta={abierta} planes={planes} alCambiar={setAbierta} />
    </Pagina>
  );
}
