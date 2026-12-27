"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { GiftIcon, UserIcon } from "@phosphor-icons/react";
import { Vigencia } from "@/components/suscripcion/vigencia";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada } from "@/components/ui/campos";
import { Huesos, Nota } from "@/components/ui/estados";
import { api, consulta } from "@/lib/api";
import { fechaCompleta, hoy, mediodia } from "@/lib/formato";
import { refrescarAdmin, useEnvio } from "@/lib/ganchos";
import type { CuentaRegalo, PlanAdmin, Suscripcion } from "@/lib/tipos";
import { CamposGratis, type DatosGratis, useGratis } from "./gratis";
import { invitacion, MensajeListo } from "./mensaje";

interface Datos extends DatosGratis { correo: string; nombreCompleto?: string; nombre: string; telefono: string }
interface Hecho extends Datos { persona: string; plan: string; clave: string | null }

const esCorreo = (t: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t);

function Formulario({ planes, correoInicial, envio, alEnviar }: { planes: PlanAdmin[]; correoInicial: string; envio: ReturnType<typeof useEnvio>; alEnviar: (d: Datos, persona: string, plan: string) => void }) {
  const { errores, marcar, corregir } = envio;
  const [correo, setCorreo] = useState(correoInicial);
  const [buscado, setBuscado] = useState(correoInicial);
  const [persona, setPersona] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState<string | null>(null); // null: el que ya tiene en su cuenta
  const gratis = useGratis(planes);

  // Se busca cuando deja de escribir
  useEffect(() => { const t = setTimeout(() => setBuscado(correo.trim().toLowerCase()), 400); return () => clearTimeout(t); }, [correo]);
  const { data } = useSWR<CuentaRegalo>(esCorreo(buscado) && `/superadmin/regalo${consulta({ correo: buscado })}`, { keepPreviousData: false });
  const cuenta = data && data.estado !== "NUEVA" ? data : undefined;
  const numero = telefono ?? cuenta?.telefono ?? "";

  function enviar() {
    const f: Record<string, string> = {};
    if (!esCorreo(correo.trim())) f.correo = "Escribe su correo completo";
    if (!cuenta && persona.trim().length < 3) f.nombreCompleto = "Escribe su nombre";
    if (nombre.trim().length < 2) f.nombre = "Escribe el nombre de la tienda";
    if (numero.replace(/\D/g, "").length < 8) f.telefono = "Escribe un número de celular. Ejemplo: 70000000";
    if (gratis.hasta === "") f.hasta = "Elige una fecha";
    if (Object.keys(f).length) return marcar(f);
    alEnviar({ correo: correo.trim(), nombreCompleto: cuenta ? undefined : persona.trim(), nombre: nombre.trim(), telefono: numero.trim(), planId: gratis.plan!.id, hasta: gratis.hasta }, cuenta?.nombre ?? persona.trim(), gratis.plan!.nombre);
  }

  return (
    <form id="regalo" noValidate className="space-y-5" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
      <Entrada etiqueta="Correo de la persona" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={160} value={correo} alCambiar={(t) => { setCorreo(t); corregir("correo", "general"); }} error={errores.correo} ayuda="Con este correo va a entrar a su tienda." />
      {cuenta?.estado === "CON_CUENTA" && <Nota icono={<UserIcon size={18} aria-hidden />}><b>{cuenta.nombre}</b> ya tiene cuenta en Wearti: la tienda queda en esa cuenta.</Nota>}
      {cuenta?.estado === "CON_TIENDA" && <Nota tono="aviso">Ese correo ya tiene {cuenta.tienda!.nombre}. Ábrela en Tiendas y toca “Dar gratis”.</Nota>}
      {cuenta?.estado === "BLOQUEADA" && <Nota tono="aviso">La cuenta de {cuenta.nombre} está bloqueada. Desbloquéala en Personas y vuelve a intentar.</Nota>}
      {!cuenta && <Entrada etiqueta="Su nombre" maxLength={120} autoCapitalize="words" value={persona} alCambiar={(t) => { setPersona(t); corregir("nombreCompleto"); }} error={errores.nombreCompleto} />}
      <Entrada etiqueta="Nombre de la tienda" maxLength={80} autoCapitalize="words" value={nombre} alCambiar={(t) => { setNombre(t); corregir("nombre"); }} error={errores.nombre} />
      <Entrada etiqueta="WhatsApp de la tienda" type="tel" inputMode="tel" maxLength={20} className="sm:max-w-56" value={numero} alCambiar={(t) => { setTelefono(t); corregir("telefono"); }} error={telefono === null && numero ? undefined : errores.telefono} />
      <CamposGratis planes={planes} gratis={gratis} envio={envio} />
    </form>
  );
}

