"use client";

import { type RefObject, useEffect, useEffectEvent, useImperativeHandle, useRef } from "react";
import { quieto } from "@/lib/movimiento";
import type { Caja, Cinta, Recorrido } from "./motor";

/** Con qué se calcula el recorrido: el tamaño de la escena y dónde está cada cosa en ella. */
export interface Escena { ancho: number; alto: number; de: (selector: string) => Caja | null }
export interface ControlCinta {
  /** La hace correr, como cuando se tira de ella (px por segundo). */
  tirar: (velocidad: number) => void;
  sacudir: () => void;
  recoger: () => Promise<void>;
  desplegar: () => void;
}

const MARGEN = 200; // lo que se dibuja de más arriba y abajo, para que al desplazarse rápido no falte
const PESA = 640; // con cuánto golpe baja la cinta cuando le cuelgan algo
const FRENAR = (t: number) => 1 - (1 - t) ** 3;
const SOLTAR = (t: number) => t ** 3;

/**
 * Cinta métrica 3D que pasa por detrás y por delante de lo que hay en su contenedor (que debe ser
 * `relative isolate`; lo que rodea va con `z-10`). Si el equipo no tiene WebGL, deja
 * `data-cinta="plana"` en el contenedor y no dibuja nada.
 */
export function CintaViva({ trazo, nombre, control, grosor = 62, nudos = 72, deriva = 0, mesa, sigue = false }: {
  trazo: (escena: Escena) => Recorrido;
  /** Lo que lleva impreso, además de los números. */
  nombre: string;
  control?: RefObject<ControlCinta | null>;
  grosor?: number;
  nudos?: number;
  deriva?: number;
  /** Elemento sobre el que cae la sombra de lo que pasa por delante. */
  mesa?: string;
  /** La punta acompaña a quien baja por la página, según la `lectura` de cada nudo. */
  sigue?: boolean;
}) {
  const atras = useRef<HTMLCanvasElement>(null);
  const delante = useRef<HTMLCanvasElement>(null);
  const cinta = useRef<Cinta>(null);

  useImperativeHandle(control, () => ({
    tirar: (v) => cinta.current?.tirar(v),
    sacudir: () => cinta.current?.sacudir(),
    recoger: () => (cinta.current && !quieto() ? cinta.current.extender(0, 620, SOLTAR) : Promise.resolve()),
    desplegar: () => void cinta.current?.extender(1, quieto() ? 0 : 1300, FRENAR),
  }), []);

  const preparar = useEffectEvent((c: Cinta, escena: Escena) => {
    c.trazar(trazo(escena));
    c.mesa = mesa ? escena.de(mesa) : null;
    c.deriva = deriva;
  });
  const nombrar = useEffectEvent((c: Cinta) => c.nombrar(nombre));

  useEffect(() => {
    const a = atras.current!;
    const d = delante.current!;
    const caja = a.parentElement!;
    let vivo = true;
    let cuadro = 0;
    let limpiar = () => {};

    (async () => {
      const familia = getComputedStyle(document.body).fontFamily;
      const [{ Cinta }] = await Promise.all([import("./motor"), document.fonts.load(`800 100px ${familia}`)]);
      if (!vivo) return;
      let c: Cinta;
      try {
        c = new Cinta([a, d], grosor, nudos, familia);
      } catch {
        caja.dataset.cinta = "plana";
        caja.querySelectorAll<HTMLElement>("[data-engancha]").forEach((e) => { e.dataset.llego = ""; });
        return;
      }
      cinta.current = c;
      nombrar(c);

      let origen = caja.getBoundingClientRect();
      const ubicar = (e: Element) => { const r = e.getBoundingClientRect(); return { x: r.x - origen.x, y: r.y - origen.y, ancho: r.width, alto: r.height }; };
      let colgados: { e: HTMLElement; nudo: number }[] = [];
      let enganchados: { e: HTMLElement; x: number; y: number; ancho: number; lugar: number }[] = [];
      const medir = () => {
        origen = caja.getBoundingClientRect();
        encuadrar();
        preparar(c, { ancho: caja.clientWidth, alto: caja.clientHeight, de: (selector) => { const e = caja.querySelector(selector); return e && ubicar(e); } });
        // Lo marcado con data-cuelga está sujeto a la cinta por el medio de su borde de arriba
        colgados = [...caja.querySelectorAll<HTMLElement>("[data-cuelga]")].map((e) => {
          e.style.translate = "";
          const r = ubicar(e);
          return { e, nudo: c.nudoEn(r.x + r.ancho / 2, r.y) };
        });
        // Lo marcado con data-engancha va prendido de donde la cinta se ve, suba o baje, y aparece cuando la punta llega ahí
        enganchados = [...caja.querySelectorAll<HTMLElement>("[data-engancha]")].filter((e) => e.offsetWidth).map((e) => {
          e.style.translate = "";
          const r = ubicar(e);
          const [x, y] = [r.x + r.ancho / 2, r.y];
          return { e, x, y, ancho: r.ancho, lugar: c.lugarEn(x, y) };
        });
      };
      // El lienzo mide como la ventana y acompaña al desplazamiento: moverlo y dibujarlo va en el mismo cuadro
      const encuadrar = () => {
        const [ancho, total] = [caja.clientWidth, caja.clientHeight];
        const alto = Math.min(total, innerHeight + MARGEN * 2);
        const arriba = -caja.getBoundingClientRect().top;
        const y = Math.round(Math.min(Math.max(arriba - MARGEN, 0), total - alto));
        for (const l of [a, d]) Object.assign(l.style, { width: `${ancho}px`, height: `${alto}px`, transform: `translateY(${y}px)` });
        c.encuadrar({ ancho, alto, y, ojoX: ancho / 2, ojoY: Math.max(arriba, 0) + innerHeight / 2, densidad: Math.min(devicePixelRatio, ancho > 1600 ? 1.5 : 2) });
        return arriba;
      };

      const menos = quieto();
      let estaba = -origen.top;
      const lectura = (arriba: number) => arriba + innerHeight * 0.82;
      const dibujar = (ahora: number) => {
        const arriba = encuadrar();
        if (sigue && !menos) {
          c.seguir(lectura(arriba));
          c.tirar((arriba - estaba) * 2.4); // al bajar, la cinta corre
          estaba = arriba;
        }
        c.cuadro(ahora, menos);
        if (!menos) for (const { e, nudo } of colgados) { const [dx, dy] = c.movida(nudo); e.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`; }
        for (const { e, x, y, ancho, lugar } of enganchados) {
          const [vx, vy] = c.seVeEn(lugar);
          e.style.translate = `${(vx - x).toFixed(1)}px ${(vy - y).toFixed(1)}px`;
          if (e.dataset.llego === undefined && c.llego(lugar)) { e.dataset.llego = ""; if (!menos) c.empujar(x, y, 0, PESA, ancho * 0.8); }
        }
      };
      const bucle = (ahora: number) => { dibujar(ahora); cuadro = requestAnimationFrame(bucle); };
      let seVe = true;
      const andar = () => {
        cancelAnimationFrame(cuadro);
        cuadro = seVe && !document.hidden && !menos ? requestAnimationFrame(bucle) : 0;
      };

      medir();
      void c.extender(sigue && !menos ? c.seguir(lectura(estaba)) : 1, menos ? 0 : 1700, FRENAR);
      dibujar(performance.now());
      caja.dataset.cinta = "viva";
      andar();

      const alMedir = new ResizeObserver(() => { if (!caja.clientWidth) return; medir(); if (menos) dibujar(0); }); // sin ancho, la página se está yendo
      alMedir.observe(caja);
      if (mesa) caja.querySelectorAll(mesa).forEach((e) => alMedir.observe(e));
      const vigia = new IntersectionObserver(([v]) => { seVe = v.isIntersecting; andar(); });
      vigia.observe(caja);
      const alMover = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY)) return;
        const r = caja.getBoundingClientRect();
        c.empujar(e.clientX - r.x, e.clientY - r.y, e.movementX * 9, e.movementY * 9);
      };
      const alBajar = () => dibujar(0);
      const alCambiarTema = new MutationObserver(() => { c.colorear(); if (menos) dibujar(0); });
      alCambiarTema.observe(document.documentElement, { attributeFilter: ["data-tema"] });
      document.addEventListener("visibilitychange", andar);
      if (menos) addEventListener("scroll", alBajar, { passive: true });
      else addEventListener("pointermove", alMover, { passive: true });
      limpiar = () => {
        alMedir.disconnect();
        vigia.disconnect();
        alCambiarTema.disconnect();
        document.removeEventListener("visibilitychange", andar);
        removeEventListener("scroll", alBajar);
        removeEventListener("pointermove", alMover);
        c.soltar();
        cinta.current = null;
      };
    })();

    return () => { vivo = false; cancelAnimationFrame(cuadro); limpiar(); };
  }, [grosor, nudos, mesa, sigue]);

  // Al cambiar el nombre, la cinta corre un poco: se ve cómo se imprime
  useEffect(() => {
    if (!cinta.current) return;
    cinta.current.nombrar(nombre);
    cinta.current.tirar(180);
  }, [nombre]);

  return (
    <>
      <canvas ref={atras} aria-hidden className="pointer-events-none absolute top-0 left-0 z-0" />
      <canvas ref={delante} aria-hidden className="pointer-events-none absolute top-0 left-0 z-20" />
    </>
  );
}
