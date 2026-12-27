"use client";

import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";
import { mostrar } from "@/lib/movimiento";
import { Boton } from "./boton";
import { Entrada } from "./campos";

interface Pregunta {
  titulo: string;
  detalle?: ReactNode;
  /** Texto del botón que sigue adelante: dice qué va a pasar ("Eliminar prenda"). */
  accion: string;
  /** null si solo hay algo que leer. */
  cancelar?: string | null;
  peligro?: boolean;
  /** Pide escribir este texto antes de seguir. Para lo que no se puede deshacer. */
  escribir?: string;
}

const Contexto = createContext<(p: Pregunta) => Promise<boolean>>(async () => false);

/** `if (await confirmar({ … }))` abre la pregunta y espera la respuesta. */
export const useConfirmar = () => useContext(Contexto);

export function ProveedorConfirmar({ children }: { children: ReactNode }) {
  const [pregunta, setPregunta] = useState<(Pregunta & { n: number }) | null>(null);
  const [escrito, setEscrito] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  const responder = useRef<(si: boolean) => void>(undefined);

  const confirmar = useCallback((p: Pregunta) => {
    setPregunta((a) => ({ ...p, n: (a?.n ?? 0) + 1 })); // cada pregunta es un formulario nuevo: así el foco va a donde toca
    setEscrito("");
    if (dialogo.current) mostrar(dialogo.current);
    return new Promise<boolean>((listo) => { responder.current = listo; });
  }, []);

  const cerrar = (si: boolean) => {
    responder.current?.(si);
    responder.current = undefined;
    dialogo.current?.close();
  };
  const falta = !!pregunta?.escribir && escrito.trim().toLowerCase() !== pregunta.escribir.trim().toLowerCase();

  return (
    <Contexto value={confirmar}>
      {children}
      <dialog ref={dialogo} role="alertdialog" className="dialogo" aria-labelledby="confirmar-titulo" aria-describedby={pregunta?.detalle ? "confirmar-detalle" : undefined} onClose={() => responder.current?.(false)}>
        {pregunta && (
          <form key={pregunta.n} onSubmit={(e) => { e.preventDefault(); if (!falta) cerrar(true); }}>
            <h2 id="confirmar-titulo" className="text-lg font-bold">{pregunta.titulo}</h2>
            {pregunta.detalle && <div id="confirmar-detalle" className="mt-2 text-tinta-2">{pregunta.detalle}</div>}
            {pregunta.escribir && (
              <Entrada className="mt-4" etiqueta={`Escribe “${pregunta.escribir}” para confirmar`} value={escrito} alCambiar={setEscrito} autoFocus />
            )}
            <div className="mt-6 flex flex-wrap-reverse justify-end gap-2">
              {pregunta.cancelar !== null && <Boton autoFocus={!pregunta.escribir && pregunta.peligro} onClick={() => cerrar(false)}>{pregunta.cancelar ?? "Cancelar"}</Boton>}
              <Boton type="submit" variante={pregunta.peligro ? "peligro" : "primario"} disabled={falta} autoFocus={!pregunta.escribir && !pregunta.peligro}>{pregunta.accion}</Boton>
            </div>
          </form>
        )}
      </dialog>
    </Contexto>
  );
}
