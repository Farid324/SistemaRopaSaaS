"use client";

import { type ReactNode, useState } from "react";
import { unir } from "@/lib/formato";

export interface Barra {
  clave: string;
  /** Lo que se imprime en la cinta, bajo la barra. */
  etiqueta: string;
  /** El tramo completo, para el detalle: "lunes, 21 de diciembre". */
  detalle: string;
  valor: number;
}

/** Líneas de referencia en números redondos: 0 a 3.200 → 1.000, 2.000, 3.000, 4.000. */
function escala(max: number): { tope: number; lineas: number[] } {
  if (max <= 0) return { tope: 1, lineas: [] };
  const base = 10 ** Math.floor(Math.log10(max / 3));
  const salto = Math.max([1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => max / p <= 4 && Number.isInteger(p)) ?? 1, 1);
  const n = Math.ceil(max / salto);
  return { tope: n * salto, lineas: Array.from({ length: n }, (_, i) => (i + 1) * salto) };
}

/** Barras que se levantan desde la cinta. La última es el tramo actual y va en rojo, como las decenas. */
export function Barras({ titulo, resumen, datos, formato, cargando, enTabla }: {
  titulo: string;
  resumen: ReactNode;
  datos: Barra[];
  formato: (n: number) => string;
  cargando?: boolean;
  enTabla?: boolean;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const { tope, lineas } = escala(Math.max(0, ...datos.map((d) => d.valor)));
  const elegida = sel === null ? null : datos[sel];

  return (
    <figure className="flex min-w-0 flex-col">
      <figcaption className="mb-4">
        <span className="block font-semibold">{titulo}</span>
        <span className="text-sm text-tinta-2">{resumen}</span>
      </figcaption>

      {enTabla ? (
        <div className="max-h-60 overflow-y-auto rounded-control border border-linea" tabIndex={0} role="region" aria-label={titulo}>
          <table className="tabla">
            <thead><tr><th scope="col">Periodo</th><th scope="col" className="num">{titulo}</th></tr></thead>
            <tbody>{[...datos].reverse().map((d) => <tr key={d.clave}><td>{d.detalle}</td><td className="num">{formato(d.valor)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div
          role="group" aria-label={`Gráfico de ${titulo.toLowerCase()}. Usa las flechas para recorrerlo.`} tabIndex={0}
          className={unir("flex min-h-56 flex-1 flex-col rounded-sm pt-3 transition-opacity duration-200", cargando && "opacity-50")}
          onPointerLeave={() => setSel(null)} onBlur={() => setSel(null)}
          onKeyDown={(e) => {
            const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!paso) return;
            e.preventDefault();
            setSel((s) => Math.min(Math.max((s ?? (paso > 0 ? -1 : datos.length)) + paso, 0), datos.length - 1));
          }}
        >
          <div className="relative flex-1">
            {lineas.map((l) => (
              <div key={l} className="absolute inset-x-0 border-t border-[var(--rejilla)]" style={{ bottom: `${(l / tope) * 100}%` }}>
                <span className="absolute bottom-0.5 left-0 text-xs text-tinta-2 tabular-nums">{formato(l)}</span>
              </div>
            ))}
            <div className="absolute inset-y-0 right-0 left-14 flex">
              {datos.map((d, i) => (
                <div key={i} className="flex h-full min-w-0 flex-1 justify-center overflow-clip [overflow-clip-margin:0]" onPointerEnter={() => setSel(i)} onPointerDown={() => setSel(i)}>
                  <span
                    className={unir("barra block h-full w-6 max-w-[62%] rounded-t-sm", sel === null || sel === i ? "bg-tinta" : "bg-tinta/30")}
                    style={{ "--baja": `${100 - (d.valor / tope) * 100}%`, "--turno": i } as React.CSSProperties}
                  />
                </div>
              ))}
            </div>
            {elegida && sel !== null && (
              <div
                role="status" className="pointer-events-none absolute z-10 rounded-control bg-tinta px-3 py-2 text-sm whitespace-nowrap text-fondo shadow-flotante"
                style={{
                  left: `calc(3.5rem + (100% - 3.5rem) * ${(sel + 0.5) / datos.length})`,
                  bottom: `calc(${(elegida.valor / tope) * 100}% + 0.5rem)`,
                  transform: `translateX(-${sel < datos.length * 0.25 ? 20 : sel > datos.length * 0.75 ? 80 : 50}%)`,
                }}
              >
                <span className="block font-bold tabular-nums">{formato(elegida.valor)}</span>
                <span className="block text-xs opacity-80">{elegida.detalle}</span>
              </div>
            )}
          </div>
          <div className="relative overflow-clip rounded-sm bg-cinta text-impresion">
            <span className="marcas absolute inset-x-0 top-0 h-1.5 -scale-y-100 opacity-70 [--mm:6px]" aria-hidden />
            <div className="ml-14 flex h-8 items-end pb-1" aria-hidden>
              {datos.map((d, i) => (
                <span key={d.clave} className={unir("min-w-0 flex-1 text-center text-[0.8125rem] leading-none font-bold whitespace-nowrap [font-stretch:75%]", i === datos.length - 1 && "text-decena")}>{d.etiqueta}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
