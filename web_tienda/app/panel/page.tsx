"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { BarcodeIcon, CaretRightIcon, ChartBarIcon, CheckCircleIcon, CoatHangerIcon, FileArrowDownIcon, ReceiptIcon, StorefrontIcon, TableIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Medida } from "@/components/cinta/medida";
import { Rodante } from "@/components/cinta/rodante";
import { type Barra, Barras } from "@/components/graficos/barras";
import { CintaDelDia } from "@/components/graficos/dia";
import { EstadoInventario } from "@/components/graficos/inventario";
import { usePanel } from "@/components/panel/contexto";
import { CajonVenta } from "@/components/panel/detalle-venta";
import { ListaVentas } from "@/components/panel/lista-ventas";
import { Pagina } from "@/components/panel/marco";
import { useMiPlan } from "@/components/panel/plan";
import { BotonEnlace, BotonIcono, claseBoton } from "@/components/ui/boton";
import { Segmentado } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { claseOpcion, Menu, Opcion, SeparadorMenu } from "@/components/ui/menu";
import { api, consulta, mensajeDe } from "@/lib/api";
import { bs, cuantas, diaMes, fechaLarga, mediodia, mesDelAnio, numero, saludo, sumaDe } from "@/lib/formato";
import { PERIODOS as RANGOS, rangoDe } from "@/lib/periodos";
import type { CajaDelDia, MiPlan, Reporte, ResumenInicio, Tramo, Venta } from "@/lib/tipos";

type Periodo = "diario" | "semanal" | "mensual" | "anual";
const PERIODOS: { valor: Periodo; texto: string; tramos: string }[] = [
  { valor: "diario", texto: "Días", tramos: "los últimos 14 días" },
  { valor: "semanal", texto: "Semanas", tramos: "las últimas 8 semanas" },
  { valor: "mensual", texto: "Meses", tramos: "los últimos 12 meses" },
  { valor: "anual", texto: "Años", tramos: "los últimos 5 años" },
];

const ETIQUETA: Record<Periodo, (dia: string) => [string, string]> = {
  diario: (d) => [String(Number(d.slice(8))), fechaLarga(mediodia(d))],
  semanal: (d) => [diaMes(mediodia(d)).replace(".", ""), `Semana del ${diaMes(mediodia(d))}`],
  mensual: (d) => [mesDelAnio(mediodia(d)).slice(0, 3), mesDelAnio(mediodia(d))],
  anual: (d) => [d.slice(0, 4), d.slice(0, 4)],
};

