"use client";

import { useState } from "react";
import { Entrada, Selector } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { fechaCompleta, hoy, mediodia, sumarDias } from "@/lib/formato";
import type { useEnvio } from "@/lib/ganchos";
import { noEntra, pagadaHasta } from "@/lib/planes";
import type { EmpresaAdmin, PlanAdmin } from "@/lib/tipos";

/** Hasta cuándo es gratis: `null` es para siempre. */
export interface DatosGratis { planId: string; hasta: string | null }

const TIEMPOS = [{ valor: "", texto: "Para siempre" }, { valor: "1", texto: "1 mes" }, { valor: "3", texto: "3 meses" }, { valor: "12", texto: "1 año" }, { valor: "fecha", texto: "Hasta una fecha" }];

/** Con qué plan y por cuánto tiempo no paga una tienda. Sirve para una que ya existe y para una que se regala. */
export function useGratis(planes: PlanAdmin[], empresa?: EmpresaAdmin) {
  const [elegido, setPlanId] = useState(empresa?.plan.id ?? "");
  const [tiempo, setTiempo] = useState("");
  const [fecha, setFecha] = useState("");
  const plan = planes.find((p) => p.id === elegido) ?? planes.find((p) => p.visible) ?? planes[0];
  // Lo que ya tiene pagado o gratis no se pierde: los meses se suman
  const hasta = !tiempo ? null : tiempo === "fecha" ? fecha : pagadaHasta(empresa?.suscripcion ?? { situacion: "SIN_ACTIVAR", alDia: false, venceEl: null, cortaEl: null, quedan: null }, Number(tiempo));
  return { plan, tiempo, fecha, hasta, setPlanId, setTiempo, setFecha };
}

export function CamposGratis({ planes, empresa, gratis: { plan, tiempo, fecha, hasta, setPlanId, setTiempo, setFecha }, envio: { errores, corregir } }: {
  planes: PlanAdmin[];
  empresa?: EmpresaAdmin;
  gratis: ReturnType<typeof useGratis>;
  envio: Pick<ReturnType<typeof useEnvio>, "errores" | "corregir">;
}) {
  const apretado = empresa && plan && noEntra(plan, empresa.tiene);
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Selector etiqueta="Plan" value={plan?.id} alCambiar={setPlanId} error={errores.planId} opciones={planes.map((p) => ({ valor: p.id, texto: p.visible ? p.nombre : `${p.nombre} (ya no se ofrece)` }))} />
        <Selector etiqueta="Gratis por" value={tiempo} alCambiar={(t) => { setTiempo(t); corregir("hasta"); }} error={tiempo === "fecha" ? undefined : errores.hasta} opciones={TIEMPOS} />
      </div>
      {tiempo === "fecha" && <Entrada etiqueta="Último día gratis" type="date" className="sm:max-w-56" min={sumarDias(hoy(), 1)} max={sumarDias(hoy(), 1830)} value={fecha} alCambiar={(f) => { setFecha(f); corregir("hasta"); }} error={errores.hasta} />}
      <p className="border-t border-linea pt-4">
        {hasta === null ? <><b>No vence ni paga.</b> Usa todo lo que trae {plan?.nombre}. Puedes quitarle lo gratis cuando quieras.</> : hasta ? <>Es gratis hasta el <b>{fechaCompleta(mediodia(hasta))}</b>. Después tiene que pagar para seguir.</> : "Elige hasta qué día es gratis."}
      </p>
      {apretado && <Nota tono="aviso">{apretado} No pierde nada, pero no podrá agregar más hasta quedar dentro del límite.</Nota>}
    </>
  );
}

/** Dejar gratis una tienda que ya existe. */
export function FormGratis({ empresa, planes, envio, alEnviar }: { empresa: EmpresaAdmin; planes: PlanAdmin[]; envio: Pick<ReturnType<typeof useEnvio>, "errores" | "marcar" | "corregir">; alEnviar: (d: DatosGratis) => void }) {
  const gratis = useGratis(planes, empresa);
  function enviar() {
    if (gratis.hasta === "") return envio.marcar({ hasta: "Elige una fecha" });
    alEnviar({ planId: gratis.plan!.id, hasta: gratis.hasta });
  }
  return (
    <form id="gratis" noValidate className="space-y-5" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      {envio.errores.general && <Nota tono="peligro">{envio.errores.general}</Nota>}
      <CamposGratis planes={planes} empresa={empresa} gratis={gratis} envio={envio} />
      {empresa.estado !== "ACTIVO" && <Nota tono="aviso">Está suspendida: también recupera el acceso.</Nota>}
    </form>
  );
}
