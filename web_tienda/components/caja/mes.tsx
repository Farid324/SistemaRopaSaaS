"use client";

import useSWR from "swr";
import { CaretLeftIcon, CaretRightIcon, DownloadSimpleIcon } from "@phosphor-icons/react";
import { CintaDeMonto } from "@/components/graficos/cinta-monto";
import { usePanel } from "@/components/panel/contexto";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { ErrorCarga, Huesos } from "@/components/ui/estados";
import { consulta } from "@/lib/api";
import { descargarCsv, paraArchivo } from "@/lib/archivos";
import { bs, cuantas, diaSemana, fechaCorta, hoy, mediodia, mesDelAnio, nombreMes, sumarMeses, sumaDe, unir } from "@/lib/formato";
import type { CajaDelMes, Gasto } from "@/lib/tipos";

/** En qué se fue el dinero: los cuatro motivos que más suman y el resto junto. "almuerzo" y "Almuerzo" son lo mismo. */
function porMotivo(gastos: Gasto[]) {
  const grupos = new Map<string, { nombre: string; veces: number; monto: number }>();
  for (const g of gastos) {
    const clave = g.motivo.trim().toLowerCase();
    const suyo = grupos.get(clave);
    if (suyo) { suyo.veces++; suyo.monto = sumaDe([suyo.monto, g.monto]); } else grupos.set(clave, { nombre: g.motivo, veces: 1, monto: g.monto });
  }
  const todos = [...grupos.values()].sort((a, b) => b.monto - a.monto);
  if (todos.length <= 5) return todos;
  const resto = todos.slice(4);
  return [...todos.slice(0, 4), { nombre: "Lo demás", veces: resto.reduce((s, x) => s + x.veces, 0), monto: sumaDe(resto.map((x) => x.monto)) }];
}

/** El mes de un día. Cambiar de día dentro del mismo mes no lo vuelve a pedir. */
function useMes(dia: string) {
  const { sucursalId } = usePanel();
  const mes = dia.slice(0, 7);
  const r = useSWR<CajaDelMes>(`/panel/caja/mes${consulta({ dia: `${mes}-01`, sucursalId })}`);
  return { ...r, mes, llegando: !!r.data && r.data.desde.slice(0, 7) !== mes };
}

/** Cuánto se gastó en el mes y en qué. Solo para quienes administran. */
export function GastosDelMes({ dia, alIr }: { dia: string; alIr: (dia: string) => void }) {
  const { tienda, nombreSucursal } = usePanel();
  const { data, error, mutate, mes, llegando } = useMes(dia);
  const siguiente = sumarMeses(dia, 1);
  const motivos = porMotivo(data?.gastos ?? []);
  const mayor = Math.max(0, ...motivos.map((m) => m.monto));

  const bajar = () =>
    descargarCsv(
      `gastos-${paraArchivo([tienda, nombreSucursal].filter(Boolean).join(" "))}-${mes}`, ["Fecha", "Motivo", "Monto", "Factura o recibo", "Sucursal", "Anotó"],
      data!.gastos.map((g) => [fechaCorta(mediodia(g.dia)), g.motivo, g.monto, g.factura, g.sucursal.nombre, g.usuario.nombreCompleto]),
    );

  return (
    <section className="panel pb-5" aria-labelledby="mes">
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <h2 id="mes" className="font-semibold">Gastos de {mesDelAnio(mediodia(dia))}</h2>
        <div className="-mr-2 flex shrink-0">
          <BotonIcono etiqueta="Mes anterior" onClick={() => alIr(sumarMeses(dia, -1))}><CaretLeftIcon size={18} weight="bold" aria-hidden /></BotonIcono>
          <BotonIcono etiqueta="Mes siguiente" disabled={mes === hoy().slice(0, 7)} onClick={() => alIr(siguiente < hoy() ? siguiente : hoy())}><CaretRightIcon size={18} weight="bold" aria-hidden /></BotonIcono>
        </div>
      </div>
      {error && !data ? <ErrorCarga className="py-10" error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={5} /> : (
        <div className={unir("px-5 transition-opacity duration-200", llegando && "opacity-60")}>
          <p className="text-3xl font-extrabold tracking-[-0.03em] tabular-nums [font-stretch:112%]">{bs(data.gastado)}</p>
          {motivos.length === 0 ? <p className="mt-1 text-tinta-2">Nadie anotó gastos ese mes.</p> : (
            <>
              <ul className="mt-4 space-y-3">
                {motivos.map((m, i) => (
                  <li key={m.nombre}>
                    <p className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate font-semibold">{m.nombre}</span><span className="shrink-0 text-tinta-2">{cuantas(m.veces, "vez", "veces")}</span></p>
                    <CintaDeMonto monto={m.monto} mayor={mayor} turno={i} />
                  </li>
                ))}
              </ul>
              <Boton tamano="chico" className="mt-5" icono={<DownloadSimpleIcon size={17} aria-hidden />} onClick={bajar}>Descargar gastos en CSV</Boton>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** Cada día del mes en que entró efectivo o se gastó algo. Al tocar uno se abre su caja. */
export function DiasDelMes({ dia, alIr }: { dia: string; alIr: (dia: string) => void }) {
  const { data, llegando } = useMes(dia);
  if (!data?.dias.length) return null; // si falla o tarda, ya lo dice el resumen del mes
  const monto = (n: number) => <td className={unir("num", !n && "text-tinta-2")}>{bs(n)}</td>;
  return (
    <section className={unir("panel overflow-clip transition-opacity duration-200", llegando && "opacity-60")} aria-labelledby="dias">
      <h2 id="dias" className="px-5 pt-4 pb-1 font-semibold">Los días de {nombreMes(mediodia(data.desde))}</h2>
      <table className="tabla">
        <thead><tr><th scope="col">Día</th><th scope="col" className="num">Ventas en efectivo</th><th scope="col" className="num">Gastos</th></tr></thead>
        <tbody>
          {data.dias.map((d) => (
            <tr key={d.dia} data-abre="" data-elegida={d.dia === dia ? "" : undefined} onClick={() => alIr(d.dia)}>
              <td><button type="button" aria-current={d.dia === dia ? "date" : undefined} className="font-semibold first-letter:uppercase tactil:min-h-9">{diaSemana(mediodia(d.dia))}</button></td>
              {monto(d.efectivo)}{monto(d.gastado)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