export default function Inicio() {
  const { perfil, tienda, esDueno, alDia, puedeEditar, sucursalId, nombreSucursal } = usePanel();
  const empleado = perfil.rol === "EMPLEADO";
  const { data, error, mutate } = useSWR<ResumenInicio>(`/panel/dashboard/resumen${consulta({ sucursalId })}`, { refreshInterval: 60_000 });
  const { data: plan } = useMiPlan();
  const recienCreada = esDueno && data?.inventario.total === 0 && data.totales.ventas === 0;
  // Quien cambió de sucursal hoy ve juntas las ventas de las dos
  const enVarias = new Set(data?.hoy.ventas.map((v) => v.sucursalId)).size > 1;
  const [venta, setVenta] = useState<Venta | null>(null);

  return (
    <Pagina
      titulo={<span suppressHydrationWarning>{saludo()}, {perfil.nombreCompleto.split(" ")[0]}</span>}
      acciones={
        <>
          {!empleado && <MenuReporte sucursalId={sucursalId} />}
          {alDia && <BotonEnlace href="/panel/vender" transitionTypes={["abajo"]} className="max-lg:hidden" variante="primario" icono={<BarcodeIcon size={20} aria-hidden />}>Vender</BotonEnlace>}
        </>
      }
    >
      {error && !data ? <div className="panel"><ErrorCarga error={error} reintentar={() => void mutate()} /></div> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="panel overflow-clip lg:col-span-12" aria-labelledby="hoy">
            <div className="flex flex-wrap items-start justify-between gap-x-12 gap-y-4 px-5 pt-5 sm:px-8 sm:pt-7">
              <div className="min-w-0">
                <h2 id="hoy" className="font-semibold text-tinta-2">{empleado ? "Lo que vendiste hoy" : `Vendido hoy${nombreSucursal ? ` en ${nombreSucursal}` : ""}`}</h2>
                {data ? (
                  <>
                    <p className="mt-1 -ml-1 text-[clamp(2.75rem,6vw,4.5rem)] leading-none font-extrabold tracking-[-0.04em] [font-stretch:125%]"><Rodante texto={bs(data.hoy.ingresos)} /></p>
                    <p className="mt-2 text-tinta-2">{data.hoy.transacciones ? `${cuantas(data.hoy.transacciones, "venta")}, ${cuantas(data.hoy.prendas, "prenda")}` : alDia ? "Todavía no hay ventas. La primera se clava en la cinta apenas cobres." : "Hoy no hubo ventas."}</p>
                  </>
                ) : (
                  <>
                    <div className="hueso mt-1 h-[1em] w-[4.6em] max-w-full text-[clamp(2.75rem,6vw,4.5rem)]" />
                    <div className="hueso mt-2 h-[1lh] w-40" />
                  </>
                )}
              </div>
              {!recienCreada && <EnCaja sucursalId={sucursalId} />}
            </div>
            <CintaDelDia ventas={data?.hoy.ventas ?? []} alAbrir={setVenta} />
          </section>

          {recienCreada ? <PrimerosPasos plan={plan} /> : <Graficos sucursalId={sucursalId} />}

          <section className="panel p-5 lg:col-span-4" aria-labelledby="inventario">
            <h2 id="inventario" className="font-semibold">Inventario</h2>
            {data ? (
              <>
                <p className="mb-4 text-sm text-tinta-2">{bs(data.inventario.valor)} en prendas por vender</p>
                {data.inventario.total > 0 ? <EstadoInventario conteos={data.inventario} /> : <Vacio className="px-0 py-6" titulo="Aún no hay prendas" accion={puedeEditar && <BotonEnlace href="/panel/inventario" variante="primario">Agregar la primera</BotonEnlace>} />}
              </>
            ) : (
              <>
                <div className="hueso mb-4 h-[1lh] w-48 max-w-full text-sm" />
                <div className="hueso h-7" />
                <div className="mt-3">
                  {["w-24", "w-20", "w-16"].map((ancho) => <div key={ancho} className="flex h-9 items-center justify-between tactil:h-11"><div className={`hueso h-4 ${ancho}`} /><div className="hueso h-4 w-9" /></div>)}
                </div>
              </>
            )}
            {esDueno && !plan && (
              <div className="mt-5 border-t border-linea pt-5">
                <div className="hueso mb-3 h-[1lh] w-36" />
                <div className="space-y-4">
                  {["w-16", "w-20", "w-14"].map((ancho) => <div key={ancho}><div className={`hueso mb-1.5 h-[1lh] text-sm ${ancho}`} /><div className="hueso h-5" /></div>)}
                </div>
              </div>
            )}
            {plan && (
              <div className="mt-5 border-t border-linea pt-5">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">{plan.plan.nombre}</h3>
                  <Link href="/panel/suscripcion" transitionTypes={["abajo"]} className="enlace text-sm font-semibold">Ver mi plan</Link>
                </div>
                <div className="space-y-4">
                  <Medida etiqueta="Prendas" valor={plan.uso.prendas} limite={plan.limites.prendas} />
                  <Medida etiqueta="Sucursales" valor={plan.uso.sucursales} limite={plan.limites.sucursales} />
                  <Medida etiqueta="Personal" valor={plan.uso.empleados} limite={plan.limites.empleados} />
                </div>
              </div>
            )}
          </section>

          <section className="panel overflow-clip lg:col-span-12" aria-labelledby="ventas">
            <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
              <h2 id="ventas" className="font-semibold">{empleado ? "Tus ventas de hoy" : "Ventas de hoy"}</h2>
              <Link href="/panel/ventas" transitionTypes={["abajo"]} className="enlace text-sm font-semibold">Ver todas</Link>
            </div>
            {!data ? <Huesos filas={4} /> : data.hoy.ventas.length === 0 ? (
              <Vacio className="py-10" icono={<ReceiptIcon size={36} aria-hidden />} titulo="Sin ventas por ahora">Cada venta aparece aquí con su comprobante, listo para imprimir.</Vacio>
            ) : <div className="border-t border-linea"><ListaVentas ventas={data.hoy.ventas.slice(0, 12)} conVendedor={!empleado} conSucursal={enVarias || (esDueno && !sucursalId)} alAbrir={setVenta} /></div>}
          </section>
        </div>
      )}
      <CajonVenta venta={venta} tienda={tienda} alCerrar={() => setVenta(null)} />
    </Pagina>
  );
}

