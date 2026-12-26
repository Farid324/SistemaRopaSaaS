import { bs } from "@/lib/formato";

/** Un monto como un tramo de cinta: lo que vendió una sucursal, lo que se fue en almuerzos. El mayor de la lista la tira entera. */
export function CintaDeMonto({ monto, mayor, turno }: { monto: number; mayor: number; turno: number }) {
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-7 flex-1 overflow-clip rounded-sm bg-superficie-2">
        <span className="tira absolute inset-0 bg-cinta" style={{ "--falta": `${100 - (mayor ? Math.max((monto / mayor) * 100, monto ? 1 : 0) : 0)}%`, transitionDelay: `${turno * 70}ms` } as React.CSSProperties}>
          <span className="marcas absolute inset-x-0 bottom-0 h-3" />
        </span>
      </div>
      <span className="w-24 shrink-0 text-right text-base font-semibold tabular-nums">{bs(monto)}</span>
    </div>
  );
}
