"use client";

import { useEffect, useRef, useState } from "react";
import { code128 } from "@/lib/code128";
import { bs, unir } from "@/lib/formato";
import { quieto } from "@/lib/movimiento";

const CODIGO = "CHA-042";
const PRECIO = 320;
// Un código de siete letras tiene justo 31 barras: una para cada día del mes
const ANCHOS = code128(CODIGO)!;
const MODULOS = ANCHOS.reduce((s, a) => s + a, 0);
const BARRAS = ANCHOS.flatMap((ancho, i) => (i % 2 ? [] : [{ desde: ANCHOS.slice(0, i).reduce((s, a) => s + a, 0), ancho }]));
const TOPE = 3000;
const DIAS = [1240, 1880, 2560, 860, 980, 1100, 1390, 1710, 2090, 2740, 760, 930, 1190, 1270, 1580, 2010, 2380, 1060, 840, 1130, 1320, 1790, 2130, 2450, 1010, 1080, 1230, 1500, 1560, 1980, 2340];

const PASOS = [
  { titulo: "Imprime la etiqueta", texto: "El sistema crea el código de cada prenda." },
  { titulo: "Lee el código", texto: "Con un lector o con la cámara, y pasa a la venta." },
  { titulo: "Mira el mes", texto: "Lo que cobras se suma por día, vendedor y sucursal." },
];

