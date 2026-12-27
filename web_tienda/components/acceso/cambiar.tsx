"use client";

import { useState } from "react";
import { Boton } from "@/components/ui/boton";
import { Clave } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { salir } from "@/lib/sesion";
import type { Perfil } from "@/lib/tipos";
import { Titulo, useEntrada, useEnvioAcceso } from "./marco";

/** Primer ingreso: el personal entró con su CI, y quien recibió una tienda, con la contraseña que le dieron. */
export function Cambiar({ nombre, conCi }: { nombre: string; conCi: boolean }) {
  const entro = useEntrada();
  const { enviando, errores, marcar, corregir, enviar } = useEnvioAcceso();
  const [nueva, setNueva] = useState("");
  async function guardar() {
    if (nueva.length < 6) return marcar({ nuevaPassword: "Usa al menos 6 caracteres" });
    const r = await enviar(() => api<Perfil>("/sesion/primer-ingreso", "POST", { nuevaPassword: nueva }));
    if (r.ok) entro(r.valor);
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <Titulo detalle={`Entraste con ${conCi ? "tu CI, que otras personas conocen" : "la contraseña que te dieron"}. Desde ahora usa una contraseña que solo sepas tú.`}>Hola, {nombre}. Elige tu contraseña</Titulo>
      {errores.general && <Nota tono="peligro" className="mb-4">{errores.general}</Nota>}
      <Clave etiqueta="Contraseña nueva" name="password" autoFocus autoComplete="new-password" value={nueva} alCambiar={(t) => { setNueva(t); corregir("nuevaPassword", "general"); }} error={errores.nuevaPassword} ayuda="Al menos 6 caracteres." />
      <Boton type="submit" variante="primario" tamano="grande" ancho cargando={enviando} className="mt-6">Guardar y entrar</Boton>
      <Boton variante="neutro" ancho className="mt-2" onClick={() => void salir()}>Salir</Boton>
    </form>
  );
}
