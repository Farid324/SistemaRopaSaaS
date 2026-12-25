import Link from "next/link";
import { numero, unir } from "@/lib/formato";
import type { EstadoVenta } from "@/lib/tipos";

/** Lo que queda por vender es cinta; lo vendido, tinta. */
const PARTES: { estado: EstadoVenta; texto: string; color: string }[] = [
  { estado: "DISPONIBLE", texto: "Disponibles", color: "bg-cinta text-impresion" },
  { estado: "RESERVADO", texto: "Reservadas", color: "bg-reservada text-sobre-reservada" },
  { estado: "VENDIDO", texto: "Vendidas", color: "bg-tinta text-fondo" },
];
const Marcas = () => <span className="marcas absolute inset-x-0 bottom-0 h-2 [--mm:6px]" />;

/** Cómo se reparte el inventario. Cada parte lleva a la lista ya filtrada. */
export function EstadoInventario({ conteos }: { conteos: Record<EstadoVenta, number> }) {
  const total = PARTES.reduce((s, p) => s + conteos[p.estado], 0);
  return (
    <div>
      <div aria-hidden className="tira flex h-8 gap-0.5 overflow-clip rounded-sm">
        {PARTES.filter((p) => conteos[p.estado] > 0).map((p) => {
          const parte = conteos[p.estado] / total;
          return (
            <span key={p.estado} className={unir("relative flex min-w-1.5 justify-center pt-1 text-xs font-bold", p.color)} style={{ flexGrow: conteos[p.estado], flexBasis: 0 }}>
              {p.estado === "DISPONIBLE" && <Marcas />}
              {parte >= 0.12 && `${Math.round(parte * 100)} %`}
            </span>
          );
        })}
      </div>
      <ul className="mt-3">
        {PARTES.map((p) => (
          <li key={p.estado}>
            <Link href={`/panel/inventario?estadoVenta=${p.estado}`} transitionTypes={["abajo"]} className="-mx-2 flex min-h-9 items-center gap-2.5 rounded-control px-2 hover:bg-superficie-2 tactil:min-h-11">
              <span aria-hidden className={unir("size-3 rounded-[3px]", p.color, p.estado === "DISPONIBLE" && "inset-ring inset-ring-impresion/30")} />
              <span>{p.texto}</span>
              <span className="ml-auto font-semibold tabular-nums">{numero(conteos[p.estado])}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
