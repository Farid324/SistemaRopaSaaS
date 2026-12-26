"use client";

import { LinkIcon, ShareNetworkIcon } from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { useMedia } from "@/lib/ganchos";

/** En el celular abre su menú de compartir; en la computadora copia el enlace. */
export function Compartir({ titulo, enlace, className }: { titulo: string; /** La dirección completa. */ enlace: string; className: string }) {
  const conRaton = useMedia("(hover: hover) and (pointer: fine)");
  const Icono = conRaton ? LinkIcon : ShareNetworkIcon;

  async function compartir() {
    if (!conRaton && "share" in navigator) return void navigator.share({ title: titulo, url: enlace }).catch(() => {}); // la persona puede cancelar
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace copiado");
    } catch {
      toast.error("El navegador no dejó copiar. Copia la dirección de arriba.");
    }
  }
  return <button type="button" onClick={() => void compartir()} className={className}><Icono size={18} aria-hidden />{conRaton ? "Copiar enlace" : "Compartir"}</button>;
}
