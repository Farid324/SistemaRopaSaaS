"use client";

import { useId, useState } from "react";
import { useSWRConfig } from "swr";
import { toast } from "sonner";
import { Etiqueta, etiquetaDePlan } from "@/components/suscripcion/etiqueta";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Casilla, Entrada, Interruptor } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api } from "@/lib/api";
import { aNumero, cuantas, hoy, numero, paraCampo } from "@/lib/formato";
import { refrescarAdmin, useEnvio } from "@/lib/ganchos";
import { SIN_LIMITE } from "@/lib/planes";
import type { Meses, Plan, PlanAdmin } from "@/lib/tipos";

const sigue = (pct: number, hasta: string | null) => pct > 0 && (!hasta || hasta >= hoy());

function camposDe(p: PlanAdmin) {
  const conRebaja = sigue(p.rebajaPct, p.rebajaHasta); // la que ya terminó no se arrastra a la próxima
  return {
    nombre: p.nombre, novedad: p.novedad ?? "", visible: p.visible, accesoWeb: p.accesoWeb,
    precioBsMensual: paraCampo(p.precioBsMensual || null), precioBsTrimestral: paraCampo(p.precioBsTrimestral), precioBsAnual: paraCampo(p.precioBsAnual),
    rebajaPct: conRebaja ? String(p.rebajaPct) : "", rebajaHasta: (conRebaja && p.rebajaHasta) || "",
    limitePrendas: String(p.limitePrendas), limiteSucursal: String(p.limiteSucursal), limiteEmpleados: String(p.limiteEmpleados),
  };
}
type Campos = ReturnType<typeof camposDe>;
type Texto = { [K in keyof Campos]: Campos[K] extends string ? K : never }[keyof Campos];

const PRECIOS = [["precioBsMensual", "1 mes", 1], ["precioBsTrimestral", "3 meses", 3], ["precioBsAnual", "1 año", 12]] as const satisfies [Texto, string, Meses][];

/** El plan como quedaría, para verlo antes de guardar. La cuenta de la rebaja es la misma que hace el backend. */
function comoQueda(p: PlanAdmin, c: Campos): Plan {
  const pct = Number(c.rebajaPct);
  const rebaja = pct <= 90 && sigue(pct, c.rebajaHasta) ? { pct, hasta: c.rebajaHasta || null } : null;
  return {
    id: p.id, nombre: c.nombre.trim() || "Sin nombre", visible: c.visible, novedad: c.novedad.trim() || null, accesoWeb: c.accesoWeb, rebaja,
    limitePrendas: Number(c.limitePrendas), limiteSucursal: Number(c.limiteSucursal), limiteEmpleados: Number(c.limiteEmpleados),
    precios: PRECIOS.flatMap(([campo, , meses]) => {
      const lista = aNumero(c[campo]);
      return lista > 0 ? [{ meses, lista, final: rebaja ? Math.max(1, Math.round((lista * (100 - pct)) / 100)) : lista }] : [];
    }),
  };
}

