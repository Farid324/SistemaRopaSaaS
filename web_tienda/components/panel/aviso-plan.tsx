"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TagIcon } from "@phosphor-icons/react";
import { BotonEnlace } from "@/components/ui/boton";
import { Vacio } from "@/components/ui/estados";
import { diaYMes, mediodia, unir } from "@/lib/formato";
import type { Suscripcion } from "@/lib/tipos";
import { usePanel } from "./contexto";

/** Desde cuántos días antes se avisa. Los días gratis avisan antes porque hay que decidir. */
const ANTES = { PRUEBA: 5, ACTIVA: 3 };

/** Lo que el dueño necesita saber de su plan, solo cuando hay algo que hacer. */
function dichoDe({ situacion, quedan, venceEl, cortaEl }: Suscripcion): { texto: string; accion: string } | null {
  const dias = quedan ?? 0;
  if (situacion === "PRUEBA" && dias <= ANTES.PRUEBA) return { texto: dias === 0 ? "Hoy es tu último día gratis." : dias === 1 ? "Mañana es tu último día gratis." : `Te quedan ${dias} días gratis.`, accion: "Elegir mi plan" };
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
  const suscripcion = perfil.empresa?.suscripcion;
  if (!suscripcion || ruta === "/panel/suscripcion" || ruta === "/panel/vender") return null;
  const dicho = esDueno ? dichoDe(suscripcion) : alDia ? null : { texto: "La tienda está en pausa: puedes mirar, pero no vender ni agregar. Avisa a quien la administra.", accion: "" };
  if (!dicho) return null;
  return (
    <div role="status" className={unir("no-imprimir flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 font-medium sm:px-7", alDia ? "bg-aviso-suave text-aviso" : "bg-peligro-suave text-peligro")}>
      <p className="flex items-start gap-2.5"><TagIcon size={20} weight="fill" className="mt-px shrink-0" aria-hidden />{dicho.texto}</p>
      {dicho.accion && <Link href="/panel/suscripcion" transitionTypes={["abajo"]} className="ml-7.5 font-bold underline decoration-1 underline-offset-3 hover:decoration-2 sm:ml-0">{dicho.accion}</Link>}
    </div>
  );
}

/** Lo que se ve en lugar de una sección que necesita la tienda al día. */
export function EnPausa() {
  const { perfil, esDueno } = usePanel();
  const nueva = perfil.empresa?.suscripcion.situacion === "SIN_ACTIVAR";
  return (
    <div className="panel">
      <Vacio
        icono={<TagIcon size={44} aria-hidden />} titulo={nueva ? "Tu tienda todavía no está activa" : "La tienda está en pausa"}
        accion={esDueno && <BotonEnlace href="/panel/suscripcion" transitionTypes={["abajo"]} variante="primario">{nueva ? "Activar mi tienda" : "Pagar mi plan"}</BotonEnlace>}
      >
        {esDueno ? (nueva ? "Con tu primer pago ya puedes cobrar desde aquí." : "Todo lo que guardaste sigue en su lugar. Podrás cobrar otra vez apenas registremos tu pago.") : "Por ahora no se puede cobrar. Avisa a quien administra la tienda."}
      </Vacio>
    </div>
  );
}
