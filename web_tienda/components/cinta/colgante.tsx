"use client";

import { type ComponentProps, useLayoutEffect, useRef } from "react";
import { unir } from "@/lib/formato";
import { quieto } from "@/lib/movimiento";

const PESO = 46; // cuánto tira hacia abajo: con más, el vaivén es más rápido
const ROCE = 1.7; // cuánto tarda en quedarse quieto

/**
 * Algo que cuelga de un punto (--hilo es su altura). Se balancea al aparecer y cuando el cursor
 * lo empuja al pasar. Es un péndulo de verdad, con ángulo y velocidad: los empujones se suman.
 */
export function Colgante({ desde = 13, empuje = 2.4, className, ...resto }: ComponentProps<"div"> & {
  /** Grados desde los que se suelta al aparecer. */
  desde?: number;
  /** Cuánto lo mueve el cursor. Menos en lo que es alto: abajo, cada grado es más distancia. */
  empuje?: number;
}) {
  const caja = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = caja.current;
    if (!e || quieto()) return;
    let angulo = desde, velocidad = 0, antes = 0, cuadro = 0;
    e.style.rotate = `${angulo}deg`;

    const paso = (ahora: number) => {
      const dt = Math.min((ahora - (antes || ahora)) / 1000, 1 / 30);
      antes = ahora;
      velocidad -= (PESO * angulo + ROCE * velocidad) * dt;
      angulo += velocidad * dt;
      const sigue = Math.abs(angulo) > 0.05 || Math.abs(velocidad) > 0.6;
      e.style.rotate = sigue ? `${angulo.toFixed(3)}deg` : "";
      cuadro = sigue ? requestAnimationFrame(paso) : 0;
    };
    const soltar = () => { if (!cuadro) { antes = 0; cuadro = requestAnimationFrame(paso); } };
    const empujar = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || !ev.movementX) return;
      velocidad = Math.max(-140, Math.min(140, velocidad - ev.movementX * empuje));
      soltar();
    };

    // Se suelta recién cuando se ve
    const vigia = new IntersectionObserver(([v]) => { if (v.isIntersecting) { vigia.disconnect(); soltar(); } }, { threshold: 0.2 });
    vigia.observe(e);
    e.addEventListener("pointermove", empujar);
    return () => { cancelAnimationFrame(cuadro); vigia.disconnect(); e.removeEventListener("pointermove", empujar); };
  }, [desde, empuje]);

  return <div ref={caja} {...resto} className={unir("origin-[50%_var(--hilo,0px)]", className)} />;
}
