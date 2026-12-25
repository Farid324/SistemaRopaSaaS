"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { Clave, Entrada } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { Titulo, useEnvioAcceso } from "./marco";
import { PasoPin } from "./pin";

/** Recuperar la contraseña: correo, código y contraseña nueva. */
export function Recuperar({ correoInicial }: { correoInicial: string }) {
  const router = useRouter();
  const { enviando, errores, marcar, corregir, enviar } = useEnvioAcceso();
  const [correo, setCorreo] = useState(correoInicial);
  const [pin, setPin] = useState("");
  const [nueva, setNueva] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo" | "contrasena">("correo");

  async function pedirCodigo() {
    if (!correo.includes("@")) return marcar({ correo: "Escribe tu correo completo" });
    const r = await enviar(() => api("/sesion/olvide", "POST", { correo }));
    if (r.ok) setPaso("codigo");
  }
  async function cambiar() {
    if (nueva.length < 6) return marcar({ nuevaPassword: "Usa al menos 6 caracteres" });
    const r = await enviar(() => api("/sesion/restablecer", "POST", { correo, pin, nuevaPassword: nueva }));
    if (!r.ok) return;
    toast.success("Contraseña cambiada. Ya puedes entrar con ella.");
    router.replace(`/entrar?correo=${encodeURIComponent(correo)}`);
  }

  if (paso === "codigo") {
    return (
      <PasoPin
        titulo="Revisa tu correo" correo={correo} accion="Continuar" reenviarEn="/sesion/olvide"
        alConfirmar={async (codigo) => { await api("/sesion/verificar-pin", "POST", { correo, pin: codigo }); setPin(codigo); setPaso("contrasena"); }}
        volver={<button type="button" className="enlace min-h-8" onClick={() => setPaso("correo")}>Cambiar el correo</button>}
      />
    );
  }
  const enContrasena = paso === "contrasena";
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void (enContrasena ? cambiar() : pedirCodigo()); }}>
      {enContrasena
        ? <Titulo detalle="Se cerrarán las sesiones que tengas abiertas.">Elige una contraseña nueva</Titulo>
        : <Titulo detalle="Te enviaremos un código para elegir una nueva.">¿Olvidaste tu contraseña?</Titulo>}
      <div className="space-y-4">
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        {enContrasena
          ? <Clave etiqueta="Contraseña nueva" name="password" autoFocus autoComplete="new-password" value={nueva} alCambiar={(t) => { setNueva(t); corregir("nuevaPassword"); }} error={errores.nuevaPassword} ayuda="Al menos 6 caracteres." />
          : <Entrada etiqueta="Correo" type="email" name="correo" autoComplete="username" autoCapitalize="none" spellCheck={false} value={correo} alCambiar={(t) => { setCorreo(t); corregir("correo"); }} error={errores.correo} />}
      </div>
      <Boton type="submit" variante="primario" tamano="grande" ancho cargando={enviando} className="mt-6">{enContrasena ? "Guardar contraseña" : "Enviar código"}</Boton>
      {!enContrasena && <p className="mt-6 text-center text-sm"><Link href="/entrar" className="enlace">Volver a entrar</Link></p>}
    </form>
  );
}
