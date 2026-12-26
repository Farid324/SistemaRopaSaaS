"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Entrada, Segmentado, Selector } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { aNumero, bs, paraCampo } from "@/lib/formato";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import type { CajaDeSucursal } from "@/lib/tipos";

/** Cuánto cambio se deja cada día en la caja. Lo ponen quienes administran, una sola vez. */
export function FormularioCambio({ abierto, cajas, sucursal, alCerrar }: {
  abierto: boolean;
  /** Las de hoy: de ahí sale el que tienen puesto. */
  cajas: CajaDeSucursal[];
  /** La que se eligió, si hay varias. */
  sucursal: string;
  alCerrar: () => void;
}) {
  const { sucursalId, esDueno } = usePanel();
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const elDe = (s: string) => paraCampo(cajas.find((c) => c.sucursalId === s)?.cambio || null);
  const [cual, setCual] = useState(sucursal);
  const [monto, setMonto] = useState(() => elDe(sucursal));
  const [dias, setDias] = useState<"todos" | "hoy">("todos");
  const [tocado, setTocado] = useState(false);
  useEffect(() => { if (abierto) campo.current?.select(); }, [abierto]);

  async function guardar() {
    const n = monto.trim() ? aNumero(monto) : 0; // vacío: ya no se deja cambio
    if (!(n >= 0)) return marcar({ monto: "Escribe un monto, por ejemplo 100" });
    const r = await enviar(() => api("/panel/caja/cambio", "PUT", { monto: n, soloHoy: dias === "hoy", sucursalId: esDueno ? cual : undefined }));
    if (!r.ok) return;
    refrescarPanel();
    toast.success(n ? `${bs(n)} de cambio ${dias === "hoy" ? "solo por hoy" : "todos los días"}` : `Sin cambio ${dias === "hoy" ? "por hoy" : "en la caja"}`);
    alCerrar();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={tocado && !enviando} ancho="26rem" titulo="Cambio del día" descripcion="Lo que dejas en la caja para dar vuelto. De ahí salen también los gastos."
      pie={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form={id} variante="primario" cargando={enviando}>Guardar cambio</Boton></>}
    >
      <form id={id} noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        {!sucursalId && cajas.length > 1 && (
          <Selector etiqueta="Sucursal" value={cual} alCambiar={(s) => { setCual(s); setMonto(elDe(s)); }} error={errores.sucursalId} opciones={cajas.map((c) => ({ valor: c.sucursalId, texto: c.sucursal }))} />
        )}
        <Entrada ref={campo} etiqueta="¿Cuánto dejas?" antes="Bs" inputMode="decimal" maxLength={9} placeholder="100" value={monto} alCambiar={(t) => { setMonto(t); setTocado(true); corregir("monto"); }} error={errores.monto} />
        <div>
          <Segmentado etiqueta="¿Desde cuándo?" valor={dias} alCambiar={(d) => { setDias(d); setTocado(true); }} opciones={[{ valor: "todos", texto: "Todos los días" }, { valor: "hoy", texto: "Solo hoy" }]} />
          <p className="mt-1.5 text-sm text-tinta-2">{dias === "todos" ? "Vale desde hoy. Los días que ya pasaron quedan como estaban." : "Mañana vuelve solo al de siempre."}</p>
        </div>
      </form>
    </Cajon>
  );
}
