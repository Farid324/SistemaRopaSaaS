"use client";

import { SealCheckIcon, WarningCircleIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { claseBoton } from "@/components/ui/boton";
import { Huesos, Vacio } from "@/components/ui/estados";
import { whatsapp } from "@/lib/enlaces";
import { diaYMes, enCuanto, mediodia, unir } from "@/lib/formato";
import { DIAS_ANTES, porVencer, sinPrimerPago, vencida } from "@/lib/planes";
import type { EmpresaAdmin, Suscripcion } from "@/lib/tipos";
import { recordatorio } from "./mensaje";

function comoVa({ situacion, quedan, venceEl }: Suscripcion): string {
  if (situacion === "SIN_ACTIVAR") return "Falta su primer pago";
  if (situacion === "GRACIA") return `Su plan venció el ${diaYMes(mediodia(venceEl!))}`;
  return `${situacion === "PRUEBA" ? "Sus días gratis terminan" : "Su plan vence"} ${enCuanto(quedan!)}`;
}

/** Las tiendas a las que se les acaba el plan o los días gratis, para escribirles a tiempo. Arriba, las que ya vencieron. */
export function PorVencer({ empresas, alAbrir, className }: { empresas?: EmpresaAdmin[]; alAbrir: (id: string) => void; className?: string }) {
  const orden = (e: EmpresaAdmin) => e.suscripcion.venceEl ?? "sin fecha";
  const lista = empresas?.filter((e) => porVencer(e) || vencida(e) || sinPrimerPago(e)).sort((a, b) => orden(a).localeCompare(orden(b)));
  return (
    <section className={unir("panel flex flex-col overflow-clip", className)} aria-labelledby="por-vencer">
      <h2 id="por-vencer" className="border-b border-linea px-5 py-4 text-lg font-bold">Por vencer y vencidas</h2>
      {!lista ? <Huesos filas={3} /> : lista.length === 0 ? (
        <Vacio className="my-auto" icono={<SealCheckIcon size={40} aria-hidden />} titulo="Ninguna está por vencer">Aparecen aquí {DIAS_ANTES.PRUEBA} días antes de que terminen sus días gratis, o {DIAS_ANTES.ACTIVA} días antes de que venza su plan.</Vacio>
      ) : (
        <ul className="divide-y divide-linea">
          {lista.map((e) => {
            const chat = whatsapp(e.dueno?.telefono, recordatorio(e));
            return (
              <li key={e.id} className="relative flex min-h-16 items-center gap-4 px-5 py-3 transition-colors duration-150 hover:bg-superficie-2">
                <div className="min-w-0 flex-1">
                  {/* Toda la fila abre la ficha; el botón de WhatsApp queda encima */}
                  <button type="button" onClick={() => alAbrir(e.id)} className="block max-w-full truncate text-left text-base font-semibold after:absolute after:inset-0">{e.nombre}</button>
                  <p className={unir("flex items-start gap-1.5 text-sm", vencida(e) ? "font-semibold text-aviso" : "text-tinta-2")}>{vencida(e) && <WarningCircleIcon size={16} weight="fill" className="mt-0.5 shrink-0" aria-hidden />}{comoVa(e.suscripcion)}</p>
                  <p className="text-sm text-tinta-2">{e.plan.nombre}</p>
                </div>
                {chat && <a href={chat} target="_blank" rel="noreferrer" aria-label={`Escribir a ${e.nombre} por WhatsApp`} className={unir(claseBoton({ tamano: "chico" }), "relative")}><WhatsappLogoIcon size={18} aria-hidden />Escribir</a>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
