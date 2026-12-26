"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Credencial } from "@/components/personal/credencial";
import { Segmentado } from "@/components/ui/campos";
import { unir } from "@/lib/formato";
import { animar } from "@/lib/movimiento";
import type { Rol } from "@/lib/tipos";

type Cargo = Extract<Rol, "OWNER_PRINCIPAL" | "CO_OWNER" | "ADMINISTRADOR" | "EMPLEADO">;
const TAREAS = ["Vender", "Inventario", "Ventas y reportes", "Caja y gastos", "Personal", "Sucursales y plan"];
const NO = "Sin acceso";
/** Lo mismo que permite el sistema: si cambia en el backend, cambia aquí. */
const CARGOS: Record<Cargo, { corto: string; nombre: string; puede: string[] }> = {
  OWNER_PRINCIPAL: { corto: "Dueña", nombre: "Mariana Salas", puede: ["En todas las sucursales", "Todo", "De toda la tienda", "De todas las sucursales", "Todo el equipo", "Todo"] },
  CO_OWNER: { corto: "Co-dueño", nombre: "Rodrigo Antelo", puede: ["En todas las sucursales", "Todo", "De toda la tienda", "De todas las sucursales", "Administradores y empleados", "Todo"] },
  ADMINISTRADOR: { corto: "Administradora", nombre: "Lucía Medina", puede: ["En su sucursal", "El de su sucursal", "De su sucursal", "De su sucursal", "Sus empleados", NO] },
  EMPLEADO: { corto: "Empleado", nombre: "Andrés Rojas", puede: ["En su sucursal", "Lo consulta. Edita si le das permiso", "Solo sus ventas", "Ve la de hoy y anota gastos", NO, NO] },
};

export function Cargos({ tienda }: { tienda: string }) {
  const [cargo, setCargo] = useState<Cargo>("OWNER_PRINCIPAL");
  const { corto, nombre, puede } = CARGOS[cargo];
  const giro = useRef<HTMLDivElement>(null);
  const primera = useRef(true);
  // La credencial se da vuelta y muestra la de otra persona
  useLayoutEffect(() => {
    if (primera.current) { primera.current = false; return; }
    animar(giro.current, [{ transform: "perspective(900px) rotateY(-92deg)" }, { transform: "perspective(900px) rotateY(0deg)" }], { duration: 620, easing: getComputedStyle(document.documentElement).getPropertyValue("--resorte-vivo") });
  }, [cargo]);

  return (
    <section data-cinta="cargos" className="relative pt-28 pb-40 lg:pt-36 lg:pb-56" aria-labelledby="cargos">
      <div className="contenedor relative z-10 grid grid-cols-1 items-start gap-x-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div data-cuelga="credencial" className="mx-auto max-lg:-mt-10">
          <div ref={giro} className="origin-top">
            <Credencial key={cargo} persona={{ nombreCompleto: nombre, fotoPerfil: null, rol: cargo, estado: "ACTIVO", sucursal: cargo === "OWNER_PRINCIPAL" || cargo === "CO_OWNER" ? null : { nombre: "Casa matriz" } }} cargo={corto} tienda={tienda} correa="h-28 lg:h-44" className="lg:w-72" />
          </div>
        </div>
        <div className="mt-14 lg:mt-24">
          <h2 id="cargos" className="titular text-[clamp(2.25rem,5vw,4.5rem)]">Cada quien ve lo que le toca</h2>
          <div className="mt-8 max-w-full overflow-x-auto [scrollbar-width:none]">
            <Segmentado etiqueta="Cargo" etiquetaOculta className="w-max" valor={cargo} alCambiar={setCargo} opciones={(Object.keys(CARGOS) as Cargo[]).map((c) => ({ valor: c, texto: CARGOS[c].corto }))} />
          </div>
          <dl className="mt-4 divide-y divide-linea border-y border-linea" aria-live="polite">
            {TAREAS.map((t, i) => (
              <div key={t} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-6 py-3.5 text-base lg:text-lg">
                <dt className="font-semibold">{t}</dt>
                <dd key={cargo + puede[i]} className={unir("animate-[asomar_320ms_var(--salir)_backwards]", puede[i] === NO && "text-tinta-2 line-through decoration-peligro decoration-2")} style={{ animationDelay: `${i * 45}ms` }}>{puede[i]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