function Listo({ d }: { d: Hecho }) {
  const suscripcion: Suscripcion = d.hasta
    ? { situacion: "PRUEBA", alDia: true, venceEl: d.hasta, cortaEl: d.hasta, quedan: Math.round((Date.parse(d.hasta) - Date.parse(hoy())) / 86400000) }
    : { situacion: "CORTESIA", alDia: true, venceEl: null, cortaEl: null, quedan: null };
  return (
    <div className="space-y-5">
      <div className="-mt-5 overflow-x-clip pb-6"><Vigencia titulo={d.nombre} detalle={d.plan} suscripcion={suscripcion} className="mx-auto" /></div>
      <h3 className="font-bold">Mándale este mensaje a {d.persona.split(" ")[0]}</h3>
      <MensajeListo telefono={d.telefono} texto={invitacion({ nombre: d.persona, tienda: d.nombre, correo: d.correo, clave: d.clave }, ` Es gratis ${d.hasta ? `hasta el ${fechaCompleta(mediodia(d.hasta))}` : "para siempre"}.`)} />
      {d.clave && <p className="text-sm text-tinta-2">La contraseña se muestra solo ahora. Si se pierde, abre la tienda y crea otra.</p>}
    </div>
  );
}

/** Abrir una tienda para otra persona, sin que tenga que registrarse ni pagar. */
export function Regalar({ abierto, correo = "", alCerrar }: { abierto: boolean; correo?: string; alCerrar: () => void }) {
  const envio = useEnvio();
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const { data: planes } = useSWR<PlanAdmin[]>(abierto && "/superadmin/planes");
  const cerrar = () => { setHecho(null); envio.marcar({}); alCerrar(); };

  async function regalar(d: Datos, persona: string, plan: string) {
    const r = await envio.enviar(() => api<{ id: string; clave: string | null }>("/superadmin/regalo", "POST", d));
    if (!r.ok) return;
    setHecho({ ...d, persona, plan, clave: r.valor.clave });
    refrescarAdmin();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={cerrar} titulo={hecho ? `${hecho.nombre} ya funciona` : "Dar una tienda gratis"} descripcion={hecho ? undefined : "La tienda queda abierta en el momento, sin que tenga que pagar."}
      pie={hecho ? <Boton onClick={cerrar}>Listo</Boton> : <><Boton onClick={cerrar}>Cancelar</Boton><Boton type="submit" form="regalo" variante="primario" disabled={!planes} cargando={envio.enviando} icono={<GiftIcon size={18} aria-hidden />}>Dar la tienda</Boton></>}
    >
      {hecho ? <Listo d={hecho} /> : planes ? <Formulario planes={planes} correoInicial={correo} envio={envio} alEnviar={(...d) => void regalar(...d)} /> : <Huesos filas={4} />}
    </Cajon>
  );
}

/** El botón que lo abre, para el encabezado de una página. */
export function BotonRegalar() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton icono={<GiftIcon size={18} aria-hidden />} onClick={() => setAbierto(true)}>Dar una tienda gratis</Boton>
      <Regalar abierto={abierto} alCerrar={() => setAbierto(false)} />
    </>
  );
}
