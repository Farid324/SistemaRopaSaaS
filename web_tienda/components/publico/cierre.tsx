"use client";

import { useEffect, useRef } from "react";
import { BotonEnlace } from "@/components/ui/boton";
import { consulta } from "@/lib/api";
import { cuantas, unir } from "@/lib/formato";
import { quieto } from "@/lib/movimiento";

const CIFRAS = Array.from({ length: 24 }, (_, i) => i + 138);

/** El final de la cinta, enorme. Corre hacia un lado mientras se baja. */
export function Cierre({ tienda, dias }: { tienda: string; dias: number }) {
  const seccion = useRef<HTMLElement>(null);
  const corre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (quieto()) return;
    const s = seccion.current!;
    const cinta = corre.current!; // guardada: al salir de la página puede quedar un cuadro pendiente y la referencia ya estar vacía
    let cuadro = 0;
    let x = 0;
    const paso = () => {
      const meta = -(innerHeight - s.getBoundingClientRect().top) * 0.7;
      x = Math.abs(meta - x) < 0.3 ? meta : x + (meta - x) * 0.12;
      cinta.style.transform = `translateX(${x.toFixed(1)}px)`;
      cuadro = x === meta ? 0 : requestAnimationFrame(paso);
    };
    const alBajar = () => { if (!cuadro && s.getBoundingClientRect().top < innerHeight) cuadro = requestAnimationFrame(paso); };
    addEventListener("scroll", alBajar, { passive: true });
    return () => { removeEventListener("scroll", alBajar); cancelAnimationFrame(cuadro); };
  }, []);

  return (
    <section ref={seccion} className="relative z-10 overflow-clip bg-cinta text-impresion [--foco:var(--impresion)]" aria-labelledby="cierre">
      <div ref={corre} aria-hidden className="absolute inset-y-0 left-0 w-[240rem]">
        <span className="marcas absolute inset-x-0 top-0 h-14 -scale-y-100 [--mm:1rem] lg:h-20" />
        <span className="marcas absolute inset-x-0 bottom-0 h-14 [--mm:1rem] lg:h-20" />
        <div className="absolute bottom-16 left-0 flex lg:bottom-24">
          {CIFRAS.map((n) => <span key={n} className={unir("w-40 text-center text-5xl leading-none font-extrabold [font-stretch:62%] lg:text-6xl", n % 10 === 0 && "text-decena")}>{n}</span>)}
        </div>
      </div>
      <div className="contenedor relative flex flex-col items-start pt-32 pb-48 lg:pt-44 lg:pb-60">
        <h2 id="cierre" className="titular max-w-full text-[17vw] lg:text-[min(8.7vw,8rem)]">Crea&nbsp;tu negocio</h2>
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
          <BotonEnlace href={`/crear-negocio${consulta({ tienda })}`} tamano="grande" className="h-14! border-0! bg-impresion! px-8 text-cinta! hover:opacity-90">{tienda ? `Crear ${tienda}` : "Crear mi negocio"}</BotonEnlace>
          {dias > 0 && <p className="text-lg font-medium">Los primeros {cuantas(dias, "día")} son gratis.</p>}
        </div>
      </div>
    </section>
  );
}
