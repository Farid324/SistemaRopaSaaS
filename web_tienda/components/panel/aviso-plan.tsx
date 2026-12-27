"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GiftIcon, ReceiptIcon, TagIcon } from "@phosphor-icons/react";
import { BotonEnlace } from "@/components/ui/boton";
import { Vacio } from "@/components/ui/estados";
import { bs, diaYMes, mediodia, unir } from "@/lib/formato";
import type { Perfil } from "@/lib/tipos";
import { usePanel } from "./contexto";

/** Desde cuántos días antes se avisa. Los días gratis avisan antes porque hay que decidir. */
const ANTES = { PRUEBA: 5, ACTIVA: 3 };

interface Dicho { texto: string; accion: string; /** Solo informa: no hay que hacer nada. */ tranquilo?: boolean; Icono?: typeof TagIcon }

/** Lo que el dueño necesita saber de su plan. Que está gratis se le dice en Inicio; lo demás, solo cuando hay algo que hacer. */
function dichoDe({ suscripcion: { situacion, quedan, venceEl, cortaEl }, aviso }: NonNullable<Perfil["empresa"]>, enInicio: boolean): Dicho | null {
  const dias = quedan ?? 0;
  if (aviso?.noLlego) return { texto: `No encontramos tu pago de ${bs(aviso.monto)}.`, accion: "Volver a enviarlo" };
  if (aviso) return { texto: `Estamos revisando tu pago de ${bs(aviso.monto)}. Te avisamos por correo apenas lo confirmemos.`, accion: "Ver mi pago", tranquilo: true, Icono: ReceiptIcon };
  if (situacion === "PRUEBA" && dias > ANTES.PRUEBA) return enInicio ? { texto: `Estás usando Wearti gratis hasta el ${diaYMes(mediodia(venceEl!))}.`, accion: "Ver mi plan", tranquilo: true, Icono: GiftIcon } : null;
  if (situacion === "PRUEBA") return { texto: dias === 0 ? "Hoy es tu último día gratis." : dias === 1 ? "Mañana es tu último día gratis." : `Te quedan ${dias} días gratis.`, accion: "Elegir mi plan" };
  if (situacion === "ACTIVA" && dias <= ANTES.ACTIVA) return { texto: `Tu plan vence ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`}.`, accion: "Renovar mi plan" };
  if (situacion === "GRACIA") return { texto: `Tu plan venció el ${diaYMes(mediodia(venceEl!))}. Tu tienda funciona hasta el ${diaYMes(mediodia(cortaEl!))}.`, accion: "Pagar mi plan" };
  if (situacion === "PAUSA") return { texto: "Tu tienda está en pausa: puedes ver y descargar todo, pero no vender ni agregar.", accion: "Pagar mi plan" };
  if (situacion === "SIN_ACTIVAR") return { texto: "Tu tienda está creada. Se activa con tu primer pago.", accion: "Activar mi tienda" };
  return null;
}

/** Franja encima de cada sección. En Vender no aparece: ahí hay un cliente esperando. */
export function AvisoPlan() {
  const { perfil, esDueno, alDia } = usePanel();
  const ruta = usePathname();
  if (!perfil.empresa || ruta === "/panel/suscripcion" || ruta === "/panel/vender") return null;
  const dicho: Dicho | null = esDueno ? dichoDe(perfil.empresa, ruta === "/panel") : alDia ? null : { texto: "La tienda está en pausa: puedes mirar, pero no vender ni agregar. Avisa a quien la administra.", accion: "" };
  if (!dicho) return null;
  const { Icono = TagIcon } = dicho;
  return (
    <div role="status" className={unir("no-imprimir flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 font-medium sm:px-7", dicho.tranquilo ? "bg-info-suave text-info" : alDia ? "bg-aviso-suave text-aviso" : "bg-peligro-suave text-peligro")}>
      <p className="flex items-start gap-2.5"><Icono size={20} weight="fill" className="mt-px shrink-0" aria-hidden />{dicho.texto}</p>
      {dicho.accion && <Link href="/panel/suscripcion" transitionTypes={["abajo"]} className="ml-7.5 font-bold underline decoration-1 underline-offset-3 hover:decoration-2 sm:ml-0">{dicho.accion}</Link>}
    </div>
  );
}

/** Lo que se ve en lugar de una sección que necesita la tienda al día. */
export function EnPausa() {
  const { perfil, esDueno } = usePanel();
  const nueva = perfil.empresa?.suscripcion.situacion === "SIN_ACTIVAR";
  const { aviso } = perfil.empresa!;
  const enRevision = !!aviso && !aviso.noLlego;
  return (
    <div className="panel">
      <Vacio
        icono={<TagIcon size={44} aria-hidden />} titulo={enRevision ? "Estamos revisando tu pago" : nueva ? "Tu tienda todavía no está activa" : "La tienda está en pausa"}
        accion={esDueno && <BotonEnlace href="/panel/suscripcion" transitionTypes={["abajo"]} variante="primario">{enRevision ? "Ver mi pago" : nueva ? "Activar mi tienda" : "Pagar mi plan"}</BotonEnlace>}
      >
        {esDueno ? (enRevision ? "Podrás cobrar desde aquí apenas lo confirmemos. Te llega un correo." : nueva ? "Con tu primer pago ya puedes cobrar desde aquí." : "Todo lo que guardaste sigue en su lugar. Podrás cobrar otra vez apenas activemos tu plan.") : "Por ahora no se puede cobrar. Avisa a quien administra la tienda."}
      </Vacio>
    </div>
  );
}
