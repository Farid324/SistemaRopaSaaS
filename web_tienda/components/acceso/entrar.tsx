"use client";

import Link from "next/link";
import { useState } from "react";
import { CaretRightIcon, StorefrontIcon, UserIcon } from "@phosphor-icons/react/ssr";
import { Boton } from "@/components/ui/boton";
import { Casilla, Clave, Entrada } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api, consulta, ErrorApi } from "@/lib/api";
import { NOMBRE_ROL } from "@/lib/formato";
import type { Perfil, Rol } from "@/lib/tipos";
import { Google } from "./google";
import { Titulo, useEntrada, useEnvioAcceso } from "./marco";
import { PasoPin } from "./pin";

interface Cuenta { id: string; rol: Rol; empresa: string | null }

export function Entrar({ destino, correoInicial }: { destino: string | null; correoInicial: string }) {
  const entro = useEntrada();
  const { enviando, errores, marcar, corregir, enviar } = useEnvioAcceso();
  const [c, setC] = useState({ correo: correoInicial, password: "", recordar: false });
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null);
  const [verificar, setVerificar] = useState(false);
  const [listo, setListo] = useState(false);
  const poner = (campo: "correo" | "password", valor: string) => { setC((a) => ({ ...a, [campo]: valor })); corregir(campo, "general"); };

  async function pedir(tarea: () => Promise<Perfil | { elegir: Cuenta[] }>) {
    const r = await enviar(tarea);
    if (r.ok) {
      if ("elegir" in r.valor) return setCuentas(r.valor.elegir);
      setListo(true);
      return entro(r.valor, destino);
    }
    if (r.error instanceof ErrorApi && r.error.codigo === "VERIFICAR_CORREO") setVerificar(true);
  }
  function enviarFormulario() {
    if (!c.correo.includes("@")) return marcar({ correo: "Escribe tu correo completo" });
    if (!c.password) return marcar({ password: "Escribe tu contraseña" });
    void pedir(() => api("/sesion/entrar", "POST", c));
  }
  const conGoogle = (accessToken: string) => void pedir(() => api("/sesion/google", "POST", { accessToken, recordar: c.recordar }));

  if (verificar) {
    return (
      <PasoPin
        titulo="Confirma tu correo" correo={c.correo} accion="Confirmar correo" reenviarEn="/sesion/reenviar-codigo"
        alConfirmar={async (pin) => entro(await api<Perfil>("/sesion/verificar", "POST", { correo: c.correo, pin }), destino)}
        volver={<button type="button" className="enlace min-h-8" onClick={() => setVerificar(false)}>Entrar con otra cuenta</button>}
      />
    );
  }
  if (cuentas) {
    return (
      <>
        <Titulo detalle="Tu correo está en más de una.">¿A cuál quieres entrar?</Titulo>
        {errores.general && <Nota tono="peligro" className="mb-4">{errores.general}</Nota>}
        <ul className="overflow-clip rounded-panel border border-linea">
          {cuentas.map((x) => (
            <li key={x.id} className="border-b border-linea last:border-0">
              <button type="button" disabled={enviando || listo} onClick={() => void pedir(() => api("/sesion/entrar", "POST", { ...c, usuarioId: x.id }))} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-superficie-2">
                {x.empresa ? <StorefrontIcon size={22} className="shrink-0 text-tinta-2" aria-hidden /> : <UserIcon size={22} className="shrink-0 text-tinta-2" aria-hidden />}
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{x.empresa ?? "Mi cuenta"}</span><span className="block text-sm text-tinta-2">{NOMBRE_ROL[x.rol]}</span></span>
                <CaretRightIcon size={18} className="shrink-0 text-tinta-2" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <Boton variante="neutro" ancho className="mt-3" onClick={() => setCuentas(null)}>Volver</Boton>
      </>
    );
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); enviarFormulario(); }}>
      <Titulo>Entra a tu cuenta</Titulo>
      <div className="space-y-4">
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        <Entrada etiqueta="Correo" type="email" name="correo" autoComplete="username" autoCapitalize="none" spellCheck={false} value={c.correo} alCambiar={(t) => poner("correo", t)} error={errores.correo} />
        <Clave etiqueta="Contraseña" name="password" autoComplete="current-password" value={c.password} alCambiar={(t) => poner("password", t)} error={errores.password} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
          <Casilla checked={c.recordar} onChange={(e) => setC({ ...c, recordar: e.target.checked })}>Mantener la sesión abierta</Casilla>
          <Link href={c.correo ? `/recuperar?correo=${encodeURIComponent(c.correo)}` : "/recuperar"} className="enlace">Olvidé mi contraseña</Link>
        </div>
      </div>
      <Boton type="submit" variante="primario" tamano="grande" ancho cargando={enviando || listo} className="mt-6">Entrar</Boton>
      <Google texto="Entrar con Google" cargando={enviando} alPermitir={conGoogle} alFallar={() => marcar({ general: "No se pudo entrar con Google. Intenta de nuevo." })} />
      <p className="mt-6 text-center text-sm text-tinta-2">¿Todavía no tienes cuenta? <Link href={`/registro${consulta({ de: destino })}`} className="enlace font-semibold">Crea una</Link></p>
    </form>
  );
}
