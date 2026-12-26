"use client";

import { useEffect, useId, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada, Selector, Toques } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api, consulta } from "@/lib/api";
import { aNumero, bs, enMinuscula, hoy } from "@/lib/formato";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import type { CajaDelDia } from "@/lib/tipos";

const MOTIVOS = ["Almuerzo", "Refresco", "Pasajes", "Bolsas"];

/** Anotar algo que se pagó con el dinero de la caja. Lo usa cualquiera del equipo, también desde Vender. */
export function FormularioGasto({ abierto, dia: inicial, sucursal = "", alCerrar }: {
  abierto: boolean;
  /** El día que se está mirando, si no es hoy. */
  dia?: string;
  /** De qué caja sale, si ya se sabe. */
  sucursal?: string;
  alCerrar: () => void;
}) {
  const { sucursales, sucursalId, puedeAdministrar } = usePanel();
  const id = useId();
  const monto = useRef<HTMLInputElement>(null);
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const [tocado, setTocado] = useState(false);
  const [c, setC] = useState(() => ({ monto: "", motivo: "", factura: "", dia: inicial ?? hoy(), sucursalId: sucursalId || sucursal || (sucursales.length === 1 ? sucursales[0].id : "") }));
  const [escribiendo, setEscribiendo] = useState(false);
  const poner = (campo: keyof typeof c, valor: string) => { setC((a) => ({ ...a, [campo]: valor })); setTocado(true); corregir(campo); };
  // Casi siempre se abre para escribir un número y salir. Si hay que decir de qué caja, se empieza por ahí
  const directo = abierto && !!c.sucursalId;
  useEffect(() => { if (directo && document.activeElement?.tagName !== "SELECT") monto.current?.focus(); }, [directo]);

  const pideSucursal = !sucursalId && sucursales.length > 1;
  const { data } = useSWR<CajaDelDia>(abierto && c.dia ? `/panel/caja${consulta({ dia: c.dia === hoy() ? "" : c.dia, sucursalId })}` : null);
  const caja = data?.cajas.find((x) => x.sucursalId === c.sucursalId);
  const gasta = aNumero(c.monto) || 0;
  const pasa = !!caja && caja.cambio > 0 && caja.gastado + gasta > caja.cambio;

  async function guardar() {
    const faltan: Record<string, string> = {};
    if (!(gasta > 0)) faltan.monto = "Escribe cuánto se gastó";
    if (c.motivo.trim().length < 2) faltan.motivo = "Elige en qué, o escríbelo";
    if (!c.dia) faltan.dia = "Elige el día";
    if (pideSucursal && !c.sucursalId) faltan.sucursalId = "Elige de qué caja salió";
    if (Object.keys(faltan).length) return marcar(faltan);
    const r = await enviar(() => api("/panel/caja/gastos", "POST", { ...c, monto: gasta, sucursalId: c.sucursalId || undefined }));
    if (!r.ok) return;
    refrescarPanel();
    toast.success(`Anotado: ${bs(gasta)} en ${enMinuscula(c.motivo.trim())}`);
    alCerrar();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={tocado && !enviando} ancho="26rem" titulo="Anotar gasto" descripcion="Lo que se pagó con el dinero de la caja."
      pie={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form={id} variante="primario" cargando={enviando}>Anotar gasto</Boton></>}
    >
      <form id={id} noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        {pideSucursal && (
          <Selector etiqueta="¿De qué caja salió?" value={c.sucursalId} alCambiar={(s) => poner("sucursalId", s)} error={errores.sucursalId} opciones={[...(c.sucursalId ? [] : [{ valor: "", texto: "Elige una sucursal" }]), ...sucursales.map((s) => ({ valor: s.id, texto: s.nombre }))]} />
        )}
        <Entrada
          ref={monto} etiqueta="¿Cuánto?" antes="Bs" inputMode="decimal" maxLength={9} placeholder="20" value={c.monto} alCambiar={(t) => poner("monto", t)} error={errores.monto}
          ayuda={!caja?.cambio ? undefined : pasa ? <span className="font-medium text-aviso">Con este, los gastos pasan los {bs(caja.cambio)} de cambio.</span> : caja.gastado ? `Ya van ${bs(caja.gastado)} de los ${bs(caja.cambio)} de cambio.` : `Hay ${bs(caja.cambio)} de cambio.`}
        />
        <div>
          <p className="mb-1.5 text-sm font-semibold">¿En qué?</p>
          <Toques
            etiqueta="¿En qué?" valor={escribiendo ? "otro" : c.motivo} opciones={[...MOTIVOS, "otro"].map((valor) => ({ valor, texto: valor === "otro" ? "Otra cosa" : valor }))}
            alElegir={(m) => { setEscribiendo(m === "otro"); poner("motivo", m === "otro" ? "" : m); }}
          />
          {escribiendo && <input aria-label="En qué se gastó" autoFocus maxLength={80} placeholder="Cinta adhesiva" value={c.motivo} onChange={(e) => poner("motivo", e.target.value)} aria-invalid={errores.motivo ? true : undefined} className="campo mt-2" />}
          {errores.motivo && <p role="alert" className="mt-1.5 text-sm text-peligro">{errores.motivo}</p>}
        </div>
        <Entrada etiqueta="N.º de factura o recibo" opcional maxLength={40} value={c.factura} alCambiar={(t) => poner("factura", t)} error={errores.factura} ayuda="Si te dieron uno. Sale en el reporte del mes." />
        {puedeAdministrar && <Entrada etiqueta="Día" type="date" max={hoy()} value={c.dia} alCambiar={(d) => poner("dia", d)} error={errores.dia} />}
      </form>
    </Cajon>
  );
}