const CRUZAR = "cubic-bezier(0.77, 0, 0.175, 1)";
const SALIR = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Al bajar por la página, las barras del código se sueltan de la etiqueta y pasan a ser las ventas del mes. */
export function EscenaCodigo() {
  const pista = useRef<HTMLElement>(null);
  const escenario = useRef<HTMLDivElement>(null);
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    const p = pista.current!;
    const e = escenario.current!;
    const q = (nombre: string) => e.querySelector<HTMLElement>(`[data-parte="${nombre}"]`)!;
    const barras = [...e.querySelectorAll<HTMLElement>("[data-barra]")];
    /** Lugar de algo dentro del escenario, sin contar lo que lo esté moviendo. */
    const lugar = (x: HTMLElement) => {
      let [izq, arriba] = [0, 0];
      for (let n: HTMLElement | null = x; n && n !== e; n = n.offsetParent as HTMLElement | null) { izq += n.offsetLeft; arriba += n.offsetTop; }
      return { x: izq, y: arriba, ancho: x.offsetWidth, alto: x.offsetHeight };
    };
    let animaciones: Animation[] = [];
    let actual = -1;
    let cuadro = 0;
    let antes = 0;

    const mover = (x: Element, cuadros: Keyframe[]) => {
      const a = x.animate(cuadros, { duration: 1000, fill: "both" });
      a.pause();
      animaciones.push(a);
    };
    const armar = () => {
      animaciones.forEach((a) => a.cancel());
      animaciones = [];
      const codigo = lugar(q("codigo"));
      const caida = e.offsetHeight * 1.15;
      const modulo = codigo.ancho / MODULOS;

      // La etiqueta se mece al llegar, se la lee y se suelta
      mover(q("conjunto"), [{ rotate: "-10deg" }, { rotate: "7deg", offset: 0.07 }, { rotate: "-3.5deg", offset: 0.13 }, { rotate: "1.5deg", offset: 0.18 }, { rotate: "0deg", offset: 0.22 }, { rotate: "0deg" }]);
      mover(q("etiqueta"), [{ opacity: 1, transform: "none" }, { opacity: 1, transform: "none", offset: 0.48, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" }, { opacity: 1, transform: `translateY(${caida}px) rotate(16deg)`, offset: 0.68 }, { opacity: 0, transform: `translateY(${caida}px) rotate(16deg)`, offset: 0.681 }, { opacity: 0, transform: `translateY(${caida}px) rotate(16deg)` }]);
      // Al soltarse, lo impreso se va con las barras y la etiqueta cae en blanco
      mover(q("texto"), [{ opacity: 1 }, { opacity: 1, offset: 0.46 }, { opacity: 0, offset: 0.49 }, { opacity: 0 }]);
      mover(q("papel"), [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1, offset: 0.41 }, { opacity: 0, offset: 0.47 }, { opacity: 0 }]);
      const [de, a] = [codigo.y - 26, codigo.y + codigo.alto * 0.5];
      mover(q("laser"), [
        { opacity: 0, transform: `translateY(${de}px)` }, { opacity: 0, transform: `translateY(${de}px)`, offset: 0.23 }, { opacity: 1, transform: `translateY(${de}px)`, offset: 0.25, easing: "ease-in-out" },
        { opacity: 1, transform: `translateY(${codigo.y + codigo.alto}px)`, offset: 0.33, easing: "ease-in-out" }, { opacity: 1, transform: `translateY(${a}px)`, offset: 0.4 }, { opacity: 0, transform: `translateY(${a}px)`, offset: 0.44 }, { opacity: 0, transform: `translateY(${a}px)` },
      ]);

      // Cada barra va del código a su día
      barras.forEach((b, i) => {
        const fin = lugar(b);
        const { desde, ancho } = BARRAS[i];
        const x = codigo.x + (desde + ancho / 2) * modulo - (fin.x + fin.ancho / 2);
        const y = codigo.y + codigo.alto - (fin.y + fin.alto);
        const enCodigo = `translate(${x}px, ${y}px) scale(${(ancho * modulo) / fin.ancho}, ${codigo.alto / fin.alto})`;
        const parte = 0.49 + (30 - i) * 0.0035;
        mover(b, [
          { transform: enCodigo, backgroundColor: "var(--impresion)" }, { transform: enCodigo, backgroundColor: "var(--impresion)", offset: parte, easing: CRUZAR },
          { transform: `scale(1, ${DIAS[i] / TOPE})`, backgroundColor: "var(--cinta-reves)", offset: parte + 0.24 }, { transform: `scale(1, ${DIAS[i] / TOPE})`, backgroundColor: "var(--cinta-reves)" },
        ]);
      });

      // El precio de la etiqueta termina sumado al día de hoy
      const [sale, llega] = [lugar(q("precio-etiqueta")), lugar(q("precio"))];
      const enEtiqueta = `translate(${sale.x + sale.ancho - llega.x - llega.ancho}px, ${sale.y - llega.y}px)`;
      mover(q("precio"), [
        { opacity: 0, transform: enEtiqueta }, { opacity: 0, transform: enEtiqueta, offset: 0.459 }, { opacity: 1, transform: enEtiqueta, offset: 0.46 },
        { opacity: 1, transform: enEtiqueta, offset: 0.5, easing: CRUZAR }, { opacity: 1, transform: "none", offset: 0.84 }, { opacity: 1, transform: "none" },
      ]);
      mover(q("precio"), [{ color: "var(--impresion)" }, { color: "var(--impresion)", offset: 0.5 }, { color: "var(--cinta)", offset: 0.525 }, { color: "var(--cinta)" }]); // cambia al salir del papel blanco
      mover(q("suma"), [{ transform: "scaleY(0)" }, { transform: "scaleY(0)", offset: 0.84, easing: SALIR }, { transform: "scaleY(1)", offset: 0.92 }, { transform: "scaleY(1)" }]);
      mover(q("eje"), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 100% 0 0)", offset: 0.56, easing: "ease-out" }, { clipPath: "inset(0 0% 0 0)", offset: 0.84 }, { clipPath: "inset(0 0% 0 0)" }]);
      for (const nombre of ["rejilla", "rotulo"]) mover(q(nombre), [{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1, offset: 0.86 }, { opacity: 1 }]);
      mover(p.querySelector("[data-avance]")!, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", offset: 0.9 }, { clipPath: "inset(0 0 0% 0)" }]);
    };
    const poner = (parte: number) => {
      animaciones.forEach((a) => { a.currentTime = parte * 1000; });
      setPaso(parte < 0.23 ? 0 : parte < 0.5 ? 1 : 2);
    };
    const meta = () => {
      const r = p.getBoundingClientRect();
      return Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1);
    };
    const avanzar = (ahora: number) => {
      const hasta = meta();
      const dt = Math.min(ahora - (antes || ahora - 16), 50);
      antes = ahora;
      actual = actual < 0 || Math.abs(hasta - actual) < 0.0005 ? hasta : actual + (hasta - actual) * (1 - Math.exp(-dt / 90));
      poner(actual);
      cuadro = actual === hasta ? 0 : requestAnimationFrame(avanzar);
      if (!cuadro) antes = 0;
    };
    const alBajar = () => { if (!cuadro) cuadro = requestAnimationFrame(avanzar); };

    const menos = quieto();
    const alMedir = new ResizeObserver(() => { if (!e.offsetWidth) return; armar(); if (menos) poner(1); else { actual = meta(); poner(actual); } });
    alMedir.observe(e);
    if (!menos) addEventListener("scroll", alBajar, { passive: true });
    return () => {
      alMedir.disconnect();
      removeEventListener("scroll", alBajar);
      cancelAnimationFrame(cuadro);
      animaciones.forEach((a) => a.cancel());
    };
  }, []);

  return (
    <section ref={pista} className="relative z-10 h-[340lvh] motion-reduce:h-auto" aria-labelledby="escena-codigo">
      <div data-sobre-barra className="sticky top-0 flex h-dvh min-h-[36rem] items-center overflow-clip bg-barra text-barra-tinta motion-reduce:static">
        <div className="contenedor grid grid-cols-1 items-center gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 id="escena-codigo" className="titular text-[clamp(1.75rem,3.9vw,3.5rem)]">Lee el código. Lo demás se anota solo.</h2>
            <div className="relative mt-6 pl-9 lg:mt-12 lg:pl-12">
              <span aria-hidden className="absolute inset-y-0 left-0 w-4 rounded-sm bg-barra-2 lg:w-5" />
              <span aria-hidden data-avance className="absolute inset-y-0 left-0 w-4 rounded-sm bg-cinta lg:w-5"><span className="marcas-v absolute inset-0 [--mm:6px]" /></span>
              <ol className="space-y-3 lg:space-y-7">
                {PASOS.map((s, i) => (
                  <li key={s.titulo} aria-current={paso === i ? "step" : undefined} className={unir("transition-opacity duration-300", paso === i ? "" : "opacity-75")}>
                    <h3 className="text-lg font-bold lg:text-xl">{s.titulo}</h3>
                    <p className="text-barra-tinta-2 lg:text-lg">{s.texto}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div ref={escenario} aria-hidden className="relative h-[clamp(17rem,44dvh,30rem)] max-lg:order-first lg:h-[clamp(22rem,64dvh,36rem)]">
            <div data-parte="conjunto" className="absolute inset-0 origin-[50%_-3rem]">
              {/* La etiqueta solo existe mientras la escena avanza: sin animación queda el gráfico */}
              <div data-parte="etiqueta" className="absolute inset-x-0 top-[6%] mx-auto w-[min(19rem,84%)] opacity-0 lg:w-[23rem]">
                <span className="absolute -top-[60vh] left-1/2 h-[calc(60vh+1.6rem)] w-0.5 bg-barra-tinta-2" />
                <div className="relative rounded-panel bg-white px-5 pt-11 pb-5 text-impresion lg:px-7 lg:pt-13 lg:pb-7">
                  <span data-parte="papel" className="absolute inset-0 rounded-panel bg-cinta" />
                  <span className="absolute top-4 left-1/2 size-4 -translate-x-1/2 rounded-full bg-barra ring-3 ring-cinta" />
                  <div data-parte="texto" className="relative flex items-start justify-between gap-3 leading-tight">
                    <p><span className="block text-lg font-extrabold [font-stretch:112%] lg:text-xl">Chaqueta</span>Paño gris, talla M</p>
                    <p data-parte="precio-etiqueta" className="text-lg font-extrabold whitespace-nowrap [font-stretch:112%] lg:text-xl">{bs(PRECIO)}</p>
                  </div>
                  <div data-parte="codigo" className="relative mt-4 h-24 lg:mt-5 lg:h-32" />
                  <p className="relative mt-2 text-center font-semibold [font-stretch:88%]">{CODIGO}</p>
                </div>
              </div>

              <p data-parte="rotulo" className="absolute top-0 left-0 leading-tight"><span className="block text-lg font-bold">Ventas del mes</span><span className="text-sm text-barra-tinta-2">Datos de ejemplo</span></p>
              <div data-parte="rejilla" className="absolute inset-x-0 top-20 bottom-9">
                {[1000, 2000, 3000].map((n) => <span key={n} className="absolute inset-x-0 border-t border-barra-linea text-xs text-barra-tinta-2 tabular-nums" style={{ bottom: `${(n / TOPE) * 100}%` }}><span className="absolute bottom-0.5 left-0">{bs(n)}</span></span>)}
              </div>
              <div className="absolute top-20 right-0 bottom-9 left-15 flex">
                {DIAS.map((v, i) => (
                  <span key={i} className="relative flex min-w-0 flex-1 justify-center">
                    <span data-barra className="block h-full w-[64%] origin-bottom bg-cinta-reves" style={{ transform: `scale(1, ${v / TOPE})` }} />
                    {i === 30 && (
                      <>
                        <span data-parte="suma" className="absolute w-[64%] origin-bottom bg-cinta" style={{ bottom: `${(v / TOPE) * 100}%`, height: `${(PRECIO / TOPE) * 100}%` }} />
                        <span data-parte="precio" className="absolute right-0 text-lg leading-tight font-extrabold whitespace-nowrap text-cinta [font-stretch:112%] lg:text-xl" style={{ bottom: `calc(${((v + PRECIO) / TOPE) * 100}% + 0.4rem)` }}>{bs(PRECIO)}</span>
                      </>
                    )}
                  </span>
                ))}
              </div>
              <div data-parte="eje" className="absolute inset-x-0 bottom-0 h-9 overflow-clip rounded-sm bg-cinta text-impresion">
                <span className="marcas absolute inset-x-0 top-0 h-2 -scale-y-100 [--mm:6px]" />
                <div className="absolute inset-y-0 right-0 left-15 flex items-end pb-1">
                  {DIAS.map((_, i) => <span key={i} className={unir("min-w-0 flex-1 text-center text-[0.8125rem] leading-none font-bold [font-stretch:68%] max-lg:odd:invisible", (i + 1) % 10 === 0 && "text-decena")}>{i + 1}</span>)}
                </div>
              </div>
            </div>
            <span data-parte="laser" className="absolute top-0 left-1/2 h-0.5 w-[min(24rem,100%)] -translate-x-1/2 bg-laser opacity-0 shadow-[0_0_14px_3px_color-mix(in_srgb,var(--laser)_75%,transparent)] lg:w-[29rem]" />
          </div>
        </div>
      </div>
    </section>
  );
}
