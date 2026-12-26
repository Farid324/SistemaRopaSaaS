"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { azar, camino, type Forma, type Linea, lineasDe, type Punto } from "@/lib/huella";
import { quieto } from "@/lib/movimiento";
import { unir } from "@/lib/formato";

const REGLA = 14; // centímetros de regla entre nombre y nombre, como en la cinta 3D
const DEDO = 190; // hasta dónde llega el empujón del cursor
const FRENAR = (t: number) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

interface Caja { x: number; y: number; ancho: number; alto: number }

/** La caja que encierra a todas. */
function juntar(cajas: Caja[]): Caja {
  const [x, y] = [Math.min(...cajas.map((c) => c.x)), Math.min(...cajas.map((c) => c.y))];
  return { x, y, ancho: Math.max(...cajas.map((c) => c.x + c.ancho)) - x, alto: Math.max(...cajas.map((c) => c.y + c.alto)) - y };
}

interface Escena { ancho: number; alto: number; trazo: number; lineas: Linea[]; cinta: { camino: Punto[]; largo: number; grosor: number; mm: number } | null; desde: number }

/**
 * Las líneas de una huella, enormes, alrededor de todo lo que lleve `data-huella` en su contenedor (que
 * debe ser `relative isolate`). Una de ellas es la cinta métrica, con un nombre impreso. Crecen al verse por
 * primera vez, se abren al pasar el cursor y la cinta corre al bajar. Quieta, no gasta nada.
 *
 * Con `data-huella="tapa"`, lo que rodean no deja ver a través y en pantallas angostas pasan por detrás.
 * Donde haya algo con `data-hueco`, se cortan.
 */
