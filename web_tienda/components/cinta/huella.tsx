import { unir } from "@/lib/formato";
import { huellaDe } from "@/lib/huella";

/** La huella de una tienda o de una prenda: no hay dos iguales, y la de cada una es siempre la misma. Toma el color del texto. */
export function Huella({ de, className }: { de: string; className?: string }) {
  const { tinta, lila } = huellaDe(de);
  return (
    <svg viewBox="0 0 100 116" aria-hidden fill="none" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" className={unir("huella shrink-0", className)}>
      <path stroke="currentColor" d={tinta} />
      <path stroke="var(--cinta)" pathLength={1} d={lila} />
    </svg>
  );
}
