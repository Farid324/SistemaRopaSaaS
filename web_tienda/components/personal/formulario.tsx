"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada, Interruptor, Segmentado, Selector } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { Nota } from "@/components/ui/estados";
import { api, ErrorApi } from "@/lib/api";
import { NOMBRE_ROL } from "@/lib/formato";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import type { Persona, Rol } from "@/lib/tipos";

const PUEDE: Partial<Record<Rol, string>> = {
  EMPLEADO: "Vende y ve sus propias ventas y el inventario de su sucursal.",
  ADMINISTRADOR: "Maneja el inventario, las ventas y al personal de su sucursal.",
  CO_OWNER: "Ve y maneja todas las sucursales, igual que tú, menos a otros co-dueños.",
};

/** Registrar a alguien o corregir sus datos. */
export function FormularioPersona({ abierto, persona, cargos, alCerrar, alGuardar }: {
  abierto: boolean;
  /** null si es alguien nuevo. */
  persona: Persona | null;
  cargos: Rol[];
  alCerrar: () => void;
  alGuardar: (p: Persona) => void;
}) {
  const { esDueno, sucursales, sucursalId } = usePanel();
  const id = useId();
  const confirmar = useConfirmar();
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const [tocado, setTocado] = useState(false);
  const [c, setC] = useState(() => ({
    nombreCompleto: persona?.nombreCompleto ?? "", ci: persona?.ci ?? "", correo: persona?.correo ?? "", telefono: persona?.telefono ?? "", edad: persona?.edad ? String(persona.edad) : "",
    rol: persona?.rol ?? ("EMPLEADO" as Rol), sucursalId: persona ? (persona.sucursalId ?? "") : sucursalId || (sucursales.length === 1 ? sucursales[0].id : ""),
    permisoEditarPrendas: persona?.permisoEditarPrendas ?? false,
  }));
  const poner = <K extends keyof typeof c>(campo: K, valor: (typeof c)[K]) => {
    setC((a) => ({ ...a, [campo]: valor }));
    setTocado(true);
    corregir(campo, ...(campo === "sucursalId" ? ["rol"] : []));
  };
  const pideSucursal = esDueno && c.rol !== "CO_OWNER";

  async function guardar() {
    const faltan: Record<string, string> = {};
    if (c.nombreCompleto.trim().length < 3) faltan.nombreCompleto = "Escribe el nombre completo";
    if (c.ci.trim().length < 5) faltan.ci = "Escribe el número de CI";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.correo.trim())) faltan.correo = "Escribe un correo como nombre@correo.com";
    if (pideSucursal && !c.sucursalId) faltan.sucursalId = "Elige en qué sucursal trabajará";
    if (Object.keys(faltan).length) return marcar(faltan);

    const datos = { ...c, sucursalId: pideSucursal ? c.sucursalId : null, permisoEditarPrendas: c.rol === "EMPLEADO" && c.permisoEditarPrendas };
    const r = await enviar(() => (persona ? api<Persona>(`/panel/usuarios/${persona.id}`, "PUT", datos) : api<Persona>("/panel/usuarios", "POST", datos)));
    let guardada = r.ok ? r.valor : null;

    // Ya trabajó aquí: se le puede devolver su cuenta con estos datos
    const antigua = !r.ok && r.error instanceof ErrorApi ? (r.error.datos.reactivateId as string | undefined) : undefined;
    if (!guardada && antigua && (await confirmar({ titulo: "Esta persona ya trabajó aquí", detalle: `${(r as { error: ErrorApi }).error.message} Conserva sus ventas anteriores y entra otra vez con su CI.`, accion: "Reactivar su cuenta" }))) {
      const otra = await enviar(() => api<Persona>(`/panel/usuarios/${antigua}/reactivar`, "POST", datos));
      if (otra.ok) guardada = otra.valor;
    }
    if (!guardada) return;
    refrescarPanel();
    toast.success(persona ? "Cambios guardados" : `${guardada.nombreCompleto.split(" ")[0]} ya es parte del equipo`);
    alGuardar(guardada);
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={tocado && !enviando} titulo={persona ? "Editar persona" : "Agregar persona"}
      pie={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form={id} variante="primario" cargando={enviando}>{persona ? "Guardar cambios" : "Agregar persona"}</Boton></>}
    >
      <form id={id} noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        {cargos.length > 1 && (
          <div>
            <Segmentado etiqueta="Cargo" valor={c.rol} alCambiar={(rol) => poner("rol", rol)} opciones={[...cargos].reverse().map((valor) => ({ valor, texto: NOMBRE_ROL[valor] }))} />
            {errores.rol ? <p role="alert" className="mt-1.5 text-sm text-peligro">{errores.rol}</p> : <p className="mt-1.5 text-sm text-tinta-2">{PUEDE[c.rol]}</p>}
          </div>
        )}
        {pideSucursal && (
          <Selector etiqueta="Sucursal" value={c.sucursalId} alCambiar={(s) => poner("sucursalId", s)} error={errores.sucursalId} ayuda={persona?.sucursalId && c.sucursalId !== persona.sucursalId ? "Lo que ya vendió queda guardado donde lo vendió." : undefined} opciones={[...(c.sucursalId ? [] : [{ valor: "", texto: "Elige una sucursal" }]), ...sucursales.map((s) => ({ valor: s.id, texto: s.nombre }))]} />
        )}
        <Entrada etiqueta="Nombre completo" maxLength={120} autoCapitalize="words" value={c.nombreCompleto} alCambiar={(t) => poner("nombreCompleto", t)} error={errores.nombreCompleto} />
        <Entrada
          etiqueta="Número de CI" maxLength={20} value={c.ci} alCambiar={(t) => poner("ci", t)} error={errores.ci}
          ayuda={persona ? undefined : "Será su contraseña la primera vez. Al entrar tendrá que cambiarla."}
        />
        <Entrada etiqueta="Correo" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={160} value={c.correo} alCambiar={(t) => poner("correo", t)} error={errores.correo} ayuda="Con este correo entra al sistema." />
        <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-4">
          <Entrada etiqueta="Teléfono" opcional type="tel" inputMode="tel" maxLength={20} value={c.telefono} alCambiar={(t) => poner("telefono", t)} error={errores.telefono} />
          <Entrada etiqueta="Edad" opcional inputMode="numeric" maxLength={3} value={c.edad} alCambiar={(t) => poner("edad", t.replace(/\D/g, ""))} error={errores.edad} />
        </div>
        {c.rol === "EMPLEADO" && <Interruptor etiqueta="Puede agregar y editar prendas" ayuda="Sin este permiso solo vende y consulta." activo={c.permisoEditarPrendas} alCambiar={(v) => poner("permisoEditarPrendas", v)} />}
      </form>
    </Cajon>
  );
}
