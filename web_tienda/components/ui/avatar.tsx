/* eslint-disable @next/next/no-img-element -- las fotos ya llegan comprimidas y con caché del backend */
import { tonoDe } from "@/lib/colores";
import { iniciales, unir } from "@/lib/formato";

/** Foto de una persona o, si no tiene, sus iniciales sobre un color que siempre es el mismo para ella. */
export function Avatar({ nombre, foto, className = "size-9 text-sm" }: { nombre: string; foto?: string | null; className?: string }) {
  if (foto) return <img src={foto} alt="" referrerPolicy="no-referrer" className={unir("shrink-0 rounded-full object-cover", className)} />;
  const { fondo, figura } = tonoDe(nombre);
  return (
    <span aria-hidden className={unir("flex shrink-0 items-center justify-center rounded-full font-bold", className)} style={{ background: fondo, color: figura }}>
      {iniciales(nombre)}
    </span>
  );
}
