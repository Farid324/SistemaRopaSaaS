import { unir } from "@/lib/formato";

const CORTES = {
  derecha: "[clip-path:polygon(0_0,100%_0,calc(100%-0.35em)_100%,0_100%)]",
  izquierda: "[clip-path:polygon(0.35em_0,100%_0,100%_100%,0_100%)]",
};

/** Un tramo grande de cinta, visto de frente y cortado en diagonal por un lado. Su tamaño sale del tamaño de letra. */
export function Tramo({ numeros, corte, className }: { numeros: number[]; corte: keyof typeof CORTES; className?: string }) {
  return (
    <span aria-hidden className={unir("relative flex shrink-0 bg-cinta leading-none font-extrabold text-impresion tabular-nums [font-stretch:70%]", CORTES[corte], className)}>
      {numeros.map((n) => <span key={n} className={unir("w-[2.2em] shrink-0 pt-[0.24em] pb-[0.42em] text-center", n % 10 === 0 && "text-decena")}>{n}</span>)}
      <span className="marcas absolute inset-x-0 bottom-0 h-[0.3em] [--mm:0.22em]" />
    </span>
  );
}
