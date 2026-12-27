"use client";

import { useState } from "react";
import { Entrada, Segmentado, Selector } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { aNumero, bs, cuantas, fechaCompleta, mediodia, paraCampo } from "@/lib/formato";
import type { useEnvio } from "@/lib/ganchos";
import { noEntra, pagadaHasta, precioDe } from "@/lib/planes";
import type { EmpresaAdmin, PlanAdmin } from "@/lib/tipos";

export interface DatosPago { planId: string; meses: number; monto: number; nota?: string }

const TIEMPOS = [{ valor: "1", texto: "1 mes" }, { valor: "3", texto: "3 meses" }, { valor: "12", texto: "1 año" }, { valor: "", texto: "Otro" }];

/** Activar una tienda con un pago que ya llegó. Parte de lo que avisó la tienda; si no avisó, del precio de su plan. */
export function FormPago({ empresa: e, planes, envio: { errores, marcar, corregir }, alEnviar }: {
  empresa: EmpresaAdmin;
  planes: PlanAdmin[];
  envio: Pick<ReturnType<typeof useEnvio>, "errores" | "marcar" | "corregir">;
  alEnviar: (d: DatosPago) => void;
}) {
  const [planId, setPlanId] = useState(e.aviso?.planId ?? e.plan.id);
  const [tiempo, setTiempo] = useState(String(e.aviso?.meses ?? 1));
  const [otro, setOtro] = useState("2");
  const [escrito, setEscrito] = useState(e.aviso ? paraCampo(e.aviso.monto) : null); // null: el precio del plan
  const [nota, setNota] = useState("");

  const plan = planes.find((p) => p.id === planId)!;
  const meses = Number(tiempo || otro);
  const precio = plan.precios.find((p) => p.meses === meses)?.final ?? (precioDe(plan, 1)?.final ?? 0) * meses;
  const monto = escrito ?? paraCampo(precio);
  const { situacion, quedan } = e.suscripcion;
  const apretado = noEntra(plan, e.tiene);

  function enviar() {
    const f: Record<string, string> = {};
    if (!(meses >= 1 && meses <= 24)) f.meses = "De 1 a 24 meses";
    if (!(aNumero(monto) >= 0)) f.monto = "Escribe cuánto pagó";
    if (Object.keys(f).length) return marcar(f);
    alEnviar({ planId, meses, monto: aNumero(monto), nota: nota.trim() || undefined });
  }

  return (
    <form id="pago" noValidate className="space-y-5" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
      {e.aviso && !e.aviso.noLlego && <Nota>Esto es lo que dice que pagó. Compáralo con el comprobante y corrígelo si hace falta.</Nota>}
      <Selector
        etiqueta="Plan" value={planId} alCambiar={(id) => { setPlanId(id); setEscrito(null); }} error={errores.planId}
        opciones={planes.filter((p) => p.precios.length || p.id === e.plan.id).map((p) => ({ valor: p.id, texto: `${p.nombre}${p.precios[0] ? ` (${bs(p.precios[0].final)} al mes)` : ""}` }))}
      />
      <div>
        <Segmentado etiqueta="Cuánto tiempo pagó" valor={tiempo} alCambiar={(t) => { setTiempo(t); setEscrito(null); corregir("meses"); }} opciones={TIEMPOS} />
        {!tiempo && <Entrada etiqueta="Meses" className="mt-3 w-28" inputMode="numeric" maxLength={2} value={otro} alCambiar={(t) => { setOtro(t.replace(/\D/g, "")); setEscrito(null); corregir("meses"); }} error={errores.meses} />}
      </div>
      <Entrada etiqueta="Cuánto pagó" className="max-w-48" antes="Bs" inputMode="decimal" value={monto} alCambiar={(t) => { setEscrito(t); corregir("monto"); }} error={errores.monto} />
      <Entrada etiqueta="Nota" opcional maxLength={200} value={nota} alCambiar={setNota} error={errores.nota} placeholder="Banco, número de comprobante…" ayuda="Solo la ves tú." />

      {meses >= 1 && meses <= 24 && <p className="border-t border-linea pt-4">Queda activa hasta el <b>{fechaCompleta(mediodia(pagadaHasta(e.suscripcion, meses)))}</b>. Al dueño le llega un recibo por correo.</p>}
      {situacion === "CORTESIA" && <Nota tono="aviso">Deja de ser gratis y empieza a pagar desde hoy.</Nota>}
      {plan.id !== e.plan.id && situacion === "ACTIVA" && !!quedan && <Nota tono="aviso">Le {quedan === 1 ? "queda" : "quedan"} {cuantas(quedan, "día")} ya pagados de {e.plan.nombre}: con este pago pasan a {plan.nombre}. Si no corresponde, corrige después la fecha en que vence.</Nota>}
      {apretado && <Nota tono="aviso">{apretado} No pierde nada, pero no podrá agregar más hasta quedar dentro del límite.</Nota>}
      {e.estado !== "ACTIVO" && <Nota tono="aviso">Está suspendida: también recupera el acceso.</Nota>}
    </form>
  );
}
