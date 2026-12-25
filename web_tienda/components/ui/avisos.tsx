"use client";

import { useLayoutEffect, useRef } from "react";
import { Toaster } from "sonner";
import { CheckCircleIcon, InfoIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";

/** Mensajes breves que confirman lo que acaba de pasar. */
export function Avisos() {
  const caja = useRef<HTMLDivElement>(null);

  // Un diálogo abierto tapa y bloquea todo lo que está fuera de él: los avisos se mudan adentro del de encima
  useLayoutEffect(() => {
    const c = caja.current!;
    const casa = c.parentElement!;
    const mudar = (a: Element) => {
      if (c.parentElement === a) return;
      if ("moveBefore" in a) (a as Element & { moveBefore: (e: Node, antes: Node | null) => void }).moveBefore(c, null); // no corta la animación
      else a.append(c);
    };
    const ubicar = (e: Event) => mudar([...document.querySelectorAll("dialog[open]")].filter((d) => d !== (e as CustomEvent).detail).at(-1) ?? casa);
    document.addEventListener("dialogos", ubicar);
    document.addEventListener("close", ubicar, true);
    return () => {
      document.removeEventListener("dialogos", ubicar);
      document.removeEventListener("close", ubicar, true);
      mudar(casa);
    };
  }, []);

  return (
    <div ref={caja}>
      <Toaster
        position="bottom-center" offset={{ bottom: "var(--piso)" }} mobileOffset={{ bottom: "var(--piso)" }} gap={10}
        icons={{
          success: <CheckCircleIcon size={20} weight="fill" className="text-exito" aria-hidden />,
          error: <WarningCircleIcon size={20} weight="fill" className="text-peligro" aria-hidden />,
          info: <InfoIcon size={20} weight="fill" className="text-info" aria-hidden />,
        }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: "flex w-[min(100vw-2rem,24rem)] items-center gap-3 rounded-panel border border-linea bg-superficie px-4 py-3 font-sans text-sm text-tinta shadow-flotante",
            title: "font-semibold", description: "text-tinta-2", icon: "shrink-0",
            actionButton: "ml-auto shrink-0 rounded-control px-2.5 py-1.5 font-semibold text-enlace hover:bg-superficie-2",
          },
        }}
      />
    </div>
  );
}
