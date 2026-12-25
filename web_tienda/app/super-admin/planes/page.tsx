"use client";

import { useState } from "react";
import useSWR from "swr";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { Cobro } from "@/components/admin/cobro";
import { EditarPlan } from "@/components/admin/editar-plan";
import { Pagina } from "@/components/panel/marco";
import { cabenLosDias, contrasteDe, Etiqueta, etiquetaDeDias, etiquetaDePlan } from "@/components/suscripcion/etiqueta";
import { Boton } from "@/components/ui/boton";
import { ErrorCarga } from "@/components/ui/estados";
import { cuantas, unir } from "@/lib/formato";
import { incluye } from "@/lib/planes";
import type { Ajustes, PlanAdmin } from "@/lib/tipos";

const enUso = (n: number) => (n ? `Lo ${n === 1 ? "tiene" : "tienen"} ${cuantas(n, "tienda")}` : "Todavía nadie lo tiene");

export default function Planes() {
  const { data, error, mutate } = useSWR<PlanAdmin[]>("/superadmin/planes");
  const { data: ajustes } = useSWR<Ajustes>("/tienda/ajustes");
  const [editando, setEditando] = useState<{ n: number; id: string; abierto: boolean }>({ n: 0, id: "", abierto: false });

  const ofrecidos = data?.filter((p) => p.visible) ?? [];
  const guardados = data?.filter((p) => !p.visible) ?? [];
  const dias = ajustes?.diasPrueba ?? 0;
  const conDias = cabenLosDias(dias, ofrecidos.length);
  const lugarDe = (p: PlanAdmin) => (ofrecidos.includes(p) ? ofrecidos.indexOf(p) : ofrecidos.length) + (conDias ? 1 : 0);
  const plan = data?.find((p) => p.id === editando.id);
  const editar = (p: PlanAdmin) => setEditando({ n: editando.n + 1, id: p.id, abierto: true });

  return (
    <Pagina titulo="Planes y cobro" detalle="Tus planes tal como los ve la gente en la portada. Cambia el precio, pon una rebaja o agranda lo que incluyen.">
      {error && !data ? <div className="panel"><ErrorCarga error={error} reintentar={() => void mutate()} /></div> : (
        <div className="-mx-4 sm:-mx-7">
          <span aria-hidden className="relative block h-9 bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-3" /></span>
          <ul className="flex min-h-[41rem] gap-6 overflow-x-auto overflow-y-clip px-4 pb-14 [scrollbar-width:none] sm:px-7 lg:gap-10">
            {conDias && data && (
              <li>
                <Etiqueta {...etiquetaDeDias(dias)} lugar={0} hilo="h-16" className="w-70">
                  <Boton ancho className={unir("mt-7 border-0! hover:opacity-90", contrasteDe(0))} icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => { const campo = document.getElementById("dias-gratis"); campo?.focus({ preventScroll: true }); campo?.scrollIntoView({ block: "center", behavior: "smooth" }); }}>Cambiar los días</Boton>
                  <p className="mt-2.5 text-center text-sm">Los recibe cada tienda nueva</p>
                </Etiqueta>
              </li>
            )}
            {ofrecidos.map((p) => (
              <li key={p.id}>
                <Etiqueta {...etiquetaDePlan(p, lugarDe(p))} lugar={lugarDe(p)} hilo="h-16" className="w-70">
                  <Boton ancho className={unir("mt-7 border-0! hover:opacity-90", contrasteDe(lugarDe(p)))} icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => editar(p)}>Editar</Boton>
                  <p className="mt-2.5 text-center text-sm">{enUso(p.tiendas)}</p>
                </Etiqueta>
              </li>
            ))}
          </ul>
        </div>
      )}

      {guardados.length > 0 && (
        <section aria-labelledby="guardados">
          <h2 id="guardados" className="text-xl font-bold">Los que ya no ofreces</h2>
          <ul className="panel mt-4 divide-y divide-linea overflow-clip">
            {guardados.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
                <div className="min-w-0 flex-1"><p className="text-base font-semibold">{p.nombre}</p><p className="text-sm text-tinta-2">{incluye(p).join(", ")}. {enUso(p.tiendas)}.</p></div>
                <Boton icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => editar(p)}>Editar</Boton>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Cobro />
      {plan && <EditarPlan key={editando.n} plan={plan} lugar={lugarDe(plan)} abierto={editando.abierto} alCerrar={() => setEditando({ ...editando, abierto: false })} />}
    </Pagina>
  );
}
