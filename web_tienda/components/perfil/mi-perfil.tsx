"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { SignOutIcon } from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { Credencial } from "@/components/personal/credencial";
import { Recorrido } from "@/components/personal/recorrido";
import { Boton } from "@/components/ui/boton";
import { Clave, Entrada } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { BotonesFoto } from "@/components/ui/foto";
import { SelectorTema } from "@/components/ui/tema";
import { api, mensajeDe } from "@/lib/api";
import { fechaCorta, NOMBRE_ROL } from "@/lib/formato";
import { useEnvio } from "@/lib/ganchos";
import { salir } from "@/lib/sesion";
import type { Perfil } from "@/lib/tipos";

/** La credencial de quien tiene la sesión abierta, con los botones para cambiar su foto. */
export function MiCredencial({ perfil, correa, className }: { perfil: Perfil; correa?: string; className?: string }) {
  const router = useRouter();
  const [foto, setFoto] = useState(perfil.fotoPerfil);
  async function cambiar(nueva: string | null) {
    try {
      const r = await api<{ fotoPerfil: string | null }>("/sesion/foto", "PUT", { foto: nueva });
      setFoto(r.fotoPerfil);
      toast.success(nueva ? "Foto cambiada" : "Foto quitada");
      router.refresh();
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }
  return (
    <div className={className}>
      <Credencial persona={{ ...perfil, fotoPerfil: foto }} tienda={perfil.empresa?.nombre ?? "Wearti"} correa={correa} className="mx-auto" />
      <BotonesFoto className="mt-8" tiene={!!foto} alCambiar={cambiar} lado={480} />
    </div>
  );
}

function Seccion({ titulo, detalle, children }: { titulo: string; detalle?: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-8 gap-y-4 border-b border-linea px-5 py-6 last:border-0 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-lg font-bold">{titulo}</h2>
        {detalle && <p className="mt-1 text-sm text-tinta-2">{detalle}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Datos({ perfil }: { perfil: Perfil }) {
  const router = useRouter();
  const { enviando, errores, corregir, enviar } = useEnvio();
  const [c, setC] = useState({ nombreCompleto: perfil.nombreCompleto, telefono: perfil.telefono ?? "", edad: perfil.edad ? String(perfil.edad) : "" });
  const poner = (campo: keyof typeof c, valor: string) => { setC((a) => ({ ...a, [campo]: valor })); corregir(campo); };
  const nombrePropio = ["OWNER_PRINCIPAL", "CLIENTE", "SUPER_ADMIN"].includes(perfil.rol);
  const cambio = c.nombreCompleto !== perfil.nombreCompleto || c.telefono !== (perfil.telefono ?? "") || c.edad !== (perfil.edad ? String(perfil.edad) : "");

  async function guardar() {
    const r = await enviar(() => api("/sesion/perfil", "PUT", c));
    if (!r.ok) return;
    toast.success("Datos guardados");
    router.refresh();
  }
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
      <Entrada
        etiqueta="Nombre completo" autoComplete="name" maxLength={120} readOnly={!nombrePropio} value={c.nombreCompleto} alCambiar={(t) => poner("nombreCompleto", t)} error={errores.nombreCompleto}
        ayuda={nombrePropio ? undefined : "Lo cambia quien administra tu tienda."}
      />
      <Entrada etiqueta="Correo" value={perfil.correo} readOnly ayuda="Es con el que entras. No se puede cambiar desde aquí." />
      <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-4">
        <Entrada etiqueta="Teléfono" opcional type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={c.telefono} alCambiar={(t) => poner("telefono", t)} error={errores.telefono} />
        <Entrada etiqueta="Edad" opcional inputMode="numeric" maxLength={3} value={c.edad} alCambiar={(t) => poner("edad", t.replace(/\D/g, ""))} error={errores.edad} />
      </div>
      {perfil.rol !== "CLIENTE" && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
          {[["CI", perfil.rol === "SUPER_ADMIN" ? null : perfil.ci], ["Cargo", NOMBRE_ROL[perfil.rol]], ["Tienda", perfil.empresa?.nombre], ["Sucursal", perfil.sucursal?.nombre], ["Desde", fechaCorta(perfil.fechaIngreso)]].map(([titulo, valor]) => valor && (
            <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium">{valor}</dd></div>
          ))}
        </dl>
      )}
      <Boton type="submit" variante="primario" disabled={!cambio} cargando={enviando}>Guardar datos</Boton>
    </form>
  );
}

function Contrasena() {
  const id = useId();
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const [c, setC] = useState({ contrasenaActual: "", nuevaContrasena: "" });
  const poner = (campo: keyof typeof c, valor: string) => { setC((a) => ({ ...a, [campo]: valor })); corregir(campo); };
  async function guardar() {
    if (!c.contrasenaActual) return marcar({ contrasenaActual: "Escribe tu contraseña actual" });
    if (c.nuevaContrasena.length < 6) return marcar({ nuevaContrasena: "Usa al menos 6 caracteres" });
    const r = await enviar(() => api("/sesion/contrasena", "POST", c));
    if (!r.ok) return;
    setC({ contrasenaActual: "", nuevaContrasena: "" });
    toast.success("Contraseña cambiada");
  }
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
      <Clave id={`${id}-a`} etiqueta="Contraseña actual" autoComplete="current-password" value={c.contrasenaActual} alCambiar={(t) => poner("contrasenaActual", t)} error={errores.contrasenaActual} ayuda={<Link href="/recuperar" className="enlace">No la recuerdo</Link>} />
      <Clave id={`${id}-n`} etiqueta="Contraseña nueva" autoComplete="new-password" value={c.nuevaContrasena} alCambiar={(t) => poner("nuevaContrasena", t)} error={errores.nuevaContrasena} ayuda="Al menos 6 caracteres." />
      <Boton type="submit" cargando={enviando}>Cambiar contraseña</Boton>
    </form>
  );
}

/** Todo lo que cada quien puede cambiar de su propia cuenta. */
export function MiPerfil({ perfil }: { perfil: Perfil }) {
  return (
    <div className="panel">
      <Seccion titulo="Tus datos"><Datos key={`${perfil.nombreCompleto}${perfil.telefono}${perfil.edad}`} perfil={perfil} /></Seccion>
      {perfil.empresaId && <Seccion titulo="Tu trabajo" detalle="Si te cambian de sucursal, lo que vendiste antes sigue siendo tuyo."><Recorrido usuario={perfil.id} propio /></Seccion>}
      <Seccion titulo="Contraseña" detalle="Al cambiarla se cierran tus sesiones en otros equipos."><Contrasena /></Seccion>
      <Seccion titulo="Apariencia" detalle="Automático sigue el tema de tu equipo."><SelectorTema className="max-w-sm" /></Seccion>
      <Seccion titulo="Sesión" detalle="Ciérrala si este equipo lo usa otra persona."><Boton icono={<SignOutIcon size={18} aria-hidden />} onClick={() => void salir()}>Cerrar sesión</Boton></Seccion>
    </div>
  );
}