/** El efectivo que tiene que haber ahora, con el cambio que se dejó y lo que se gastó. */
function EnCaja({ sucursalId }: { sucursalId: string }) {
  const { data } = useSWR<CajaDelDia>(`/panel/caja${consulta({ sucursalId })}`, { refreshInterval: 60_000 });
  const [cambio, gastado, queda] = (["cambio", "gastado", "queda"] as const).map((que) => sumaDe((data?.cajas ?? []).map((c) => c[que])));
  return (
    <section aria-labelledby="en-caja" className="max-lg:w-full max-lg:border-t max-lg:border-linea max-lg:pt-4 lg:text-right">
      <div className="flex items-baseline justify-between gap-4 lg:justify-end">
        <h2 id="en-caja" className="font-semibold text-tinta-2">En caja{(data?.cajas.length ?? 0) > 1 && ", entre todas"}</h2>
        <Link href="/panel/caja" transitionTypes={["abajo"]} className="enlace text-sm font-semibold">Ver caja</Link>
      </div>
      {data ? (
        <>
          <p className="mt-1 text-3xl leading-none font-extrabold tracking-[-0.03em] [font-stretch:115%]"><Rodante texto={bs(queda)} /></p>
          <p className="mt-1.5 text-sm text-tinta-2">{[cambio && `${bs(cambio)} de cambio`, gastado && `${bs(gastado)} en gastos`].filter(Boolean).join(", ") || "Sin cambio ni gastos hoy"}</p>
        </>
      ) : <><div className="hueso mt-1 h-9 w-32 lg:ml-auto" /><div className="hueso mt-1.5 h-[1lh] w-48 text-sm lg:ml-auto" /></>}
    </section>
  );
}

