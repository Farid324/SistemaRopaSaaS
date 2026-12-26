"use client";

import { type ReactNode, useState } from "react";
import { Casilla, Interruptor } from "@/components/ui/campos";
import { type FiltrosCatalogo, nombreOpcion } from "@/lib/catalogo";
import { numero, unir } from "@/lib/formato";
import { muestraDe } from "@/lib/ropa";
import type { FiltroLista, OpcionFiltro } from "@/lib/tipos";

const A_LA_VISTA = 7;

/** Todo lo que se puede elegir de las prendas, con cuántas hay de cada cosa. Va en una columna o dentro de un cajón. */
export function Filtros({ f, opciones, cambiar, menos = [] }: {
  f: FiltrosCatalogo;
  opciones: Record<FiltroLista, OpcionFiltro[]>;
  cambiar: (cambios: Partial<FiltrosCatalogo>) => void;
  /** Los que en esta página no tienen sentido. */
  menos?: FiltroLista[];
}) {
  const de = (k: FiltroLista) => ({
    opciones: menos.includes(k) ? [] : opciones[k].map((o) => ({ ...o, texto: nombreOpcion(k, o) })), elegidas: f[k],
    alternar: (valor: string) => cambiar({ [k]: f[k].includes(valor) ? f[k].filter((v) => v !== valor) : [...f[k], valor] }),
  });
  return (
    <div className="divide-y divide-linea [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-1">
      <Lista titulo="Tipo de prenda" {...de("tipo")} />
      <Grupo titulo="Talla" {...de("talla")} className="flex flex-wrap gap-1.5">
        {(o, puesta) => <span className={unir(FICHA, "min-w-10 justify-center px-2.5", puesta ? PUESTA : LIBRE)}>{o.texto}</span>}
      </Grupo>
      <Grupo titulo="Color" {...de("color")} className="grid grid-cols-2 gap-1.5">
        {(o, puesta) => (
          <span className={unir(FICHA, "w-full gap-2 px-2", puesta ? PUESTA : LIBRE)}>
            <span aria-hidden className="size-4.5 shrink-0 rounded-full ring-1 ring-control" style={{ background: muestraDe(o.valor) }} />
            <span className="min-w-0 truncate">{o.texto}</span>
          </span>
        )}
      </Grupo>
      <Lista titulo="Marca" {...de("marca")} />
      <Lista titulo="Condición" {...de("estado")} />
      <Lista titulo="Ciudad" {...de("ciudad")} />
      <Lista titulo="Tienda" {...de("tienda")} />
      <div><Interruptor etiqueta="Solo con rebaja" activo={!!f.rebajadas} alCambiar={(si) => cambiar({ rebajadas: si ? "si" : "" })} /></div>
    </div>
  );
}

const FICHA = "inline-flex h-9 items-center rounded-control border text-sm font-semibold transition-colors duration-150 tactil:h-11";
const LIBRE = "border-control bg-superficie hover:border-tinta-2";
const PUESTA = "border-marcado bg-marcado text-sobre-marcado";

interface Opcion extends OpcionFiltro { texto: string }
interface PropsGrupo { titulo: string; opciones: Opcion[]; elegidas: string[]; alternar: (valor: string) => void }

/** Con una sola opción no hay nada que elegir: el grupo no se muestra. */
const sobra = ({ opciones, elegidas }: PropsGrupo) => opciones.length < 2 && !elegidas.length;

function Grupo({ className, children, ...g }: PropsGrupo & { className: string; children: (o: Opcion, puesta: boolean) => ReactNode }) {
  if (sobra(g)) return null;
  return (
    <div role="group" aria-label={g.titulo}>
      <p aria-hidden className="mb-2.5 font-semibold">{g.titulo}</p>
      <div className={className}>
        {g.opciones.map((o) => {
          const puesta = g.elegidas.includes(o.valor);
          return (
            <label key={o.valor} className="flex cursor-pointer rounded-control select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco">
              <input type="checkbox" checked={puesta} onChange={() => g.alternar(o.valor)} aria-label={`${o.texto}, ${numero(o.cantidad)}`} className="sr-only" />
              {children(o, puesta)}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function Lista(g: PropsGrupo) {
  const [todas, setTodas] = useState(false);
  if (sobra(g)) return null;
  // Lo elegido no se esconde nunca
  const visibles = todas || g.opciones.length <= A_LA_VISTA + 1 ? g.opciones : g.opciones.filter((o, i) => i < A_LA_VISTA || g.elegidas.includes(o.valor));
  return (
    <div role="group" aria-label={g.titulo}>
      <p aria-hidden className="mb-1.5 font-semibold">{g.titulo}</p>
      <ul>
        {visibles.map((o) => (
          <li key={o.valor}>
            <Casilla checked={g.elegidas.includes(o.valor)} onChange={() => g.alternar(o.valor)} aria-label={`${o.texto}, ${numero(o.cantidad)}`} className="[&>label]:min-h-9 [&>label]:items-center tactil:[&>label]:min-h-11 [&>label>span]:flex [&>label>span]:min-w-0 [&>label>span]:flex-1 [&>label>span]:justify-between [&>label>span]:gap-3 [&_.casilla]:mt-0">
              <span className="truncate">{o.texto}</span><span className="text-tinta-2 tabular-nums">{numero(o.cantidad)}</span>
            </Casilla>
          </li>
        ))}
      </ul>
      {(todas || visibles.length < g.opciones.length) && <button type="button" onClick={() => setTodas(!todas)} className="enlace mt-1.5 inline-flex min-h-9 items-center text-sm font-semibold">{todas ? "Ver menos" : `Ver las ${numero(g.opciones.length)}`}</button>}
    </div>
  );
}
