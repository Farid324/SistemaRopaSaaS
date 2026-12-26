"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ElegirPlan } from "@/components/suscripcion/elegir-plan";
import { Boton } from "@/components/ui/boton";
import { Entrada } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { cuantas, fechaCompleta, hoy, mediodia, sumarDias } from "@/lib/formato";
import { CIUDADES } from "@/lib/ropa";
import type { Perfil, Plan } from "@/lib/tipos";
import { Titulo, useEntrada, useEnvioAcceso, useRotulo } from "./marco";

/** De cuenta a negocio en una sola pantalla. Al crearlo se entra directo al panel: elegir un plan no cobra nada. */
export function CrearNegocio({ perfil, planes, dias, tiendaInicial, planInicial }: { perfil: Perfil; planes: Plan[]; dias: number; tiendaInicial: string; planInicial: string }) {
  const entro = useEntrada();
  const rotular = useRotulo();
  const { enviando, errores, marcar, corregir, enviar } = useEnvioAcceso();
  const [listo, setListo] = useState(false);
  const [c, setC] = useState({ nombre: tiendaInicial, telefono: perfil.telefono ?? "", ciudad: "", planId: planes.some((p) => p.id === planInicial) ? planInicial : planes[0].id });
  const poner = (campo: keyof typeof c, valor: string) => { setC((a) => ({ ...a, [campo]: valor })); corregir(campo, "general"); };

  // El nombre se imprime en la cinta mientras se escribe
  const nombre = c.nombre.trim();
  useEffect(() => { rotular(nombre || null); }, [nombre, rotular]);
  useEffect(() => () => rotular(null), [rotular]);

  async function crear() {
    const faltan: Record<string, string> = {};
    if (nombre.length < 2) faltan.nombre = "Escribe el nombre de tu tienda";
    if (c.telefono.replace(/\D/g, "").length < 8) faltan.telefono = "Escribe tu número de celular. Ejemplo: 70000000";
    if (Object.keys(faltan).length) return marcar(faltan);
    const r = await enviar(() => api<Perfil>("/sesion/negocio", "POST", { ...c, nombre }));
    if (!r.ok) return;
    setListo(true);
    entro(r.valor);
  }

  return (
    <form noValidate data-ancha onSubmit={(e) => { e.preventDefault(); void crear(); }}>
      <Titulo detalle={dias > 0 ? <>Tienes <strong className="font-semibold text-tinta">{cuantas(dias, "día")} gratis</strong>, hasta el {fechaCompleta(mediodia(sumarDias(hoy(), dias)))}. Ahora no pagas nada.</> : "Entras a tu panel apenas lo creas. Se activa con tu primer pago, que haces desde ahí."}>Crea tu negocio</Titulo>
      <div className="space-y-5">
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
          <Entrada etiqueta="Nombre de tu tienda" name="organizacion" autoComplete="organization" autoFocus maxLength={80} value={c.nombre} alCambiar={(t) => poner("nombre", t)} error={errores.nombre} ayuda="Sale en tus comprobantes y en la web." className="sm:col-span-2" />
          <Entrada etiqueta="Tu WhatsApp" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={c.telefono} alCambiar={(t) => poner("telefono", t)} error={errores.telefono} ayuda="Lo verán tus clientes. Puedes cambiarlo después." />
          <Entrada etiqueta="Ciudad" opcional autoComplete="address-level2" autoCapitalize="words" maxLength={40} list="ciudades" value={c.ciudad} alCambiar={(t) => poner("ciudad", t)} error={errores.ciudad} ayuda="Para que te encuentren quienes buscan cerca." />
          <datalist id="ciudades">{CIUDADES.map((ciudad) => <option key={ciudad} value={ciudad} />)}</datalist>
        </div>
        <div>
          <ElegirPlan planes={planes} elegido={c.planId} alElegir={(id) => poner("planId", id)} error={errores.planId} />
          {dias > 0 && <p className="mt-1.5 text-sm text-tinta-2">Es el que vas a probar. Puedes cambiarlo mientras duren los días gratis.</p>}
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between gap-x-8 gap-y-4 max-sm:flex-col-reverse max-sm:items-stretch">
        <p className="max-w-[44ch] text-sm text-tinta-2">Al crearlo aceptas los <Link href="/terminos" target="_blank" className="enlace">términos</Link> y confirmas que tienes 18 años o más.</p>
        <Boton type="submit" variante="primario" tamano="grande" cargando={enviando || listo}>Crear mi negocio</Boton>
      </div>
    </form>
  );
}