/** Todo lo que se puede cambiar de un plan, con su etiqueta al lado tal como la verá la gente. */
export function EditarPlan({ plan: p, lugar, abierto, alCerrar }: { plan: PlanAdmin; /** Dónde cuelga: decide su papel y su talla. */ lugar: number; abierto: boolean; alCerrar: () => void }) {
  const id = useId();
  const { mutate } = useSWRConfig();
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const [c, setC] = useState(() => camposDe(p));
  const cambio = JSON.stringify(c) !== JSON.stringify(camposDe(p));
  const poner = (campo: keyof Campos, valor: string | boolean) => { setC((a) => ({ ...a, [campo]: valor })); corregir(campo); };
  const texto = (campo: Texto) => ({ value: c[campo], alCambiar: (t: string) => poner(campo, t), error: errores[campo] });
  const cifras = (campo: Texto) => ({ ...texto(campo), inputMode: "numeric" as const, alCambiar: (t: string) => poner(campo, t.replace(/\D/g, "")) });

  const crecio = Number(c.limitePrendas) > p.limitePrendas;
  const sugerencia = `Ahora ${numero(Number(c.limitePrendas))} prendas, antes ${numero(p.limitePrendas)}`;

  async function guardar() {
    const f: Record<string, string> = {};
    if (c.nombre.trim().length < 3) f.nombre = "Escribe un nombre";
    for (const [campo] of PRECIOS) if (c[campo].trim() && !(aNumero(c[campo]) >= 0)) f[campo] = "Escribe un monto";
    if (c.visible && !(aNumero(c.precioBsMensual) > 0)) f.precioBsMensual = "Escribe cuánto cuesta";
    if (Number(c.rebajaPct) > 90) f.rebajaPct = "Hasta 90 %";
    if (Number(c.rebajaPct) && c.rebajaHasta && c.rebajaHasta < hoy()) f.rebajaHasta = "Ese día ya pasó";
    for (const campo of ["limitePrendas", "limiteSucursal", "limiteEmpleados"] as const) if (!(Number(c[campo]) >= 1)) f[campo] = "Escribe un número";
    if (Object.keys(f).length) return marcar(f);
    const precio = (t: string) => (t.trim() ? aNumero(t) : null);
    const r = await enviar(() => api(`/superadmin/planes/${p.id}`, "PUT", {
      ...c, nombre: c.nombre.trim(), novedad: c.novedad.trim(), rebajaPct: Number(c.rebajaPct),
      precioBsMensual: precio(c.precioBsMensual) ?? 0, precioBsTrimestral: precio(c.precioBsTrimestral), precioBsAnual: precio(c.precioBsAnual),
      limitePrendas: Number(c.limitePrendas), limiteSucursal: Number(c.limiteSucursal), limiteEmpleados: Number(c.limiteEmpleados),
    }));
    if (!r.ok) return;
    toast.success(`${c.nombre.trim()} guardado`);
    void mutate("/tienda/planes");
    refrescarAdmin();
    alCerrar();
  }

  const limite = (campo: "limiteSucursal" | "limiteEmpleados", etiqueta: string) => {
    const sin = Number(c[campo]) >= SIN_LIMITE;
    return (
      <div>
        <Entrada etiqueta={etiqueta} maxLength={3} {...cifras(campo)} value={sin ? "" : c[campo]} placeholder={sin ? "Sin límite" : undefined} disabled={sin} />
        <Casilla className="mt-2" checked={sin} onChange={(e) => poner(campo, e.target.checked ? String(SIN_LIMITE) : "1")}>Sin límite</Casilla>
      </div>
    );
  };

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={cambio && !enviando} ancho="60rem" titulo={`Editar ${p.nombre}`}
      descripcion={p.tiendas ? `Lo ${p.tiendas === 1 ? "tiene" : "tienen"} ${cuantas(p.tiendas, "tienda")}. Los límites cambian ahora; el precio, desde su próximo pago.` : "Ninguna tienda lo tiene todavía."}
      pie={<><Boton onClick={alCerrar}>Cancelar</Boton><Boton type="submit" form={id} variante="primario" cargando={enviando} disabled={!cambio}>Guardar plan</Boton></>}
    >
      <div className="grid gap-8 md:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="max-md:order-1 md:sticky md:top-0 md:self-start">
          <p className="mb-1.5 text-sm font-semibold">Así la verán en la portada</p>
          <div className="overflow-clip rounded-panel bg-fondo pb-10">
            <span aria-hidden className="relative block h-6 bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-2.5" /></span>
            <Etiqueta {...etiquetaDePlan(comoQueda(p, c), lugar)} lugar={lugar} hilo="h-16" className="mx-auto w-70" />
          </div>
        </div>

        <form id={id} noValidate className="space-y-7" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
          <Entrada etiqueta="Nombre" maxLength={40} {...texto("nombre")} />

          <fieldset>
            <legend className="mb-3 text-lg font-bold">Precio</legend>
            <div className="grid grid-cols-3 gap-3">{PRECIOS.map(([campo, etiqueta]) => <Entrada key={campo} etiqueta={etiqueta} antes="Bs" inputMode="decimal" {...texto(campo)} />)}</div>
            <p className="mt-1.5 text-sm text-tinta-2">Deja vacío el tiempo que no quieras vender.</p>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-lg font-bold">Rebaja</legend>
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
              <Entrada etiqueta="Porcentaje" maxLength={2} placeholder="0" {...cifras("rebajaPct")} despues={<span aria-hidden className="pr-2 text-tinta-2">%</span>} />
              <Entrada etiqueta="Hasta el" opcional type="date" min={hoy()} disabled={!Number(c.rebajaPct)} {...texto("rebajaHasta")} value={Number(c.rebajaPct) ? c.rebajaHasta : ""} />
            </div>
            <p className="mt-1.5 text-sm text-tinta-2">Baja todos los precios de este plan. Sin fecha, dura hasta que la quites.</p>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-lg font-bold">Lo que incluye</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Entrada etiqueta="Prendas" maxLength={7} className="max-sm:col-span-2" {...cifras("limitePrendas")} ayuda="Sin contar las vendidas." />
              {limite("limiteSucursal", "Sucursales")}
              {limite("limiteEmpleados", "Empleados")}
            </div>
            <div className="mt-4"><Interruptor etiqueta="Catálogo en la web" activo={c.accesoWeb} alCambiar={(si) => poner("accesoWeb", si)} /></div>
          </fieldset>

          <div>
            <Entrada etiqueta="Lo nuevo" opcional maxLength={60} placeholder="Ahora con más sucursales" {...texto("novedad")} ayuda="Una línea que resalta en su etiqueta. Bórrala cuando deje de ser novedad." />
            {crecio && c.novedad !== sugerencia && <button type="button" className="enlace mt-1.5 text-left text-sm font-semibold" onClick={() => poner("novedad", sugerencia)}>Poner “{sugerencia}”</button>}
          </div>

          <div>
            <Interruptor etiqueta="Se ofrece en la portada" ayuda="Si lo apagas, nadie nuevo puede elegirlo. Las tiendas que ya lo tienen lo conservan." activo={c.visible} alCambiar={(si) => poner("visible", si)} />
            {errores.visible && <p role="alert" className="mt-1.5 text-sm text-peligro">{errores.visible}</p>}
          </div>
        </form>
      </div>
    </Cajon>
  );
}
