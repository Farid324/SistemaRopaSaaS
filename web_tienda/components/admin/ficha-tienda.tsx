"use client";

import { useState } from "react";
import useSWR from "swr";
import { GiftIcon, HandWavingIcon, ReceiptIcon, TrashIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Medida } from "@/components/cinta/medida";
import { Vigencia } from "@/components/suscripcion/vigencia";
import { Boton, claseBoton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada, Interruptor, Selector } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { Huesos, Nota } from "@/components/ui/estados";
import { api, mensajeDe } from "@/lib/api";
import { whatsapp } from "@/lib/enlaces";
import { bs, cuantas, diaYMes, fechaCompleta, fechaCorta, hoy, mediodia, sumarDias, unir } from "@/lib/formato";
import { refrescarAdmin, useEnvio } from "@/lib/ganchos";
import { limiteDe, noEntra, porActivar, tiempo } from "@/lib/planes";
import type { EmpresaAdmin, PagoAdmin, PlanAdmin } from "@/lib/tipos";
import { type DatosPago, FormPago } from "./form-pago";
import { type DatosGratis, FormGratis } from "./gratis";
import { invitacion, MensajeListo } from "./mensaje";
import { cuandoAviso } from "./por-activar";

/** Qué tienda está abierta, y si se mira, se activa o se deja gratis. */
export interface Abierta { id: string; modo: "ver" | "activar" | "gratis" }

/** Mensaje listo para mandar al dueño: dice cómo va su plan. */
function recordatorio({ nombre, dueno, suscripcion: { situacion, venceEl } }: EmpresaAdmin): string {
  const dia = venceEl && diaYMes(mediodia(venceEl));
  const dicho = { PRUEBA: `Tus días gratis terminan el ${dia}.`, ACTIVA: `Tu plan está pagado hasta el ${dia}.`, GRACIA: `Tu plan venció el ${dia}.`, PAUSA: `Tu tienda está en pausa desde que terminó tu plan, el ${dia}.`, SIN_ACTIVAR: "Tu tienda está lista y se activa con tu primer pago.", CORTESIA: "Tu tienda es gratis: no vence y no tienes que pagar nada." }[situacion];
  return `Hola ${dueno?.nombreCompleto.split(" ")[0] ?? ""}, te escribo de Wearti por ${nombre}. ${dicho}`.trim();
}

/** Regalar días o corregir una fecha, sin registrar un pago. */
function Vencimiento({ empresa: e, ocupada, alGuardar }: { empresa: EmpresaAdmin; ocupada: boolean; alGuardar: (venceEl: string) => void }) {
  const { venceEl } = e.suscripcion;
  const [fecha, setFecha] = useState(venceEl ?? "");
  return (
    <form noValidate className="flex items-end gap-2" onSubmit={(ev) => { ev.preventDefault(); if (fecha) alGuardar(fecha); }}>
      <Entrada etiqueta={venceEl ? "Vence el" : "Darle días gratis hasta el"} type="date" className="flex-1" min={sumarDias(hoy(), -366)} max={sumarDias(hoy(), 1830)} value={fecha} alCambiar={setFecha} />
      <Boton type="submit" disabled={!fecha || fecha === venceEl || ocupada}>Cambiar fecha</Boton>
    </form>
  );
}

