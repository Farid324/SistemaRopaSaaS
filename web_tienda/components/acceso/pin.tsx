"use client";

import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { CodigoPin } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api, mensajeDe } from "@/lib/api";
import { Titulo, useEnvioAcceso } from "./marco";

const ESPERA = 30; // segundos antes de poder pedir otro código

/** Pide el código que llegó por correo. Se confirma solo al escribir el sexto número. */
export function PasoPin({ titulo, correo, accion, reenviarEn, alConfirmar, volver }: {
  titulo: string;
  correo: string;
  accion: string;
  reenviarEn: string;
  alConfirmar: (pin: string) => Promise<unknown>;
  volver: ReactNode;
}) {
  const { enviando, errores, corregir, enviar } = useEnvioAcceso();
  const [pin, setPin] = useState("");
  const [falta, setFalta] = useState(ESPERA);
  useEffect(() => {
    if (!falta) return;
    const t = setTimeout(() => setFalta(falta - 1), 1000);
    return () => clearTimeout(t);
  }, [falta]);

  const confirmar = async (codigo: string) => {
    const r = await enviar(() => alConfirmar(codigo));
    if (!r.ok) setPin("");
  };
  async function reenviar() {
    try {
      await api(reenviarEn, "POST", { correo });
      setFalta(ESPERA);
      toast.success("Código enviado");
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }
  const error = errores.pin ?? errores.general;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (pin.length === 6) void confirmar(pin); }}>
      <Titulo detalle={<>Enviamos un código de 6 números a <strong className="font-semibold text-tinta">{correo}</strong>. Vence en 15 minutos.</>}>{titulo}</Titulo>
      <div className="[&_input]:h-16 [&_input]:text-center [&_input]:text-[2rem]! [&_input]:font-bold [&_input]:tracking-[0.35em] [&_input]:tabular-nums [&_input]:[font-stretch:80%]">
        <CodigoPin
          etiqueta="Código" autoFocus value={pin} disabled={enviando} error={error}
          alCambiar={(t) => { setPin(t); corregir("pin", "general"); if (t.length === 6) void confirmar(t); }}
        />
      </div>
      <Boton type="submit" variante="primario" tamano="grande" ancho cargando={enviando} disabled={pin.length < 6} className="mt-5">{accion}</Boton>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" disabled={falta > 0} onClick={() => void reenviar()} className="enlace min-h-8 tabular-nums disabled:text-tinta-2 disabled:no-underline">
          {falta ? `Enviar otro código en ${falta} s` : "Enviar otro código"}
        </button>
        {volver}
      </div>
      <Nota className="mt-4">¿No llega? Mira en la carpeta de correo no deseado.</Nota>
    </form>
  );
}
