import { unir } from "@/lib/formato";

/** Marcas de la cinta, cada 15°. Una de cada tres es larga: así se lee como una regla y no como un engranaje. */
const MARCAS = Array.from({ length: 17 }, (_, i) => {
  const angulo = ((60 + i * 15) * Math.PI) / 180;
  const [x, y] = [Math.cos(angulo), Math.sin(angulo)];
  const hasta = i % 3 === 1 ? 9.4 : 12.4;
  return `M${(16 + x * 15.6).toFixed(2)} ${(16 + y * 15.6).toFixed(2)}L${(16 + x * hasta).toFixed(2)} ${(16 + y * hasta).toFixed(2)}`;
}).join("");

/** La C de ClickModa: una cinta métrica enrollada. Pensada para ir sobre negro o sobre blanco. */
export function Simbolo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={unir("simbolo shrink-0", className)} fill="none">
      <path d="M23.78 23.78A11 11 0 1 1 23.78 8.22" stroke="var(--cinta)" strokeWidth="9.2" />
      <path d={MARCAS} stroke="var(--impresion)" strokeWidth="1.25" />
    </svg>
  );
}

export function Marca({ className }: { className?: string }) {
  return (
    <span className={unir("inline-flex items-center gap-2.5", className)}>
      <Simbolo />
      <span translate="no" className="text-xl font-extrabold tracking-[-0.03em] [font-stretch:120%]">ClickModa</span>
    </span>
  );
}