/** Todo sobre una tienda: cómo va con su plan, lo que pagó y lo que se puede decidir sobre ella. */
export function FichaTienda({ empresas, abierta, planes, alCambiar }: { empresas?: EmpresaAdmin[]; abierta: Abierta | null; planes: PlanAdmin[]; alCambiar: (a: Abierta | null) => void }) {
  const e = empresas?.find((x) => x.id === abierta?.id) ?? null;
  const modo = abierta?.modo ?? "ver";
  const confirmar = useConfirmar();
  const envio = useEnvio();
  const [ocupada, setOcupada] = useState(false);
  const [nueva, setNueva] = useState<{ id: string; clave: string } | null>(null); // la contraseña inicial recién creada
  const { data: pagos } = useSWR<PagoAdmin[]>(e && `/superadmin/empresas/${e.id}/pagos`, { keepPreviousData: false });
  const ir = (a: Abierta["modo"]) => { envio.marcar({}); if (e) alCambiar({ id: e.id, modo: a }); };
  const cerrar = () => { setNueva(null); envio.marcar({}); alCambiar(null); };

  async function hacer(tarea: () => Promise<unknown>, listo: string) {
    setOcupada(true);
    try {
      await tarea();
      refrescarAdmin();
      toast.success(listo);
      return true;
    } catch (error) {
      toast.error(mensajeDe(error));
      return false;
    } finally {
      setOcupada(false);
    }
  }
  async function registrar(d: DatosPago) {
    if (!e) return;
    const r = await envio.enviar(() => api<{ hasta: string }>(`/superadmin/empresas/${e.id}/pagos`, "POST", d));
    if (!r.ok) return;
    refrescarAdmin();
    ir("ver");
    toast.success(`${e.nombre} está activa hasta el ${fechaCompleta(mediodia(r.valor.hasta))}`);
  }
  async function noLlego() {
    if (!e?.aviso || !(await confirmar({ titulo: `¿No llegó el pago de ${bs(e.aviso.monto)}?`, detalle: `Le avisamos a ${e.nombre} que no lo encontramos, para que lo revise y vuelva a enviar el comprobante.`, accion: "Avisar que no llegó" }))) return;
    await hacer(() => api(`/superadmin/empresas/${e.id}/no-llego`, "POST"), `Le avisamos a ${e.nombre}`);
  }
  async function darGratis(g: DatosGratis) {
    if (!e || !(await envio.enviar(() => api(`/superadmin/empresas/${e.id}/gratis`, "PUT", g))).ok) return;
    refrescarAdmin();
    ir("ver");
    toast.success(g.hasta ? `${e.nombre} es gratis hasta el ${fechaCompleta(mediodia(g.hasta))}` : `${e.nombre} es gratis para siempre`);
  }
  async function quitarGratis() {
    if (!e || !(await confirmar({ titulo: `¿Quitarle lo gratis a ${e.nombre}?`, detalle: "Su plan vence hoy. Le quedan los días de espera para pagar antes de quedar en pausa.", accion: "Quitar lo gratis" }))) return;
    await hacer(() => api(`/superadmin/empresas/${e.id}/gratis`, "DELETE"), `${e.nombre} ya no es gratis`);
  }
  async function otraClave() {
    if (!e) return;
    await hacer(async () => setNueva({ id: e.id, ...(await api<{ clave: string }>(`/superadmin/empresas/${e.id}/clave`, "POST")) }), "Contraseña lista. La anterior ya no sirve");
  }
  async function anular(p: PagoAdmin) {
    if (!(await confirmar({ titulo: `¿Anular el pago de ${bs(p.monto)}?`, detalle: "La tienda vuelve al plan y a la fecha que tenía antes de ese pago. No le avisamos al dueño.", accion: "Anular pago", peligro: true }))) return;
    await hacer(() => api(`/superadmin/pagos/${p.id}`, "DELETE"), "Pago anulado");
  }
  async function cambiarPlan(id: string) {
    const nuevo = planes.find((p) => p.id === id);
    if (!e || !nuevo) return;
    const apretado = noEntra(nuevo, e.tiene);
    if (!(await confirmar({
      titulo: `¿Pasar ${e.nombre} a ${nuevo.nombre}?`, accion: "Cambiar plan",
      detalle: apretado ? `${apretado} No pierde nada, pero no podrá agregar más hasta quedar dentro del límite.` : "El cambio es inmediato. La fecha en que vence sigue igual y no se registra ningún pago.",
    }))) return;
    await hacer(() => api(`/superadmin/empresas/${e.id}/plan`, "PUT", { planId: id }), `${e.nombre} ahora tiene ${nuevo.nombre}`);
  }
  async function cambiarAcceso(si: boolean) {
    if (!e) return;
    if (!si && !(await confirmar({ titulo: `¿Suspender ${e.nombre}?`, detalle: "Nadie de su equipo podrá entrar y sus prendas dejan de verse en la web. No se borra nada: puedes reactivarla cuando quieras.", accion: "Suspender tienda", peligro: true }))) return;
    await hacer(() => api(`/superadmin/empresas/${e.id}/estado`, "PUT", { estado: si ? "ACTIVO" : "BLOQUEADO" }), si ? `${e.nombre} reactivada` : `${e.nombre} suspendida`);
  }
  async function darDeBaja() {
    if (!e || !(await confirmar({
      titulo: `¿Dar de baja ${e.nombre}?`, accion: "Borrar tienda", peligro: true, escribir: e.nombre,
      detalle: <>Se borran para siempre sus prendas, {cuantas(e.tiene.ventas, "venta")} y las cuentas de su equipo. Quien la creó se queda con su cuenta de cliente: si también quieres borrarla, hazlo desde Personas. Los pagos siguen en tus cuentas. Si solo quieres cortar el acceso, suspéndela.</>,
    }))) return;
    if (await hacer(() => api(`/superadmin/empresas/${e.id}/baja`, "POST", {}), `${e.nombre} dada de baja`)) cerrar();
  }

  const d = e?.dueno;
  const chat = e && whatsapp(d?.telefono, recordatorio(e));
  const primerNombre = d?.nombreCompleto.split(" ")[0] ?? "";
  const situacion = e?.suscripcion.situacion;
  const activar = situacion === "ACTIVA" || situacion === "GRACIA" ? "Renovar" : "Activar";
  return (
    <Cajon
      abierto={!!e} alCerrar={cerrar} titulo={e ? { ver: e.nombre, activar: `${activar} ${e.nombre}`, gratis: `Dar gratis ${e.nombre}` }[modo] : ""}
      descripcion={e && { ver: `Creada el ${fechaCorta(e.fechaRegistro)}`, activar: "Hazlo cuando el dinero ya esté en tu cuenta.", gratis: "No paga nada durante el tiempo que elijas. Le avisamos por correo." }[modo]}
      pie={e && (modo === "ver" ? (
        <>
          {situacion === "CORTESIA" ? <Boton disabled={ocupada} onClick={() => void quitarGratis()}>Quitar lo gratis</Boton> : <Boton icono={<GiftIcon size={18} aria-hidden />} disabled={ocupada} onClick={() => ir("gratis")}>Dar gratis</Boton>}
          <Boton variante="primario" disabled={ocupada} onClick={() => ir("activar")}>{activar} plan</Boton>
        </>
      ) : (
        <>
          <Boton onClick={() => ir("ver")}>Volver</Boton>
          <Boton type="submit" form={modo === "activar" ? "pago" : "gratis"} variante="primario" disabled={!planes.length} cargando={envio.enviando}>{modo === "activar" ? `${activar} tienda` : "Dar gratis"}</Boton>
        </>
      ))}
    >
      {e && (modo !== "ver" ? (!planes.length ? <Huesos filas={4} /> : modo === "activar" ? <FormPago empresa={e} planes={planes} envio={envio} alEnviar={(datos) => void registrar(datos)} /> : <FormGratis empresa={e} planes={planes} envio={envio} alEnviar={(g) => void darGratis(g)} />) : (
        <div className="space-y-6">
          <div className="-mt-5 overflow-x-clip pb-6"><Vigencia key={e.id} titulo={e.nombre} detalle={e.plan.nombre} suscripcion={e.suscripcion} suspendida={e.estado !== "ACTIVO"} className="mx-auto" /></div>

          {e.aviso && (
            <section className="rounded-control bg-superficie-2 p-4">
              <h3 className="flex items-center gap-2 font-bold"><ReceiptIcon size={18} className="shrink-0" aria-hidden />{porActivar(e) ? `Dice que ya pagó ${bs(e.aviso.monto)}` : `Su pago de ${bs(e.aviso.monto)} no llegó`}</h3>
              <p className="mt-1 text-sm text-tinta-2">{tiempo(e.aviso.meses)} de {e.aviso.plan}. {porActivar(e) ? `${cuandoAviso(e.aviso)}, ${e.aviso.quien}. Busca el comprobante en tu WhatsApp y actívala.` : "Ya le avisamos. Si vuelve a enviar el comprobante, aparece otra vez en “Por activar”."}</p>
              {porActivar(e) && <Boton tamano="chico" className="mt-3" disabled={ocupada} onClick={() => void noLlego()}>No llegó</Boton>}
            </section>
          )}
          {d?.sinEntrar && (
            <section>
              <h3 className="flex items-center gap-2 font-bold"><HandWavingIcon size={18} aria-hidden />{primerNombre} todavía no entró</h3>
              {nueva?.id === e.id ? (
                <><p className="mt-1 mb-3 text-tinta-2">Mándale este mensaje. La contraseña se muestra solo ahora.</p><MensajeListo telefono={d.telefono} texto={invitacion({ nombre: d.nombreCompleto, tienda: e.nombre, correo: d.correo, clave: nueva.clave })} /></>
              ) : (
                <><p className="mt-1 mb-3 text-tinta-2">Si perdió su contraseña inicial, crea otra y mándasela.</p><Boton tamano="chico" disabled={ocupada} onClick={() => void otraClave()}>Crear otra contraseña</Boton></>
              )}
            </section>
          )}

          {d ? (
            <section>
              <h3 className="mb-2 font-bold">Dueño principal</h3>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5">
                {([["Nombre", d.nombreCompleto], ["CI", d.ci], ["Correo", <a key="c" href={`mailto:${d.correo}`} className="enlace">{d.correo}</a>], ["Teléfono", d.telefono]] as const).map(([titulo, valor]) => valor && (
                  <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium break-words">{valor}</dd></div>
                ))}
              </dl>
              {chat && <a href={chat} target="_blank" rel="noreferrer" className={unir(claseBoton({ tamano: "chico" }), "mt-3")}><WhatsappLogoIcon size={18} aria-hidden />Escribir por WhatsApp</a>}
            </section>
          ) : <Nota tono="aviso">Esta tienda se quedó sin dueño principal.</Nota>}

          <section className="border-t border-linea pt-5">
            <h3 className="mb-1 font-bold">Pagos</h3>
            {!pagos ? <div className="hueso mt-3 h-11" /> : pagos.length === 0 ? <p className="text-tinta-2">Todavía no pagó ninguna vez.</p> : (
              <ul className="divide-y divide-linea">
                {pagos.map((p, i) => (
                  <li key={p.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{p.plan}, {tiempo(p.meses)}</p>
                      <p className="text-sm text-tinta-2">Pagó el {fechaCorta(p.fecha)}, cubre hasta el {fechaCorta(mediodia(p.hasta))}</p>
                      {p.nota && <p className="text-sm break-words text-tinta-2">“{p.nota}”</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold tabular-nums">{bs(p.monto)}</p>
                      {i === 0 && <button type="button" disabled={ocupada} onClick={() => void anular(p)} className="enlace text-sm text-peligro!">Anular</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4 border-t border-linea pt-5">
            <h3 className="font-bold">Lo que usa</h3>
            <Medida etiqueta="Prendas por vender" valor={e.tiene.prendas} limite={e.plan.limitePrendas} />
            <Medida etiqueta="Sucursales" valor={e.tiene.sucursales} limite={limiteDe(e.plan.limiteSucursal)} />
            <Medida etiqueta="Personal, sin contar al dueño" valor={e.tiene.empleados} limite={limiteDe(e.plan.limiteEmpleados)} />
            <p className="text-sm text-tinta-2">{cuantas(e.tiene.ventas, "venta registrada", "ventas registradas")} desde que empezó.</p>
          </section>

          <section className="space-y-5 border-t border-linea pt-5">
            <h3 className="font-bold">Su plan y su acceso</h3>
            <Selector etiqueta="Plan" value={e.plan.id} disabled={ocupada} alCambiar={(id) => void cambiarPlan(id)} opciones={planes.length ? planes.map((p) => ({ valor: p.id, texto: p.visible ? p.nombre : `${p.nombre} (ya no se ofrece)` })) : [{ valor: e.plan.id, texto: e.plan.nombre }]} />
            {e.suscripcion.situacion !== "CORTESIA" && <Vencimiento key={e.suscripcion.venceEl} empresa={e} ocupada={ocupada} alGuardar={(venceEl) => void hacer(() => api(`/superadmin/empresas/${e.id}/vence`, "PUT", { venceEl }), "Fecha cambiada")} />}
            <Interruptor etiqueta="Tienda activa" ayuda="Si la apagas, nadie de su equipo puede entrar. No se borra nada." disabled={ocupada} activo={e.estado === "ACTIVO"} alCambiar={(si) => void cambiarAcceso(si)} />
            <Boton variante="borrar" className="-ml-4" icono={<TrashIcon size={18} aria-hidden />} disabled={ocupada} onClick={() => void darDeBaja()}>Dar de baja la tienda</Boton>
          </section>
        </div>
      ))}
    </Cajon>
  );
}
