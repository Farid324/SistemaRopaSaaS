"use client";

import { useEffect, useTransition } from "react";
import { ArrowClockwiseIcon, ScissorsIcon } from "@phosphor-icons/react/ssr";
import { Boton } from "./boton";
import { Vacio } from "./estados";

/** Falló una sección del panel: el menú sigue en su lugar y se puede ir a cualquier otra. */
export function ErrorSeccion({ error, retry }: { error: unknown; retry: () => void }) {
  const [intentando, intentar] = useTransition();
  useEffect(() => console.error(error), [error]);
  return (
    <Vacio
      className="min-h-[60svh] justify-center" icono={<ScissorsIcon size={36} aria-hidden />} titulo="Esta sección tuvo un problema"
      accion={<Boton cargando={intentando} onClick={() => intentar(() => retry())} icono={<ArrowClockwiseIcon size={18} aria-hidden />}>Intentar de nuevo</Boton>}
    >
      Lo que ya guardaste sigue en su lugar. Si vuelve a pasar, recarga la página.
    </Vacio>
  );
}
