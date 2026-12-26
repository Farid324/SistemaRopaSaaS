/* eslint-disable @next/next/no-img-element -- las fotos ya llegan comprimidas y con caché del backend */
import type { Tono } from "@/lib/colores";
import { nombrePrenda, unir } from "@/lib/formato";
import { telaDe } from "@/lib/ropa";
import { Molde } from "./molde";

const deTela = ({ fondo, figura }: Tono) => ({ "--tela": fondo, background: fondo, color: figura }) as React.CSSProperties;

/** Miniatura para listas: la foto o, si no hay, el molde de ese tipo de prenda con su color. */
export function Miniatura({ prenda, className = "size-10" }: { prenda: { tipo: string; color?: string | null; foto: string | null }; className?: string }) {
  if (prenda.foto) return <img src={prenda.foto} alt="" loading="lazy" className={unir("shrink-0 rounded-control bg-superficie-2 object-cover", className)} />;
  return (
    <span aria-hidden className={unir("flex shrink-0 items-center justify-center rounded-control", className)} style={deTela(telaDe(prenda.color, prenda.tipo))}>
      <Molde tipo={prenda.tipo} color={prenda.color} className="size-2/3" />
    </span>
  );
}

/** Lo que se ve en el catálogo público cuando la prenda no tiene foto: su talla y su forma, en grande. */
export function Lamina({ prenda: p, className }: { prenda: { id: string; tipo: string; talla: string | null; color?: string | null }; className?: string; prioridad?: boolean }) {
  return (
    <span aria-hidden className={unir("relative block overflow-clip [container-type:inline-size]", className)} style={deTela(telaDe(p.color, p.id))}>
      <Molde tipo={p.tipo} de={p.id} color={p.color} className="absolute right-[-14cqi] bottom-[-10cqi] size-[104cqi] -rotate-12" />
      {p.talla && <span className="absolute top-[6cqi] left-[6cqi] text-[25cqi] leading-[0.8] font-black tracking-[-0.05em] [font-stretch:125%]">{p.talla}</span>}
    </span>
  );
}

/** Foto grande para el panel y las fichas. Si no hay, se dice. */
export function FotoGrande({ prenda, className, prioridad, sinAviso }: {
  prenda: { id?: string; tipo: string; marca: string | null; color?: string | null; foto: string | null };
  className?: string;
  prioridad?: boolean;
  sinAviso?: boolean;
}) {
  return (
    <div className={unir("relative overflow-clip bg-superficie-2", className)} style={prenda.foto ? undefined : deTela(telaDe(prenda.color, prenda.tipo))}>
      {prenda.foto ? (
        <img src={prenda.foto} alt={nombrePrenda(prenda)} loading={prioridad ? "eager" : "lazy"} fetchPriority={prioridad ? "high" : undefined} className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <Molde tipo={prenda.tipo} de={prenda.id} color={prenda.color} className="absolute inset-0 m-auto size-3/5" />
          {!sinAviso && <span className="absolute bottom-3 left-3 text-sm font-semibold">Sin foto todavía</span>}
        </>
      )}
    </div>
  );
}
