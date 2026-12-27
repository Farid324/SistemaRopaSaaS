"use client";

import { CheckCircleIcon, ReceiptIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { Boton, claseBoton } from "@/components/ui/boton";
import { Huesos } from "@/components/ui/estados";
import { whatsapp } from "@/lib/enlaces";
import { bs, enMinuscula, hora, queDia } from "@/lib/formato";
import { porActivar, tiempo } from "@/lib/planes";
import type { AvisoPago, EmpresaAdmin } from "@/lib/tipos";

/** "Avisó hoy, 10:32" */
export const cuandoAviso = (a: AvisoPago) => `Avisó ${enMinuscula(queDia(a.fecha))}, ${hora(a.fecha)}`;

/** Las tiendas que dicen que ya pagaron: se busca el comprobante en WhatsApp y se activan. */
export function PorActivar({ empresas, alAbrir, alActivar }: { empresas?: EmpresaAdmin[]; alAbrir: (id: string) => void; alActivar: (id: string) => void }) {
  const lista = empresas?.filter(porActivar).sort((a, b) => a.aviso!.fecha.localeCompare(b.aviso!.fecha));
  return (
    <section className="panel overflow-clip lg:col-span-12" aria-labelledby="por-activar">
      <h2 id="por-activar" className="border-b border-linea px-5 py-4 text-lg font-bold">Por activar</h2>
      {!lista ? <Huesos filas={1} /> : lista.length === 0 ? (
        <p className="flex items-start gap-3 px-5 py-4 text-tinta-2"><ReceiptIcon size={22} className="shrink-0" aria-hidden />Cuando una tienda pague y te mande su comprobante, aparece aquí para que la actives.</p>
      ) : (
        <ul className="divide-y divide-linea">
          {lista.map(({ id, nombre, dueno, aviso }) => {
            const chat = whatsapp(dueno?.telefono);
            return (
              <li key={id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-56">
                  <button type="button" onClick={() => alAbrir(id)} className="block max-w-full truncate text-left text-base font-semibold underline-offset-3 hover:underline">{nombre}</button>
                  <p className="text-sm text-tinta-2">{tiempo(aviso!.meses)} de {aviso!.plan}. {cuandoAviso(aviso!)}</p>
                </div>
                <p className="text-xl font-bold tabular-nums">{bs(aviso!.monto)}</p>
                <div className="flex gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
                  {chat && <a href={chat} target="_blank" rel="noreferrer" className={claseBoton()}><WhatsappLogoIcon size={18} aria-hidden />Ver chat</a>}
                  <Boton variante="primario" icono={<CheckCircleIcon size={18} aria-hidden />} onClick={() => alActivar(id)}>Activar</Boton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