/** Lo que conviene hacer en una tienda recién creada. Ocupa el lugar de los gráficos hasta que haya qué graficar. */
function PrimerosPasos({ plan }: { plan: MiPlan | undefined }) {
  const { sucursales } = usePanel();
  const pasos = [
    { href: "/panel/inventario", Icono: CoatHangerIcon, titulo: "Agrega tus prendas", detalle: "Una por una con su foto, o todas juntas desde un Excel.", listo: false },
    { href: "/panel/sucursales", Icono: StorefrontIcon, titulo: "Completa tu sucursal", detalle: "Pon la dirección y el horario: salen en tus comprobantes y en tu catálogo.", listo: !!sucursales[0]?.direccion },
    { href: "/panel/personal", Icono: UsersThreeIcon, titulo: "Suma a tu equipo", detalle: "Cada persona entra con su cuenta y sabes quién hizo cada venta.", listo: !!plan?.uso.empleados },
  ];
  return (
    <section className="panel flex flex-col overflow-clip lg:col-span-8" aria-labelledby="pasos">
      <div className="px-5 pt-5 pb-3">
        <h2 id="pasos" className="font-semibold">Deja lista tu tienda</h2>
        <p className="text-sm text-tinta-2">Hazlo en el orden que quieras. Tus ventas aparecerán aquí en cuanto cobres la primera.</p>
      </div>
      <ul className="flex flex-1 flex-col divide-y divide-linea border-t border-linea">
        {pasos.map(({ href, Icono, titulo, detalle, listo }) => (
          <li key={href} className="flex flex-1">
            <Link href={href} transitionTypes={["abajo"]} className="flex w-full items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-superficie-2 focus-visible:-outline-offset-2">
              <Icono size={28} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">{titulo}</span>
                <span className="block text-sm text-tinta-2">{detalle}</span>
              </span>
              {listo ? <CheckCircleIcon size={24} weight="fill" className="shrink-0 text-exito" aria-label="Listo" /> : <CaretRightIcon size={18} className="shrink-0 text-tinta-2" aria-hidden />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Graficos({ sucursalId }: { sucursalId: string }) {
  const [periodo, setPeriodo] = useState<Periodo>("diario");
  const [tabla, setTabla] = useState(false);
  const { data, error, isValidating, mutate } = useSWR<Tramo[]>(`/panel/dashboard/series${consulta({ periodo, sucursalId })}`);
  // Al cambiar de periodo se conserva el gráfico anterior hasta que llega el nuevo, con SUS etiquetas
  const de: Periodo = data ? ({ 14: "diario", 8: "semanal", 12: "mensual", 5: "anual" } as Record<number, Periodo>)[data.length] : periodo;
  const barras = (campo: "ingresos" | "prendas"): Barra[] =>
    (data ?? []).map((t) => { const [etiqueta, detalle] = ETIQUETA[de](t.desde); return { clave: t.desde, etiqueta, detalle, valor: t[campo] }; });
  const total = (campo: "ingresos" | "prendas") => (data ?? []).reduce((s, t) => s + t[campo], 0);
  const tramos = PERIODOS.find((p) => p.valor === de)!.tramos;

  return (
    <section className="panel flex flex-col p-5 lg:col-span-8" aria-label="Evolución de las ventas">
      <div className="mb-5 flex items-center justify-between gap-2">
        <Segmentado etiqueta="Agrupar por" etiquetaOculta className="max-sm:flex-1" valor={periodo} alCambiar={setPeriodo} opciones={PERIODOS} />
        <BotonIcono etiqueta={tabla ? "Ver como gráfico" : "Ver como tabla"} aria-pressed={tabla} onClick={() => setTabla(!tabla)}>{tabla ? <ChartBarIcon size={20} aria-hidden /> : <TableIcon size={20} aria-hidden />}</BotonIcono>
      </div>
      {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : (
        <div className="grid flex-1 grid-cols-1 gap-x-8 gap-y-9 xl:grid-cols-2">
          {data ? (
            <>
              <Barras titulo="Ingresos" resumen={`${bs(total("ingresos"))} en ${tramos}`} datos={barras("ingresos")} formato={bs} cargando={isValidating && de !== periodo} enTabla={tabla} />
              <Barras titulo="Prendas vendidas" resumen={`${numero(total("prendas"))} en ${tramos}`} datos={barras("prendas")} formato={numero} cargando={isValidating && de !== periodo} enTabla={tabla} />
            </>
          ) : [0, 1].map((i) => <div key={i} className="hueso min-h-[17.9rem]" />)}
        </div>
      )}
    </section>
  );
}

function MenuReporte({ sucursalId }: { sucursalId: string }) {
  const bajar = (desde?: string, hasta?: string) =>
    toast.promise(
      api<Reporte>(`/panel/dashboard/reporte${consulta({ desde, hasta, sucursalId })}`).then(async (r) => (await import("@/lib/pdf")).pdfReporte(r)),
      { loading: "Preparando el PDF…", success: "Reporte descargado", error: (e) => mensajeDe(e) },
    );
  return (
    <Menu claseBoton={claseBoton()} boton={<><FileArrowDownIcon size={18} aria-hidden />Reporte PDF</>} className="w-60">
      {RANGOS.map(({ valor, frase }) => {
        const { desde, hasta } = rangoDe(valor);
        return (
          <Opcion key={valor} onClick={() => bajar(desde, hasta)}>
            <span className="first-letter:uppercase">{valor === "todo" ? "todo el historial" : frase}</span>
            {desde && desde !== hasta && <span className="ml-auto font-normal text-tinta-2">desde {diaMes(mediodia(desde))}</span>}
          </Opcion>
        );
      })}
      <SeparadorMenu />
      <Link href="/panel/ventas?periodo=rango" className={claseOpcion()}>Elegir fechas</Link>
    </Menu>
  );
}
