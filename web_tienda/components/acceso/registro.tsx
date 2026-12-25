"use client";

import Link from "next/link";
import { useState } from "react";
import { Boton } from "@/components/ui/boton";
import { Casilla, Clave, Entrada } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api, consulta, ErrorApi } from "@/lib/api";
import type { Perfil } from "@/lib/tipos";
import { Google } from "./google";
import { Titulo, useEntrada, useEnvioAcceso } from "./marco";
import { PasoPin } from "./pin";

/** Crea la cuenta. `destino` es donde sigue después de confirmar el correo. */
export function Registro({ destino }: { destino: string }) {
  const entro = useEntrada();
  const abreNegocio = destino.startsWith("/crear-negocio");
  const de = destino === "/cuenta" ? null : destino; // si ya tenía cuenta y entra, sigue a donde iba
  const { enviando, errores, marcar, corregir, enviar } = useEnvioAcceso();
  const [c, setC] = useState({ nombreCompleto: "", correo: "", password: "" });
  const [acepta, setAcepta] = useState(false);
  const [enUso, setEnUso] = useState(false);
  const [porConfirmar, setPorConfirmar] = useState(false);
  const poner = (campo: keyof typeof c, valor: string) => { setC((a) => ({ ...a, [campo]: valor })); setEnUso(false); corregir(campo, "general"); };

  async function crear() {
    const faltan: Record<string, string> = {};
    if (c.nombreCompleto.trim().length < 3) faltan.nombreCompleto = "Escribe tu nombre completo";
    if (!/^\S+@\S+\.\S+$/.test(c.correo.trim())) faltan.correo = "Escribe tu correo completo";
    if (c.password.length < 6) faltan.password = "Usa al menos 6 caracteres";
    if (!acepta) faltan.acepta = "Para crear tu cuenta debes aceptarlos";
    if (Object.keys(faltan).length) return marcar(faltan);
    const r = await enviar(() => api("/sesion/registro", "POST", c));
    if (r.ok) return setPorConfirmar(true);
    setEnUso(r.error instanceof ErrorApi && r.error.codigo === "CORREO_EN_USO");
  }
  async function conGoogle(accessToken: string) {
    const r = await enviar(() => api<Perfil>("/sesion/google", "POST", { accessToken, recordar: false }));
    if (r.ok) entro(r.valor, r.valor.rol === "CLIENTE" ? destino : null);
  }

  if (porConfirmar) {
    return (
      <PasoPin
        titulo="Revisa tu correo" correo={c.correo} accion="Confirmar correo" reenviarEn="/sesion/reenviar-codigo"
        alConfirmar={async (pin) => entro(await api<Perfil>("/sesion/verificar", "POST", { correo: c.correo, pin }), destino)}
        volver={<button type="button" className="enlace min-h-8" onClick={() => setPorConfirmar(false)}>Cambiar el correo</button>}
      />
    );
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void crear(); }}>
      <Titulo detalle={abreNegocio ? "Primero tu cuenta. En el siguiente paso, tu negocio." : "Con ella guardas tus datos y, si tienes una tienda, abres tu negocio cuando quieras."}>Crea tu cuenta</Titulo>
      <div className="space-y-4">
        {errores.general && <Nota tono="peligro">{errores.general}{enUso && <> <Link href={`/entrar${consulta({ correo: c.correo, de })}`} className="font-semibold underline underline-offset-2">Ir a entrar</Link></>}</Nota>}
        <Entrada etiqueta="Nombre completo" name="nombre" autoComplete="name" maxLength={120} value={c.nombreCompleto} alCambiar={(t) => poner("nombreCompleto", t)} error={errores.nombreCompleto} />
        <Entrada etiqueta="Correo" type="email" name="correo" autoComplete="email" autoCapitalize="none" spellCheck={false} value={c.correo} alCambiar={(t) => poner("correo", t)} error={errores.correo} ayuda="Te enviaremos un código para confirmarlo." />
        <Clave etiqueta="Contraseña" name="password" autoComplete="new-password" value={c.password} alCambiar={(t) => poner("password", t)} error={errores.password} ayuda="Al menos 6 caracteres." />
        <Casilla checked={acepta} onChange={(e) => { setAcepta(e.target.checked); corregir("acepta"); }} error={errores.acepta}>
          Acepto los <Link href="/terminos" target="_blank" className="enlace">términos y el uso de mis datos</Link>
        </Casilla>
      </div>
      <Boton type="submit" variante="primario" tamano="grande" ancho cargando={enviando} className="mt-6">Crear cuenta</Boton>
      <Google
        texto="Crear cuenta con Google" cargando={enviando} alFallar={() => marcar({ general: "No se pudo continuar con Google. Intenta de nuevo." })}
        alPermitir={(permiso) => (acepta ? void conGoogle(permiso) : marcar({ acepta: "Para crear tu cuenta debes aceptarlos" }))}
      />
      <p className="mt-6 text-center text-sm text-tinta-2">¿Ya tienes cuenta? <Link href={`/entrar${consulta({ de })}`} className="enlace font-semibold">Entra</Link></p>
    </form>
  );
}
