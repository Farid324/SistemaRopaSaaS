"use client";

import { useEffect, useId, useRef, useState } from "react";
import { bs, numero, unir } from "@/lib/formato";

/**
 * Precio máximo, medido con la cinta: se tira de la punta. Encima, cuántas prendas hay en cada
 * tramo, para ver dónde conviene parar.
 */
export function ReglaPrecio({ paso, tramos, valor, alCambiar, className }: {
  paso: number;
  tramos: number[];
  /** null = cualquier precio. */
  valor: number | null;
  alCambiar: (hasta: number | null) => void;
  className?: string;
}) {
  const id = useId();
  const [enMano, setEnMano] = useState<number | null>(null); // mientras se arrastra
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);

  const tope = paso * tramos.length;
  const hasta = Math.min(enMano ?? valor ?? tope, tope);
  const parte = (hasta / tope) * 100;
  const mayor = Math.max(...tramos, 1);
  const texto = hasta >= tope ? "Cualquiera" : `Hasta ${bs(hasta)}`;
  const suelta = enMano === null ? "duration-500 ease-resorte" : "duration-0";
  const cifras = tramos.flatMap((_, i) => ((i + 1) % 5 === 0 && i + 1 < tramos.length ? [i + 1] : []));
  const apretadas = cifras.length * numero(tope).length > 30; // en pantallas angostas quedan solo las decenas
  const escala = (viva: boolean) => cifras.map((n) => (
    <span
      key={n} style={{ left: `${(n / tramos.length) * 100}%` }}
      className={unir("absolute bottom-1 -translate-x-1/2 text-xl leading-none font-extrabold transition-opacity duration-150 [font-stretch:68%]", viva && n % 10 === 0 && "text-decena", n % 10 !== 0 && (apretadas ? "@max-lg:hidden" : "@max-xs:hidden"), n * paso === hasta && "opacity-0")}
    >{numero(n * paso)}</span>
  ));

  function mover(n: number) {
    setEnMano(n);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => { setEnMano(null); alCambiar(n >= tope ? null : n); }, 260);
  }

  return (
    <div className={unir("min-w-0", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-semibold">Precio</label>
        <output htmlFor={id} className="font-bold tabular-nums">{texto}</output>
      </div>
      <div className="@container relative mt-1">
        <div aria-hidden className="flex h-12 gap-0.5">
          {tramos.map((n, i) => (
            <span key={i} className="min-w-0 flex-1 overflow-clip">
              <span
                className={unir("barra block h-full rounded-t-[3px]", (i + 1) * paso <= hasta ? "bg-tinta" : "bg-control/35")}
                style={{ "--baja": `${n ? 100 - Math.max((n / mayor) * 100, 8) : 100}%`, "--turno": i } as React.CSSProperties}
              />
            </span>
          ))}
        </div>
        <div className="relative h-11">
          <input
            id={id} type="range" min={paso} max={tope} step={paso} value={hasta} aria-valuetext={texto} onChange={(e) => mover(Number(e.target.value))}
            className="tirador peer absolute inset-y-0 -left-3.5 z-10 w-[calc(100%+1.75rem)]"
          />
          <div aria-hidden className="absolute inset-0 rounded-sm bg-linea/70 text-tinta-2">{escala(false)}</div>
          <div aria-hidden className={unir("absolute inset-0 rounded-l-sm bg-cinta text-impresion transition-[clip-path]", suelta)} style={{ clipPath: `inset(0 ${100 - parte}% 0 0)` }}>
            <span className="marcas absolute inset-x-0 top-0 h-3 -scale-y-100" style={{ "--mm": `calc(100cqi / ${tramos.length})` } as React.CSSProperties} />
            <span className="absolute bottom-1.5 left-2 text-sm leading-none font-bold [font-stretch:75%]">Bs</span>
            {escala(true)}
          </div>
          {/* La punta de metal: de aquí se tira */}
          <div aria-hidden className={unir("pointer-events-none absolute inset-y-0 left-0 transition-transform peer-focus-visible:[&>span]:outline-2 peer-focus-visible:[&>span]:outline-offset-2 peer-focus-visible:[&>span]:outline-foco", suelta)} style={{ transform: `translateX(${parte}cqi)` }}>
            <span className="absolute -inset-y-1 left-0 w-3.5 -translate-x-1/2 rounded-sm bg-control ring-2 ring-fondo"><span className="absolute inset-y-2.5 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-white/80" /></span>
          </div>
        </div>
      </div>
    </div>
  );
}
