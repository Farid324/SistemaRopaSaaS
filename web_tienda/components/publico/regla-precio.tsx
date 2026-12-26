"use client";

import { type PointerEvent as Puntero, useEffect, useId, useRef, useState } from "react";
import { textoPrecio } from "@/lib/catalogo";
import { numero, unir } from "@/lib/formato";

/**
 * Entre qué precios, medido con la cinta: se tira de cualquiera de las dos puntas. Encima, cuántas
 * prendas hay en cada tramo, para ver dónde conviene parar.
 */
export function ReglaPrecio({ paso, tramos, desde, hasta, alCambiar, className }: {
  paso: number;
  tramos: number[];
  /** null = sin límite por ese lado. */
  desde: number | null;
  hasta: number | null;
  alCambiar: (desde: number | null, hasta: number | null) => void;
  className?: string;
}) {
  const id = useId();
  const [enMano, setEnMano] = useState<[number, number] | null>(null); // mientras se arrastra
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const riel = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(espera.current), []);

  const n = tramos.length;
  const tope = paso * n;
  const [a, b] = enMano ?? [Math.min(desde ?? 0, tope - paso), Math.min(hasta ?? tope, tope)];
  const mayor = Math.max(...tramos, 1);
  const real = (x: number, y: number) => [x > 0 ? x : null, y < tope ? y : null] as const;
  const suelta = enMano === null ? "duration-500 ease-resorte" : "duration-0";
  const cifras = tramos.flatMap((_, i) => ((i + 1) % 5 === 0 && i + 1 < n ? [i + 1] : []));
  const apretadas = cifras.length * numero(tope).length > 30; // en pantallas angostas quedan solo las decenas
  const escala = (viva: boolean) => cifras.map((k) => (
    <span
      key={k} style={{ left: `${(k / n) * 100}%` }}
      className={unir("absolute bottom-1 -translate-x-1/2 text-xl leading-none font-extrabold transition-opacity duration-150 [font-stretch:68%]", viva && k % 10 === 0 && "text-decena", k % 10 !== 0 && (apretadas ? "@max-lg:hidden" : "@max-xs:hidden"), (k * paso === b || k * paso === a) && "opacity-0")}
    >{numero(k * paso)}</span>
  ));

  function mover(x: number, y: number) {
    setEnMano([x, y]);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => { setEnMano(null); alCambiar(...real(x, y)); }, 260);
  }
  const deIzquierda = (v: number) => mover(Math.min(v, b - paso), b);
  const deDerecha = (v: number) => mover(a, Math.max(v, a + paso));

  /** Tocar la cinta en cualquier parte trae la punta que esté más cerca. */
  function tocar(e: Puntero) {
    if (e.target !== riel.current) return;
    const r = riel.current.getBoundingClientRect();
    const v = Math.round((((e.clientX - r.x) / r.width) * n)) * paso;
    if (Math.abs(v - a) < Math.abs(v - b)) deIzquierda(Math.max(v, 0)); else deDerecha(Math.min(v, tope));
  }

  return (
    <div role="group" aria-labelledby={id} className={unir("min-w-0", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <span id={id} className="font-semibold">Precio</span>
        <output className="font-bold tabular-nums">{textoPrecio(...real(a, b))}</output>
      </div>
      <div className="@container relative mt-1">
        <div aria-hidden className="flex h-12 gap-0.5">
          {tramos.map((cuantas, i) => (
            <span key={i} className="min-w-0 flex-1 overflow-clip">
              <span
                className={unir("barra block h-full rounded-t-[3px]", i * paso >= a && (i + 1) * paso <= b ? "bg-tinta" : "bg-control/35")}
                style={{ "--baja": `${cuantas ? 100 - Math.max((cuantas / mayor) * 100, 8) : 100}%`, "--turno": i } as React.CSSProperties}
              />
            </span>
          ))}
        </div>
        <div className="relative h-11">
          <div aria-hidden className="absolute inset-0 rounded-sm bg-linea/70 text-tinta-2">{escala(false)}</div>
          <div aria-hidden className={unir("absolute inset-0 bg-cinta text-impresion transition-[clip-path]", suelta)} style={{ clipPath: `inset(0 ${100 - (b / tope) * 100}% 0 ${(a / tope) * 100}%)` }}>
            <span className="marcas absolute inset-x-0 top-0 h-3 -scale-y-100" style={{ "--mm": `calc(100cqi / ${n})` } as React.CSSProperties} />
            {a === 0 && <span className="absolute bottom-1.5 left-2.5 text-sm leading-none font-bold [font-stretch:75%] @max-md:hidden">Bs</span>}
            {escala(true)}
          </div>
          <div ref={riel} onPointerDown={tocar} className="absolute inset-0 cursor-pointer" />
          {([["Desde", a, 0, tope - paso], ["Hasta", b, paso, tope]] as const).map(([cual, valor, min, max]) => (
            <div key={cual}>
              <input
                type="range" min={0} max={tope} step={paso} value={valor} aria-label={`${cual} qué precio`} aria-valuemin={min} aria-valuemax={max} aria-valuetext={cual === "Desde" ? textoPrecio(valor || null, null) : textoPrecio(null, valor < tope ? valor : null)}
                onChange={(e) => (cual === "Desde" ? deIzquierda : deDerecha)(Number(e.target.value))}
                className={unir("tirador peer absolute inset-y-0 -left-3.5 w-[calc(100%+1.75rem)]", cual === "Desde" && a > tope / 2 ? "z-20" : "z-10")}
              />
              {/* La punta de metal: de aquí se tira */}
              <div aria-hidden className={unir("pointer-events-none absolute inset-y-0 left-0 transition-transform peer-focus-visible:[&>span]:outline-2 peer-focus-visible:[&>span]:outline-offset-2 peer-focus-visible:[&>span]:outline-foco", suelta)} style={{ transform: `translateX(${(valor / tope) * 100}cqi)` }}>
                <span className="absolute -inset-y-1 left-0 w-3.5 -translate-x-1/2 rounded-sm bg-control ring-2 ring-fondo"><span className="absolute inset-y-2.5 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-white/80" /></span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
