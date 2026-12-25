import { cuantas, numero, unir } from "@/lib/formato";

/** Cuánto se usa de un límite: la cinta queda tirada hasta esa medida. */
export function Medida({ etiqueta, valor, limite, className }: { etiqueta: string; valor: number; limite: number | null; className?: string }) {
  const parte = limite ? Math.min(valor / limite, 1) : 0;
  const lleno = limite !== null && valor >= limite;
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{etiqueta}</span>
        <span className={unir("tabular-nums", lleno ? "font-semibold text-peligro" : "text-tinta-2")}>
          {limite === null ? `${numero(valor)}, sin límite` : `${numero(valor)} de ${numero(limite)}`}
        </span>
      </div>
      {limite !== null && (
        <div role="meter" aria-label={etiqueta} aria-valuemin={0} aria-valuemax={limite} aria-valuenow={Math.min(valor, limite)} aria-valuetext={`${cuantas(valor, "usada")} de ${numero(limite)}`} className="relative h-5 overflow-clip rounded-sm bg-superficie-2">
          <span className="marcas absolute inset-x-0 bottom-0 h-2 opacity-30 [--marca:var(--tinta)]" />
          <span className="tira absolute inset-0 bg-cinta" style={{ "--falta": `${100 - Math.max(parte * 100, valor ? 1.5 : 0)}%` } as React.CSSProperties}>
            <span className="marcas absolute inset-x-0 bottom-0 h-2.5" />
          </span>
        </div>
      )}
    </div>
  );
}
