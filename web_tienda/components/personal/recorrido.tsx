"use client";

import { useState } from "react";
import useSWR from "swr";
import { CintaDeMonto } from "@/components/graficos/cinta-monto";
import { ErrorCarga } from "@/components/ui/estados";
import { bs, cuantas, fechaCorta, sumaDe } from "@/lib/formato";
import type { Recorrido as Datos } from "@/lib/tipos";

/** Lo que vendió alguien este mes, junto y por sucursal, y por dónde pasó. Al cambiar de sucursal no empieza de cero. */
export function Recorrido({ usuario, propio }: { usuario: string; /** Quien mira es esa persona. */ propio?: boolean }) {
  const { data, error, mutate } = useSWR<Datos>(`/panel/usuarios/${usuario}/recorrido`, { keepPreviousData: false });
  const [todos, setTodos] = useState(false);
  if (error && !data) return <ErrorCarga className="py-6" error={error} reintentar={() => void mutate()} />;
  if (!data) return <div role="status" aria-label="Cargando" className="space-y-2"><div className="hueso h-[1lh] w-40" /><div className="hueso h-7" /><div className="hueso h-[1lh] w-56" /></div>;

  const { mes, total, traslados } = data;
  const vendido = sumaDe(mes.map((s) => s.ingresos));
  return (
    <div className="space-y-4">
      <div>
        <p className="flex items-baseline justify-between gap-4">
          <span className="font-semibold">{propio ? "Vendiste" : "Vendió"} este mes</span>
          <span className="text-xl font-extrabold tabular-nums">{bs(vendido)}</span>
        </p>
        {mes.length > 1 && (
          <ul className="mt-2 space-y-2">
            {mes.map((s, i) => <li key={s.sucursalId}><p className="mb-1 text-sm">{s.sucursal}, {cuantas(s.ventas, "venta")}</p><CintaDeMonto monto={s.ingresos} mayor={mes[0].ingresos} turno={i} /></li>)}
          </ul>
        )}
        <p className="mt-2 text-sm text-tinta-2">{total.ventas ? `Desde que ${propio ? "empezaste" : "empezó"}, ${bs(total.ingresos)} en ${cuantas(total.ventas, "venta")}.` : `Todavía no ${propio ? "hiciste" : "hizo"} ninguna venta.`}</p>
      </div>
      {traslados.length > 0 && (
        <div>
          <p className="font-semibold">Cambios de sucursal</p>
          <ul className="mt-1 divide-y divide-linea text-sm">
            {traslados.slice(0, todos ? undefined : 3).map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-4 py-1.5">
                <span className="min-w-0">{t.de ? <>De {t.de} a <b className="font-semibold">{t.a}</b></> : <>Empezó en <b className="font-semibold">{t.a}</b></>}<span className="block text-tinta-2">Lo cambió {t.movidoPor}</span></span>
                <time dateTime={t.fecha} className="shrink-0 text-tinta-2">{fechaCorta(t.fecha)}</time>
              </li>
            ))}
          </ul>
          {!todos && traslados.length > 3 && <button type="button" className="enlace text-sm font-semibold" onClick={() => setTodos(true)}>Ver los {traslados.length}</button>}
        </div>
      )}
    </div>
  );
}
