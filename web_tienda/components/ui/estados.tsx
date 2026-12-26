import type { ReactNode } from "react";
import { ArrowClockwiseIcon, WifiSlashIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/lib/api";
import { unir } from "@/lib/formato";
import { Boton } from "./boton";

/** Lo que se muestra cuando todavía no hay nada: qué es este lugar y cuál es el siguiente paso. */
export function Vacio({ icono, titulo, children, accion, className }: { icono?: ReactNode; titulo: string; children?: ReactNode; accion?: ReactNode; className?: string }) {
  return (
    <div className={unir("flex flex-col items-center px-6 py-14 text-center", className)}>
      {icono && <div className="mb-3 text-control">{icono}</div>}
      <p className="text-lg font-bold">{titulo}</p>
      {children && <div className="mt-1 max-w-[46ch] text-tinta-2">{children}</div>}
      {accion && <div className="mt-5 flex flex-wrap justify-center gap-2">{accion}</div>}
    </div>
  );
}

export function ErrorCarga({ error, reintentar, className }: { error: unknown; reintentar: () => void; className?: string }) {
  return (
    <Vacio
      className={className} icono={<WifiSlashIcon size={36} aria-hidden />} titulo="No se pudo cargar"
      accion={<Boton onClick={reintentar} icono={<ArrowClockwiseIcon size={18} aria-hidden />}>Intentar de nuevo</Boton>}
    >
      {mensajeDe(error)}
    </Vacio>
  );
}

/** Silueta de una lista mientras llegan los datos. */
export function Huesos({ filas = 6, className }: { filas?: number; className?: string }) {
  return (
    <div role="status" aria-label="Cargando" className={unir("divide-y divide-linea", className)}>
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          <div className="hueso size-10 shrink-0" />
          <div className="hueso h-4 grow" style={{ maxWidth: `${34 - (i % 3) * 7}%` }} />
          <div className="hueso ml-auto h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

/** Silueta de un renglón de texto. Ocupa lo mismo que el texto, así nada se mueve cuando llega. */
export const Renglon = ({ className }: { className?: string }) => <span aria-hidden className={unir("hueso inline-block h-[0.8lh] max-w-full align-middle", className)} />;

/** Aviso dentro de la página, para algo que conviene leer antes de seguir. */
export function Nota({ tono = "info", icono, children, className }: { tono?: "info" | "aviso" | "peligro" | "exito"; icono?: ReactNode; children: ReactNode; className?: string }) {
  const tonos = { info: "bg-info-suave text-info", aviso: "bg-aviso-suave text-aviso", peligro: "bg-peligro-suave text-peligro", exito: "bg-exito-suave text-exito" };
  return (
    <div role={tono === "peligro" ? "alert" : undefined} className={unir("flex items-start gap-2.5 rounded-control px-3.5 py-3 text-sm", tonos[tono], className)}>
      {icono && <span className="mt-px shrink-0">{icono}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
