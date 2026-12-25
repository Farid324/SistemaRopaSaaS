// Animaciones que se lanzan desde el código. Respetan a quien pidió menos movimiento.

export const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function animar(e: Element | null | undefined, cuadros: Keyframe[], opciones: KeyframeAnimationOptions): Animation | undefined {
  if (!e || quieto()) return undefined;
  return e.animate(cuadros, opciones);
}

/** Abre un diálogo sin que la página de atrás salte al esconderse la barra de desplazamiento. */
export function mostrar(d: HTMLDialogElement) {
  if (!d.open) {
    if (!document.querySelector("dialog[open]")) document.documentElement.style.setProperty("--ancho-barra", `${innerWidth - document.documentElement.clientWidth}px`);
    d.showModal();
  }
  void Promise.allSettled(d.getAnimations().map((a) => a.finished)).then(() => mudarAvisos());
}

/** Los avisos escuchan esto para saber dentro de qué diálogo mostrarse. `menos` es uno que está por desaparecer. */
export const mudarAvisos = (menos?: HTMLDialogElement | null) => void document.dispatchEvent(new CustomEvent("dialogos", { detail: menos }));

/** Una copia de `origen` vuela hasta `destino` y desaparece al llegar. */
export function volar(origen: Element | null, destino: Element | null) {
  if (!origen || !destino || quieto()) return;
  const a = origen.getBoundingClientRect();
  const b = destino.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const copia = origen.cloneNode(true) as HTMLElement;
  Object.assign(copia.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: "0", zIndex: "60", pointerEvents: "none" });
  copia.setAttribute("aria-hidden", "true");
  document.body.append(copia);
  const x = b.left + b.width / 2 - (a.left + a.width / 2);
  const y = b.top + b.height / 2 - (a.top + a.height / 2);
  copia.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: `translate(${x * 0.55}px, ${y * 0.55 - 46}px) scale(0.7) rotate(-5deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x}px, ${y}px) scale(0.22)`, opacity: 0.2 },
    ],
    { duration: 380, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
  ).finished.finally(() => copia.remove());
}