export function HuellaViva({ semilla, nombre, className }: {
  /** De qué texto salen las líneas. */
  semilla: string;
  /** Lo que lleva impreso la cinta. Sin nombre, son solo las líneas. */
  nombre?: string;
  className?: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rehacer = useRef<() => void>(null);

  const armar = useEffectEvent((caja: HTMLElement): Escena => {
    const [ancho, alto] = [caja.clientWidth, caja.clientHeight];
    const marco = caja.getBoundingClientRect();
    const lugar = (e: Element): Caja => { const r = e.getBoundingClientRect(); return { x: r.x - marco.x, y: r.y - marco.y, ancho: r.width, alto: r.height }; };
    const rodeados = [...caja.querySelectorAll<HTMLElement>("[data-huella]")];
    const cosas = rodeados.map(lugar);
    const cosa = juntar(cosas);
    const separacion = Math.min(Math.max(ancho / 42, 19), 30);
    const trazo = separacion * 0.4;
    const suerte = azar(`${semilla}#`);

    // La primera línea deja libre todo lo que rodea: de su medio ancho y de sus hombros sale cuánto tiene que subir
    const hombro = ancho < 700 ? 3 : 2.4 + suerte() * 0.4;
    const medio = Math.min(cosa.ancho / 2 + separacion + ancho * 0.03, Math.max(ancho / 2 - separacion * 1.7, cosa.ancho / 2 + separacion * 0.6));
    const baja = cosa.alto * 0.62;
    const [cx, cy] = [cosa.x + cosa.ancho / 2, cosa.y + baja];
    const sube = ancho < 700 && rodeados[0].dataset.huella === "tapa" ? baja + separacion * 1.3
      : trazo + Math.max(...cosas.map((c) => (cy - c.y) / (1 - (Math.max(cx - c.x, c.x + c.ancho - cx) / medio) ** hombro) ** (1 / hombro)));
    const forma: Forma = {
      centro: [cx, cy], primera: [medio, sube],
      separacion, hombro, fondo: alto + trazo, paso: separacion * 0.5, abre: 0.05 + suerte() * 0.1, ladea: (suerte() - 0.5) * 0.12,
    };
    const lejos = Math.hypot(Math.max(forma.centro[0], ancho - forma.centro[0]) - forma.primera[0], forma.centro[1] - forma.primera[1]);
    const aire = trazo * 1.4;
    const huecos = [...document.querySelectorAll("[data-hueco]")].map(lugar);
    const lineas = lineasDe(semilla, forma, {
      cuantas: Math.min(Math.ceil(lejos / separacion) + 1, 48), corte: trazo * 2.2, cada: separacion * 17,
      dentro: (x, y) => !huecos.some((h) => x > h.x - aire && x < h.x + h.ancho + aire && y > h.y - aire && y < h.y + h.alto + aire),
    });
    if (!nombre) return { ancho, alto, trazo, lineas, cinta: null, desde: 0 };
    // La cinta ocupa el lugar de dos líneas
    const c = camino(forma, 1.5);
    const desde = c[0][2];
    for (const p of c) p[2] -= desde;
    lineas[1] = lineas[2] = [];
    return { ancho, alto, trazo, lineas, cinta: { camino: c, largo: c.at(-1)![2], grosor: separacion + trazo, mm: separacion * 0.27 }, desde: 1 + Math.floor(suerte() * 160) };
  });
  const impreso = useEffectEvent(() => nombre ?? "");

  useEffect(() => {
    const l = lienzo.current!;
    const caja = l.parentElement!;
    const c = l.getContext("2d")!;
    const estilo = getComputedStyle(l);
    const [HUELLA, CINTA, TINTA, DECENA] = ["--huella", "--cinta", "--impresion", "--decena"].map((v) => estilo.getPropertyValue(v));
    const familia = getComputedStyle(document.body).fontFamily;
    const menos = quieto();

    let e = armar(caja);
    let anchos: number[] = [];
    let cuadro = 0, antes = 0;
    let tiempo = menos ? 99 : 0; // segundos desde que empezó a crecer
    let seVe = false;
    const dedo = { x: 0, y: 0, fuerza: 0, meta: 0, va: 0 };
    let corre = 0, correMeta = 0;

    const letra = (alto: number) => { c.font = `800 condensed ${alto}px ${familia}`; c.fontStretch = "ultra-condensed"; };
    const medir = () => {
      const densidad = Math.min(devicePixelRatio, 2);
      e = armar(caja);
      l.width = Math.round(e.ancho * densidad);
      l.height = Math.round(e.alto * densidad);
      c.setTransform(densidad, 0, 0, densidad, 0, 0);
      if (e.cinta) { letra(e.cinta.grosor * 0.58); anchos = [...impreso()].map((x) => c.measureText(x).width + 0.6); }
    };

    /** Dónde queda un punto con el dedo apoyado: se aparta, más cuanto más cerca. */
    const correr = (x: number, y: number): [number, number] => {
      if (Math.abs(dedo.fuerza) < 0.004) return [x, y];
      const [dx, dy] = [x - dedo.x, y - dedo.y];
      const d = Math.hypot(dx, dy);
      if (d > DEDO) return [x, y];
      const k = ((1 - d / DEDO) ** 2 * dedo.fuerza * e.trazo * 2.6) / (d + 14);
      return [x + dx * k, y + dy * k];
    };

    function dibujarLineas() {
      c.beginPath();
      e.lineas.forEach((linea, i) => {
        const crece = FRENAR((tiempo - i * 0.035) / 1.1);
        if (!crece) return;
        const alcance = crece * (e.ancho + e.alto);
        for (const tramo of linea) {
          let suelto = true;
          for (const [x, y, recorre] of tramo) {
            if (Math.abs(recorre) > alcance) { suelto = true; continue; }
            const [px, py] = correr(x, y);
            if (suelto) c.moveTo(px, py); else c.lineTo(px, py);
            suelto = false;
          }
        }
      });
      Object.assign(c, { lineCap: "round", lineJoin: "round", lineWidth: e.trazo, strokeStyle: HUELLA });
      c.stroke();
    }

    function dibujarCinta({ camino: puntos, largo, grosor, mm }: NonNullable<Escena["cinta"]>) {
      const hasta = largo * FRENAR((tiempo - 0.25) / 1.6);
      if (hasta < 2) return;
      const curva = puntos.map(([x, y, r]): Punto => [...correr(x, y), r]);
      let j = 1;
      /** Punto a `r` de la punta izquierda y hacia dónde va la cinta ahí. Se pide siempre de menor a mayor. */
      const en = (r: number) => {
        while (j < curva.length - 1 && curva[j][2] < r) j++;
        const [p, q] = [curva[j - 1], curva[j]];
        const t = (r - p[2]) / (q[2] - p[2]);
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const d = Math.hypot(dx, dy) || 1;
        return { x: p[0] + dx * t, y: p[1] + dy * t, tx: dx / d, ty: dy / d };
      };

      c.beginPath();
      for (const [x, y, r] of curva) { if (r <= hasta) c.lineTo(x, y); }
      const punta = en(hasta);
      c.lineTo(punta.x, punta.y);
      Object.assign(c, { lineCap: "butt", lineWidth: grosor, strokeStyle: CINTA });
      c.stroke();

      // El nombre queda centrado arriba, y desde ahí corre
      const cm = mm * 10;
      const vuelta = REGLA * cm + anchos.reduce((s, a) => s + a, 0);
      const arriba = curva.reduce((m, p) => (p[1] < m[1] ? p : m))[2];
      const cero = arriba - vuelta + (vuelta - REGLA * cm) / 2 + corre;

      // Milímetros, en el borde de afuera
      c.beginPath();
      j = 1;
      for (let k = Math.ceil(-cero / mm); cero + k * mm < hasta; k++) {
        const { x, y, tx, ty } = en(cero + k * mm);
        const alto = grosor * (k % 10 === 0 ? 0.3 : k % 5 === 0 ? 0.22 : 0.14);
        const [a, b] = [grosor / 2, grosor / 2 - alto];
        c.moveTo(x + ty * a, y - tx * a);
        c.lineTo(x + ty * b, y - tx * b);
      }
      Object.assign(c, { lineWidth: 1.2, strokeStyle: TINTA });
      c.stroke();

      letra(grosor * 0.58);
      Object.assign(c, { textAlign: "center", textBaseline: "middle" });
      const poner = (texto: string, r: number, color: string) => {
        if (r < 0 || r > hasta) return;
        const { x, y, tx, ty } = en(r);
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(ty, tx));
        c.fillStyle = color;
        c.fillText(texto, 0, grosor * 0.16);
        c.restore();
      };
      j = 1;
      for (let v = Math.floor(-cero / vuelta); cero + v * vuelta < hasta; v++) {
        for (let k = 1; k < REGLA; k++) {
          const n = (((e.desde + v * REGLA + k) % 300) + 300) % 300;
          if (n) poner(String(n), cero + v * vuelta + k * cm, n % 10 ? TINTA : DECENA);
        }
        let r = cero + v * vuelta + REGLA * cm;
        [...impreso()].forEach((x, i) => { poner(x, r + anchos[i] / 2, TINTA); r += anchos[i]; });
      }
    }

    const dibujar = () => {
      c.clearRect(0, 0, e.ancho, e.alto);
      dibujarLineas();
      if (e.cinta) dibujarCinta(e.cinta);
    };
    const paso = (ahora: number) => {
      const dt = Math.min((ahora - (antes || ahora - 16)) / 1000, 1 / 30);
      antes = ahora;
      tiempo += dt;
      dedo.va += ((dedo.meta - dedo.fuerza) * 130 - dedo.va * 15) * dt;
      dedo.fuerza += dedo.va * dt;
      corre += (correMeta - corre) * (1 - Math.exp(-dt / 0.12));
      dibujar();
      const sigue = tiempo < 3.2 || Math.abs(dedo.meta - dedo.fuerza) > 0.004 || Math.abs(dedo.va) > 0.02 || Math.abs(correMeta - corre) > 0.2;
      cuadro = sigue && seVe ? requestAnimationFrame(paso) : 0;
    };
    const andar = () => { if (!menos && seVe && !cuadro) { antes = 0; cuadro = requestAnimationFrame(paso); } };

    const alMover = (ev: PointerEvent) => {
      const r = caja.getBoundingClientRect();
      const [x, y] = [ev.clientX - r.x, ev.clientY - r.y];
      const adentro = ev.pointerType === "mouse" && x > 0 && y > 0 && x < r.width && y < r.height;
      if (adentro) Object.assign(dedo, { x, y });
      if (adentro || dedo.meta) { dedo.meta = adentro ? 1 : 0; andar(); }
    };
    /** Con la escena entera a la vista, el nombre está en el medio; al entrar o salir de la pantalla, la cinta corre. */
    const alBajar = () => {
      const r = caja.getBoundingClientRect();
      correMeta = (Math.max(r.bottom - innerHeight, 0) - Math.max(-r.top, 0)) * 0.5;
      andar();
    };

    rehacer.current = () => { medir(); if (menos || !cuadro) dibujar(); };
    const alMedir = new ResizeObserver(() => { if (caja.clientWidth) rehacer.current!(); });
    alMedir.observe(caja);
    const vigia = new IntersectionObserver(([v]) => { seVe = v.isIntersecting; if (seVe) { alBajar(); corre = correMeta; andar(); } }, { rootMargin: "80px" });
    vigia.observe(caja);
    void document.fonts.load(`800 40px ${familia}`).then(() => rehacer.current?.());
    if (!menos) {
      addEventListener("pointermove", alMover, { passive: true });
      addEventListener("scroll", alBajar, { passive: true });
    }
    return () => {
      rehacer.current = null;
      cancelAnimationFrame(cuadro);
      alMedir.disconnect();
      vigia.disconnect();
      removeEventListener("pointermove", alMover);
      removeEventListener("scroll", alBajar);
    };
  }, []);

  useEffect(() => { rehacer.current?.(); }, [semilla, nombre]);

  return <canvas ref={lienzo} aria-hidden className={unir("pointer-events-none absolute inset-0 -z-10 size-full", className)} />;
}
