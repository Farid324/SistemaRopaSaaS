"use client";

import { type CSSProperties, useRef, useState } from "react";
import { Entrada, Selector } from "@/components/ui/campos";
import { CIUDADES } from "@/lib/ropa";

const OTRA = "otra";
const OPCIONES = [{ valor: "", texto: "Elige tu ciudad" }, ...CIUDADES.map((c) => ({ valor: c, texto: c })), { valor: OTRA, texto: "Otra ciudad" }];

/** La ciudad de una tienda: se elige de la lista y, si no está, se escribe. */
export function ElegirCiudad({ valor, alCambiar, error, ayuda }: { valor: string; alCambiar: (ciudad: string) => void; error?: string; ayuda: string }) {
  const [escribiendo, setEscribiendo] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const otra = escribiendo || (!!valor && !CIUDADES.includes(valor));
  function elegir(v: string) {
    setEscribiendo(v === OTRA);
    alCambiar(v === OTRA ? "" : v);
    // Al cerrarse, la lista se queda con el foco: se pasa al campo un momento después
    if (v === OTRA) setTimeout(() => campo.current?.focus());
  }
  return (
    <div className="min-w-0 space-y-2">
      <Selector
        etiqueta="Ciudad" opcional data-menu style={{ "--filas": Math.ceil(OPCIONES.length / 3) } as CSSProperties} value={otra ? OTRA : valor} opciones={OPCIONES}
        ayuda={otra ? undefined : ayuda} error={otra ? undefined : error} alCambiar={elegir}
      />
      {otra && <Entrada ref={campo} etiqueta="Qué ciudad es" etiquetaOculta opcional autoCapitalize="words" maxLength={40} placeholder="Escribe tu ciudad" value={valor} alCambiar={alCambiar} error={error} ayuda={ayuda} />}
    </div>
  );
}
