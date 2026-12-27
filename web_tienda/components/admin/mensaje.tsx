"use client";

import { CopyIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Boton, claseBoton } from "@/components/ui/boton";
import { whatsapp } from "@/lib/enlaces";

/** Lo que se le manda a quien recibe una tienda. Sin `clave`, entra con la contraseña que ya tiene. */
export const invitacion = (d: { nombre: string; tienda: string; correo: string; clave: string | null }, regalo = "") =>
  `Hola ${d.nombre.split(" ")[0]}, ya tienes tu tienda en Wearti: ${d.tienda}.${regalo}\nEntra aquí: ${window.location.origin}/entrar\nCorreo: ${d.correo}\n${d.clave ? `Contraseña inicial: ${d.clave}\nAl entrar te pedirá elegir otra.` : "Entra como siempre, con tu misma contraseña o con Google."}`;

/** Un mensaje ya escrito, para mandarlo o copiarlo. */
export function MensajeListo({ texto, telefono }: { texto: string; telefono?: string | null }) {
  const chat = whatsapp(telefono, texto);
  return (
    <div className="rounded-control bg-superficie-2 p-4">
      <p className="break-words whitespace-pre-line">{texto}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {chat && <a href={chat} target="_blank" rel="noreferrer" className={claseBoton({ variante: "primario" })}><WhatsappLogoIcon size={18} aria-hidden />Enviar por WhatsApp</a>}
        <Boton icono={<CopyIcon size={17} aria-hidden />} onClick={() => navigator.clipboard.writeText(texto).then(() => toast.success("Mensaje copiado"), () => toast.error("El navegador no dejó copiar"))}>Copiar mensaje</Boton>
      </div>
    </div>
  );
}
