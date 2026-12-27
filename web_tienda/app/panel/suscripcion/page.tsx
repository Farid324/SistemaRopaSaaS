"use client";

import { useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ReceiptIcon, TagIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Medida } from "@/components/cinta/medida";
import { usePanel } from "@/components/panel/contexto";
import { Ranura } from "@/components/panel/impresora";
import { Pagina } from "@/components/panel/marco";
import { useMiPlan } from "@/components/panel/plan";
import { ElegirPlan } from "@/components/suscripcion/elegir-plan";
import { TicketPago, TicketRevision } from "@/components/suscripcion/ticket-pago";
import { Vigencia } from "@/components/suscripcion/vigencia";
import { Boton } from "@/components/ui/boton";
import { Segmentado } from "@/components/ui/campos";
import { ErrorCarga, Nota, Vacio } from "@/components/ui/estados";
import { api, mensajeDe } from "@/lib/api";
import { bs, diaYMes, fechaCorta, mediodia, sumarDias } from "@/lib/formato";
import { refrescarPanel, useMedia } from "@/lib/ganchos";
import { gratisHasta, noEntra, pagadaHasta, precioDe, tiempo } from "@/lib/planes";
import type { Ajustes, MiPlan, Plan, Situacion, Suscripcion as DatosSuscripcion } from "@/lib/tipos";

const TITULO: Partial<Record<Situacion, string>> = { PRUEBA: "Elige con qué plan sigues", ACTIVA: "Renueva tu plan", GRACIA: "Paga tu plan", PAUSA: "Paga tu plan", SIN_ACTIVAR: "Activa tu tienda" };

function explicar({ situacion, cortaEl }: DatosSuscripcion, hayDiasGratis: boolean, gratis: string | null): string {
  if (gratis) return `Hasta el ${diaYMes(mediodia(gratis))} usas tus días gratis. Lo que pagaste empieza a contar el ${diaYMes(mediodia(sumarDias(gratis, 1)))}.`;
  switch (situacion) {
    case "PRUEBA": return "Cuando terminen tus días gratis, eliges si sigues, y nada se borra. Si pagas antes, no los pierdes: se suman.";
    case "ACTIVA": return "Todo al día. Si pagas antes de que venza, el tiempo nuevo se suma al que te queda.";
    case "GRACIA": return `Tu tienda sigue funcionando hasta el ${diaYMes(mediodia(cortaEl!))}. Paga antes de ese día para que no quede en pausa.`;
    case "PAUSA": return "Todo sigue guardado. Vuelves a vender y a agregar apenas activemos tu plan.";
    case "SIN_ACTIVAR": return `Tu tienda ya está creada y empieza con su primer pago.${hayDiasGratis ? " Los días gratis son una sola vez por persona y por número de WhatsApp." : ""}`;
    case "CORTESIA": return "Tu tienda es gratis: no vence y no tienes que pagar nada.";
  }
}

/** Lo que se ahorra al pagar varios meses juntos en lugar de uno por uno. */
function ahorro(plan: Plan, meses: number): number {
  const [mes, junto] = [precioDe(plan, 1), plan.precios.find((p) => p.meses === meses)];
  return mes && junto ? mes.final * meses - junto.final : 0;
}
function consejo(plan: Plan, meses: number): string {
  const ahora = ahorro(plan, meses);
  if (ahora > 0) return `Ahorras ${bs(ahora)} frente a pagar mes a mes.`;
  const mejor = plan.precios.reduce((a, b) => (ahorro(plan, b.meses) > ahorro(plan, a.meses) ? b : a));
  return ahorro(plan, mejor.meses) > 0 ? `Si pagas ${tiempo(mejor.meses)}, ahorras ${bs(ahorro(plan, mejor.meses))}.` : "";
}

