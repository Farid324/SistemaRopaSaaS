"use client";

import { useId, useState } from "react";
import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Area, Entrada, Interruptor } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import { CIUDADES } from "@/lib/ropa";
import type { Sucursal } from "@/lib/tipos";

/** Abrir una sucursal o cambiar sus datos. */
export function FormularioSucursal({ abierto, sucursal: s, alCerrar }: {
  abierto: boolean;
  /** null si es nueva. */
  sucursal: Sucursal | null;
  alCerrar: () => void;
}) {
  const id = useId();
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const [tocado, setTocado] = useState(false);
  const [c, setC] = useState(() => ({
    nombre: s?.nombre ?? "", ciudad: s?.ciudad ?? "", direccion: s?.direccion ?? "", detalles: s?.detalles ?? "", horarios: s ? (s.horarios ?? "") : "08:00 - 20:00",
    telefono: s?.telefono ?? "", maxAdministradores: s?.maxAdministradores ?? 2, estado: s?.estado === "CERRADO" ? ("CERRADO" as const) : ("ACTIVO" as const),
  }));
  const poner = <K extends keyof typeof c>(campo: K, valor: (typeof c)[K]) => { setC((a) => ({ ...a, [campo]: valor })); setTocado(true); corregir(campo); };

  async function guardar() {
    const faltan: Record<string, string> = {};
    if (c.nombre.trim().length < 2) faltan.nombre = "Escribe cómo se llama la sucursal";
    if (c.direccion.trim().length < 3) faltan.direccion = "Escribe dónde queda";
    if (Object.keys(faltan).length) return marcar(faltan);
    const r = await enviar(() => (s ? api(`/panel/sucursales/${s.id}`, "PUT", c) : api("/panel/sucursales", "POST", c)));
    if (!r.ok) return;
    refrescarPanel();
    toast.success(s ? "Cambios guardados" : `${c.nombre.trim()} agregada`);
    alCerrar();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={tocado && !enviando} titulo={s ? "Editar sucursal" : "Agregar sucursal"}
      pie={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form={id} variante="primario" cargando={enviando}>{s ? "Guardar cambios" : "Agregar sucursal"}</Boton></>}
    >
      <form id={id} noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        <Entrada etiqueta="Nombre" maxLength={80} placeholder="Sucursal Centro" value={c.nombre} alCambiar={(t) => poner("nombre", t)} error={errores.nombre} />
        <Entrada etiqueta="Ciudad" opcional maxLength={40} list={`${id}-ciudades`} autoCapitalize="words" value={c.ciudad} alCambiar={(t) => poner("ciudad", t)} error={errores.ciudad} ayuda="Con ella te encuentran quienes buscan por ciudad en la web." />
        <datalist id={`${id}-ciudades`}>{CIUDADES.map((ciudad) => <option key={ciudad} value={ciudad} />)}</datalist>
        <Entrada etiqueta="Dirección" maxLength={200} value={c.direccion} alCambiar={(t) => poner("direccion", t)} error={errores.direccion} ayuda="Sale en los comprobantes y en la tienda web." />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <Entrada etiqueta="Horario" opcional maxLength={80} placeholder="08:00 - 20:00" value={c.horarios} alCambiar={(t) => poner("horarios", t)} error={errores.horarios} />
          <Entrada etiqueta="WhatsApp" opcional type="tel" inputMode="tel" maxLength={20} placeholder="70000000" value={c.telefono} alCambiar={(t) => poner("telefono", t)} error={errores.telefono} />
        </div>
        <p className="-mt-3 text-sm text-tinta-2">Con el WhatsApp, quien vea una prenda en la web puede escribir a esta sucursal.</p>
        <Area etiqueta="Detalles" opcional maxLength={300} placeholder="Entrada por la galería, segundo piso…" value={c.detalles} alCambiar={(t) => poner("detalles", t)} error={errores.detalles} />

        <div className="flex items-center justify-between gap-4 border-t border-linea pt-5">
          <div>
            <p id={`${id}-max`} className="text-sm font-semibold">Máximo de administradores</p>
            <p className="mt-0.5 text-sm text-tinta-2">Cuántas personas pueden administrar esta sucursal.</p>
          </div>
          <div role="group" aria-labelledby={`${id}-max`} className="flex shrink-0 items-center rounded-control border border-control">
            <BotonIcono etiqueta="Uno menos" tamano="chico" disabled={c.maxAdministradores <= 1} onClick={() => poner("maxAdministradores", c.maxAdministradores - 1)}><MinusIcon size={16} weight="bold" aria-hidden /></BotonIcono>
            <output aria-live="polite" className="w-8 text-center font-semibold tabular-nums">{c.maxAdministradores}</output>
            <BotonIcono etiqueta="Uno más" tamano="chico" disabled={c.maxAdministradores >= 50} onClick={() => poner("maxAdministradores", c.maxAdministradores + 1)}><PlusIcon size={16} weight="bold" aria-hidden /></BotonIcono>
          </div>
        </div>
        <Interruptor etiqueta="Abierta al público" ayuda="Si la cierras un tiempo, sus prendas dejan de verse en la tienda web. Su equipo sigue trabajando normal." activo={c.estado === "ACTIVO"} alCambiar={(si) => poner("estado", si ? "ACTIVO" : "CERRADO")} />
      </form>
    </Cajon>
  );
}
