"use client";

import { useState } from "react";
import useSWR from "swr";
import { TrashIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Medida } from "@/components/cinta/medida";
import { Vigencia } from "@/components/suscripcion/vigencia";
import { Boton, claseBoton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada, Interruptor, Selector } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { Nota } from "@/components/ui/estados";
import { api, mensajeDe } from "@/lib/api";
import { whatsapp } from "@/lib/enlaces";
import { bs, cuantas, diaYMes, fechaCorta, hoy, mediodia, sumarDias, unir } from "@/lib/formato";
import { refrescarAdmin, useEnvio } from "@/lib/ganchos";
import { limiteDe, noEntra, tiempo } from "@/lib/planes";
import type { EmpresaAdmin, PagoAdmin, PlanAdmin } from "@/lib/tipos";
import { type DatosPago, FormPago } from "./form-pago";

/** Mensaje listo para mandar al dueño: dice cómo va su plan. */
function recordatorio({ nombre, dueno, suscripcion: { situacion, venceEl } }: EmpresaAdmin): string {
  const dia = venceEl && diaYMes(mediodia(venceEl));
  const dicho = { PRUEBA: `Tus días gratis terminan el ${dia}.`, ACTIVA: `Tu plan está pagado hasta el ${dia}.`, GRACIA: `Tu plan venció el ${dia}.`, PAUSA: `Tu tienda está en pausa desde que terminó tu plan, el ${dia}.`, SIN_ACTIVAR: "Tu tienda está lista y se activa con tu primer pago.", CORTESIA: "" }[situacion];
  return `Hola ${dueno?.nombreCompleto.split(" ")[0] ?? ""}, te escribo de ClickModa por ${nombre}. ${dicho}`.trim();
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
export function FichaTienda({ empresa: e, planes, alCerrar }: { empresa: EmpresaAdmin | null; planes: PlanAdmin[]; alCerrar: () => void }) {
  const confirmar = useConfirmar();
  const envio = useEnvio();
  const [ocupada, setOcupada] = useState(false);
  const [pagando, setPagando] = useState(false);
  const { data: pagos } = useSWR<PagoAdmin[]>(e && `/superadmin/empresas/${e.id}/pagos`, { keepPreviousData: false });
  const cerrar = () => { setPagando(false); alCerrar(); };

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
    if (!e || !(await envio.enviar(() => api(`/superadmin/empresas/${e.id}/pagos`, "POST", d))).ok) return;
    refrescarAdmin();
    setPagando(false);
    toast.success(`Pago de ${bs(d.monto)} registrado`);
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
  async function cambiarCortesia(activa: boolean) {
    if (!e) return;
    if (!activa && !(await confirmar({ titulo: `¿Quitar la cortesía a ${e.nombre}?`, detalle: "Su plan vence hoy. Le quedan los días de espera para pagar antes de quedar en pausa.", accion: "Quitar cortesía" }))) return;
    await hacer(() => api(`/superadmin/empresas/${e.id}/cortesia`, "PUT", { activa }), activa ? `${e.nombre} ya no paga ni vence` : "Cortesía quitada");
  }
  async function darDeBaja() {
    if (!e || !(await confirmar({
      titulo: `¿Dar de baja ${e.nombre}?`, accion: "Borrar tienda", peligro: true, escribir: e.nombre,
      detalle: <>Se borran para siempre sus prendas, {cuantas(e.tiene.ventas, "venta")} y las cuentas de su equipo. Quien la creó conserva la suya como cliente, y los pagos siguen en tus cuentas. Si solo quieres cortar el acceso, suspéndela.</>,
    }))) return;
    if (await hacer(() => api(`/superadmin/empresas/${e.id}/baja`, "POST", {}), `${e.nombre} dada de baja`)) cerrar();
  }

  const d = e?.dueno;
  const chat = e && whatsapp(d?.telefono, recordatorio(e));
  return (
    <Cajon
      abierto={!!e} alCerrar={cerrar} titulo={e ? (pagando ? `Pago de ${e.nombre}` : e.nombre) : ""} descripcion={e && (pagando ? "Regístralo cuando el dinero ya esté en tu cuenta." : `Creada el ${fechaCorta(e.fechaRegistro)}`)}
      pie={e && (pagando ? (
        <>
          <Boton onClick={() => setPagando(false)}>Volver</Boton>
          <Boton type="submit" form="pago" variante="primario" cargando={envio.enviando}>Registrar pago</Boton>
        </>
      ) : (
        <>
          <Boton variante="borrar" className="mr-auto" icono={<TrashIcon size={18} aria-hidden />} disabled={ocupada} onClick={() => void darDeBaja()}>Dar de baja</Boton>
          <Boton variante="primario" disabled={ocupada || !planes.length} onClick={() => setPagando(true)}>Registrar pago</Boton>
        </>
      ))}
    >
      {e && (pagando ? <FormPago empresa={e} planes={planes} envio={envio} alEnviar={(datos) => void registrar(datos)} /> : (
        <div className="space-y-6">
          <div className="-mt-5 overflow-x-clip pb-6"><Vigencia key={e.id} titulo={e.nombre} detalle={e.plan.nombre} suscripcion={e.suscripcion} suspendida={e.estado !== "ACTIVO"} className="mx-auto" /></div>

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
            <Interruptor etiqueta="De cortesía" ayuda="No vence ni paga, y conserva los límites de su plan." disabled={ocupada} activo={e.suscripcion.situacion === "CORTESIA"} alCambiar={(si) => void cambiarCortesia(si)} />
            <Interruptor etiqueta="Tienda activa" ayuda="Si la apagas, nadie de su equipo puede entrar. No se borra nada." disabled={ocupada} activo={e.estado === "ACTIVO"} alCambiar={(si) => void cambiarAcceso(si)} />
          </section>
        </div>
      ))}
    </Cajon>
  );
}