function Pagos({ pagos, className }: { pagos: MiPlan["pagos"] | undefined; className?: string }) {
  return (
    <section aria-labelledby="pagos" className={className}>
      <h2 id="pagos" className="mb-3 text-lg font-bold">Tus pagos</h2>
      <div className="panel overflow-clip">
        {!pagos ? <div className="p-5"><div className="hueso h-16" /></div> : pagos.length === 0 ? (
          <Vacio className="py-9" icono={<ReceiptIcon size={36} aria-hidden />} titulo="Todavía no hay pagos">Cada uno aparece aquí apenas lo confirmemos, y te llega un correo.</Vacio>
        ) : (
          <table className="tabla">
            <thead><tr><th scope="col">Fecha</th><th scope="col">Plan</th><th scope="col" className="max-sm:hidden">Cubre</th><th scope="col" className="num">Monto</th></tr></thead>
            <tbody>
              {pagos.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{fechaCorta(p.fecha)}</td>
                  <td><span className="block font-semibold">{p.plan}</span><span className="text-tinta-2">{tiempo(p.meses)}<span className="sm:hidden">, hasta el {fechaCorta(mediodia(p.hasta))}</span></span></td>
                  <td className="max-sm:hidden">{fechaCorta(mediodia(p.desde))} al {fechaCorta(mediodia(p.hasta))}</td>
                  <td className="num text-base font-semibold">{bs(p.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function MiSuscripcion() {
  const { perfil, tienda } = usePanel();
  const { mutate } = useSWRConfig();
  const grande = useMedia("(min-width: 1280px)");
  const { data, error, mutate: recargar } = useMiPlan(60_000);
  const { data: planes, error: sinPlanes } = useSWR<Plan[]>("/tienda/planes");
  const { data: ajustes } = useSWR<Ajustes>("/tienda/ajustes");
  const [elegido, setElegido] = useState("");
  const [meses, setMeses] = useState(0);
  const [probando, setProbando] = useState(false);
  const [avisando, setAvisando] = useState(false);

  // Mientras llega lo demás, la etiqueta ya se sabe por la sesión
  const sabido = perfil.empresa!;
  const suscripcion = data?.suscripcion ?? sabido.suscripcion;
  const { situacion, venceEl } = suscripcion;
  const aviso = data?.aviso ?? null;
  const enRevision = !!aviso && !aviso.noLlego;
  const gratis = gratisHasta(suscripcion, data?.pagos);

  // El pago puede registrarse con esta página abierta: el resto del panel se entera y se agradece
  const cambio = sabido.suscripcion.situacion !== situacion || sabido.suscripcion.venceEl !== venceEl || (!!data && sabido.aviso?.noLlego !== aviso?.noLlego);
  useEffect(() => { if (cambio) void mutate("/sesion"); }, [cambio, mutate]);
  const cuantos = data?.pagos.length;
  const antes = useRef(cuantos);
  useEffect(() => {
    if (antes.current !== undefined && (cuantos ?? 0) > antes.current) toast.success("Recibimos tu pago. Tu tienda está al día");
    antes.current = cuantos;
  }, [cuantos]);

  const actual = data?.plan;
  const problema = (p: Plan) => (p.id === actual?.id ? null : noEntra(p, data!.uso));
  // El plan que ya tiene se puede seguir pagando aunque ya no se ofrezca
  const opciones = actual && planes && (actual.precios.length && !planes.some((p) => p.id === actual.id) ? [actual, ...planes] : planes).filter((p) => p.precios.length);
  const plan = opciones && [elegido, aviso?.planId, actual.id].map((id) => opciones.find((p) => p.id === id)).find(Boolean) || opciones?.find((p) => !problema(p));
  const precio = plan && (plan.precios.find((p) => p.meses === (meses || aviso?.meses || data!.pagos[0]?.meses)) ?? plan.precios[0]);
  const paga = situacion !== "CORTESIA";

  async function probar(p: Plan) {
    setProbando(true);
    try {
      await recargar(api<MiPlan>("/panel/suscripcion/plan", "PUT", { planId: p.id }), { revalidate: false });
      void mutate("/sesion");
      refrescarPanel();
      toast.success(`Ahora pruebas ${p.nombre}`);
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setProbando(false);
    }
  }

  /** Decir que ya pagó, o retirarlo. */
  async function avisar(pago: { planId: string; meses: number } | null) {
    setAvisando(true);
    try {
      await recargar(api<MiPlan>("/panel/suscripcion/aviso", pago ? "POST" : "DELETE", pago ?? undefined, { keepalive: true }), { revalidate: false });
      void mutate("/sesion");
      if (pago) toast.success("Listo, ahora revisamos tu pago");
    } catch (e) {
      toast.error(mensajeDe(e));
    } finally {
      setAvisando(false);
    }
  }

  const ticket = paga && (enRevision ? (
    <TicketRevision aviso={aviso} tienda={tienda} quien={perfil.nombreCompleto} numero={ajustes?.whatsapp ?? null} retirando={avisando} alRetirar={() => void avisar(null)} />
  ) : plan && precio && ajustes ? (
    <TicketPago plan={plan} precio={precio} hasta={pagadaHasta(suscripcion, precio.meses)} ajustes={ajustes} tienda={tienda} quien={perfil.nombreCompleto} avisando={avisando} alAvisar={() => void avisar({ planId: plan.id, meses: precio.meses })} />
  ) : <Ranura />);

  return (
    <Pagina
      titulo="Suscripción" lateral={grande && ticket && <section aria-label="Pagar" className="flex min-h-0 flex-1 flex-col">{ticket}</section>}
      detalle={<span className="block max-w-[52ch] lg:pr-44">{explicar(suscripcion, (ajustes?.diasPrueba ?? 0) > 0, gratis)}</span>}
    >
      <div className="flex flex-col gap-10">
        {/* En PC el hilo baja desde el borde de la ventana; en el celular, la etiqueta cuelga de la cinta */}
        <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_16.5rem] lg:gap-10">
          <section aria-labelledby="uso" className="self-center max-lg:order-1 max-lg:w-full">
            <h2 id="uso" className="mb-4 text-lg font-bold">Lo que usas</h2>
            {data ? (
              <div className="space-y-4">
                <Medida etiqueta="Prendas por vender" valor={data.uso.prendas} limite={data.limites.prendas} />
                <Medida etiqueta="Sucursales" valor={data.uso.sucursales} limite={data.limites.sucursales} />
                <Medida etiqueta="Personal, sin contarte" valor={data.uso.empleados} limite={data.limites.empleados} />
              </div>
            ) : error ? <ErrorCarga error={error} reintentar={() => void recargar()} /> : <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="hueso h-[2.95rem]" />)}</div>}
          </section>
          <div className="lg:-mt-40">
            <span aria-hidden className="relative -mx-4 block h-5 bg-cinta sm:-mx-7 lg:hidden"><span className="marcas absolute inset-x-0 bottom-0 h-2.5" /></span>
            <Vigencia titulo={actual?.nombre ?? sabido.plan.nombre} suscripcion={suscripcion} conGratis={!!gratis} hilo="h-16 lg:h-48" desde={6} className="mx-auto" />
          </div>
        </div>

        {enRevision ? (
          <section aria-labelledby="pagar">
            <h2 id="pagar" className="text-lg font-bold">Estamos revisando tu pago</h2>
            <p className="mt-0.5 max-w-[60ch] text-tinta-2">Cuando veamos los {bs(aviso.monto)} en la cuenta, activamos {tiempo(aviso.meses)} de {aviso.plan} y te llega un correo. {suscripcion.alDia ? "Mientras tanto, tu tienda sigue funcionando." : "Desde ese momento puedes vender."}</p>
          </section>
        ) : paga && (
          <section aria-labelledby="pagar">
            {aviso && <Nota tono="peligro" className="mb-5">No encontramos tu pago de {bs(aviso.monto)}. Revisa que haya salido de tu cuenta y vuelve a enviar el comprobante.</Nota>}
            <h2 id="pagar" className="text-lg font-bold">{TITULO[situacion]}</h2>
            <p className="mt-0.5 mb-4 text-tinta-2">No hay cobros automáticos: pagas solo cuando quieres seguir.</p>
            {opciones && data ? (
              <>
                <ElegirPlan sinEtiqueta planes={opciones} elegido={plan?.id ?? ""} alElegir={setElegido} actual={actual!.id} problema={problema} />
                {situacion === "PRUEBA" && plan && plan.id !== actual!.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2"><Boton cargando={probando} onClick={() => void probar(plan)}>Probar {plan.nombre}</Boton><p className="text-sm text-tinta-2">Sigue siendo gratis hasta el {diaYMes(mediodia(venceEl!))}.</p></div>
                )}
                {plan && precio && plan.precios.length > 1 && (
                  <div className="mt-5">
                    <Segmentado etiqueta="Cuánto tiempo" className="max-w-md" valor={String(precio.meses)} alCambiar={(m) => setMeses(Number(m))} opciones={plan.precios.map((p) => ({ valor: String(p.meses), texto: tiempo(p.meses) }))} />
                    <p className="mt-1.5 min-h-[1lh] text-sm text-tinta-2">{consejo(plan, precio.meses)}</p>
                  </div>
                )}
              </>
            ) : sinPlanes && !planes ? <ErrorCarga error={sinPlanes} reintentar={() => void mutate("/tienda/planes")} /> : <div className="hueso h-44 rounded-panel" />}
          </section>
        )}
        {!grande && ticket && <section aria-label="Pagar" className="md:grid md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:items-start md:gap-6">{ticket}</section>}

        {(paga || !!cuantos) && <Pagos pagos={data?.pagos} className="max-lg:order-2" />}
      </div>
    </Pagina>
  );
}

export default function Suscripcion() {
  const { esDueno } = usePanel();
  if (esDueno) return <MiSuscripcion />;
  return <Pagina titulo="Suscripción"><div className="panel"><Vacio icono={<TagIcon size={44} aria-hidden />} titulo="Esta sección es de los dueños de la tienda" /></div></Pagina>;
}
