import { bs, cuantas, unir } from "@/lib/formato";
import { incluye, precioDe } from "@/lib/planes";
import type { Meses, Plan } from "@/lib/tipos";

/** Lo que cuesta un plan. Con rebaja, el precio anterior va tachado. */
export function Precio({ plan, meses = 1, className }: { plan: Plan; meses?: Meses; className?: string }) {
  const p = precioDe(plan, meses);
  if (!p) return null;
  return <span className={unir("tabular-nums", className)}>{p.final < p.lista && <s className="mr-1.5 font-normal opacity-75"><span className="sr-only">Antes </span>{bs(p.lista)}</s>}{bs(p.final)}</span>;
}

export const Rebaja = ({ plan, className }: { plan: Plan; className?: string }) =>
  plan.rebaja && <span className={unir("inline-block rounded-sm px-1.5 text-sm font-bold whitespace-nowrap", className ?? "bg-acento text-impresion")}>-{plan.rebaja.pct} %</span>;

/** Los planes uno debajo del otro, para marcar uno. */
export function ElegirPlan({ planes, elegido, alElegir, actual, problema, sinEtiqueta, gratis = 0, error }: {
  planes: Plan[];
  elegido: string;
  alElegir: (id: string) => void;
  /** El que ya tiene la tienda. */
  actual?: string;
  /** Por qué no se puede elegir uno. Se muestra en su lugar. */
  problema?: (p: Plan) => string | null;
  /** Ya hay un título encima que lo dice. */
  sinEtiqueta?: boolean;
  /** Con cuántos días gratis empieza. Van antes que el precio: si no, parece que hay que pagar ya. */
  gratis?: number;
  error?: string;
}) {
  const dias = `${cuantas(gratis, "día")} gratis`;
  return (
    <fieldset>
      <legend className={unir("mb-1.5 text-sm font-semibold", sinEtiqueta && "sr-only")}>{gratis ? `Plan con ${dias}` : "Plan"}</legend>
      <div className="overflow-clip rounded-panel border border-control bg-superficie">
        {planes.map((p) => {
          const falta = problema?.(p);
          return (
            <label key={p.id} className="flex cursor-pointer flex-wrap items-start gap-x-3 gap-y-1 border-b border-linea px-4 py-3 transition-colors duration-150 last:border-0 hover:bg-superficie-2 has-checked:bg-primario-suave has-disabled:cursor-not-allowed has-disabled:bg-superficie has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-foco">
              <input type="radio" name="plan" value={p.id} checked={elegido === p.id} disabled={!!falta} onChange={() => alElegir(p.id)} className="casilla mt-1 outline-none" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold">{p.nombre}<Rebaja plan={p} />{p.id === actual && <span className="text-sm font-normal text-tinta-2">Es el tuyo</span>}</span>
                <span className="mt-0.5 block text-sm text-tinta-2">{incluye(p).join(", ")}</span>
                {p.novedad && <span className="mt-1 block text-sm font-semibold">{p.novedad}</span>}
                {falta && <span className="mt-1 block text-sm font-semibold text-aviso">No alcanza para tu tienda. {falta}</span>}
              </span>
              {gratis ? (
                <span className="shrink-0 font-bold max-sm:flex max-sm:w-full max-sm:flex-wrap max-sm:items-baseline max-sm:gap-x-1.5 max-sm:pl-7.5 sm:text-right">{dias}<span className="block text-sm font-normal text-tinta-2">después <Precio plan={p} /> al mes</span></span>
              ) : <span className="shrink-0 text-right font-bold"><Precio plan={p} /><span className="block text-sm font-normal text-tinta-2">al mes</span></span>}
            </label>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-1.5 text-sm text-peligro">{error}</p>}
    </fieldset>
  );
}
