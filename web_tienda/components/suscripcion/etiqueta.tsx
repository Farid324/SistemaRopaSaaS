import type { ReactNode } from "react";
import { CheckIcon, MinusIcon } from "@phosphor-icons/react/ssr";
import { Colgante } from "@/components/cinta/colgante";
import { bs, cuantas, diaYMes, mediodia, unir } from "@/lib/formato";
import { incluye, precioDe, tiempo } from "@/lib/planes";
import type { Plan } from "@/lib/tipos";
import { Rebaja } from "./elegir-plan";

const TALLAS = ["S", "M", "L", "XL"];
/** Cada etiqueta es de otro papel; el botón y la franja son siempre lo que más contrasta con él. */
const PAPELES = [
  { papel: "bg-cinta-reves text-impresion [--foco:var(--impresion)]", contraste: "bg-impresion! text-white!" },
  { papel: "bg-cinta text-impresion [--foco:var(--impresion)]", contraste: "bg-impresion! text-white!" },
  { papel: "bg-impresion text-white [--foco:var(--cinta)] oscuro:bg-barra-2", contraste: "bg-cinta! text-impresion!" },
];
const papelDe = (lugar: number) => PAPELES[lugar % PAPELES.length];
/** Colores para un botón que va sobre la etiqueta de ese lugar. */
export const contrasteDe = (lugar: number) => papelDe(lugar).contraste;

export interface DatosEtiqueta {
  nombre: string;
  /** Lo que va enorme: la talla o los días gratis. */
  grande: string;
  /** Lo enorme es solo un adorno: no hace falta leerlo en voz alta. */
  adorno?: boolean;
  novedad?: string | null;
  precio: ReactNode;
  detalle: string;
  trae: string[];
}

/** El nombre comparte renglón con la letra gigante: si trae una palabra larga, se angosta para no partirla. */
function anchoDe(nombre: string) {
  const larga = Math.max(...nombre.split(" ").map((p) => p.length));
  return larga > 9 ? { fontStretch: `${Math.max(62, Math.round(900 / larga))}%` } : undefined;
}
/** "M" y "30" van a todo lo ancho; "XL" y "120" dejan lugar para el nombre. */
const anchoGrande = ({ grande, adorno }: DatosEtiqueta) => (grande.length > 2 ? "[font-stretch:62%]" : grande.length > 1 && adorno ? "[font-stretch:75%]" : "[font-stretch:125%]");

const Chico = ({ children }: { children: ReactNode }) => <span className="text-base font-medium tracking-normal [font-stretch:100%]">{children}</span>;

/** Un plan, escrito como etiqueta. El lugar en que cuelga decide su talla y su papel. */
export function etiquetaDePlan(p: Plan, lugar: number): DatosEtiqueta {
  const mes = precioDe(p, 1);
  const otros = p.precios.filter((x) => x.meses > 1).map((x) => `${bs(x.final)} por ${tiempo(x.meses)}`);
  return {
    nombre: p.nombre, grande: TALLAS[lugar] ?? "XL", adorno: true, novedad: p.novedad, trae: incluye(p),
    precio: mes ? (
      <>
        {p.rebaja && <span className="mb-1.5 flex items-center gap-2 text-lg font-medium tracking-normal [font-stretch:100%]"><s className="opacity-75"><span className="sr-only">Antes </span>{bs(mes.lista)}</s><Rebaja plan={p} className={contrasteDe(lugar)} /></span>}
        {bs(mes.final)}<Chico> al mes</Chico>
      </>
    ) : "Sin precio",
    detalle: [otros.length && `O ${otros.join(", ")}.`, p.rebaja?.hasta && `La rebaja termina el ${diaYMes(mediodia(p.rebaja.hasta))}.`].filter(Boolean).join(" "),
  };
}

/** La primera etiqueta: los días gratis. */
export const etiquetaDeDias = (dias: number): DatosEtiqueta => ({
  nombre: dias === 1 ? "Día gratis" : "Días gratis", grande: String(dias), precio: <>Bs 0<Chico> para empezar</Chico></>, detalle: "Cuando terminan, eliges si sigues con un plan.",
  trae: ["todo lo que trae el plan que pruebes", "cambias de plan cuando quieras", "nada se borra al terminar"],
});

/** Con tres planes ya no cabe otra etiqueta: los días gratis se dicen solo en el texto. */
export const cabenLosDias = (dias: number, planes: number) => dias > 0 && planes < 3;
export const diasGratis = (dias: number) => `${cuantas(dias, "día")} gratis`;

/** Etiqueta de ropa con lo que cuesta y lo que trae un plan. Cuelga de la cinta y se mece. */
export function Etiqueta({ lugar, desde, hilo = "h-20 lg:h-28", className, children, ...e }: DatosEtiqueta & {
  lugar: number;
  /** Grados desde los que se suelta al aparecer. */
  desde?: number;
  /** Largo del hilo. */
  hilo?: string;
  className?: string;
  /** Lo que va al pie: el botón. */
  children?: ReactNode;
}) {
  const { papel, contraste } = papelDe(lugar);
  return (
    <Colgante desde={desde ?? (lugar % 2 ? -11 : 9)} className={className}>
      <span aria-hidden className={unir("mx-auto block w-0.5 bg-control", hilo)} />
      <div className="drop-shadow-etiqueta">
        <div className={unir("relative -mt-9 px-7 pt-14 pb-7 [clip-path:polygon(22%_0,78%_0,100%_4.2rem,100%_100%,0_100%,0_4.2rem)]", papel)}>
          <span aria-hidden className="absolute top-6 left-1/2 size-4.5 -translate-x-1/2 rounded-full bg-fondo ring-3 ring-control" />
          <p className="mt-4 flex items-end justify-between gap-3">
            <span className="min-w-0 text-lg leading-tight font-bold [overflow-wrap:anywhere]" style={anchoDe(e.nombre)}>{e.nombre}</span>
            <span aria-hidden={e.adorno || undefined} className={unir("-mb-3 text-[6.5rem] leading-[0.8] font-black tracking-[-0.06em]", anchoGrande(e))}>{e.grande}</span>
          </p>
          {e.novedad && <p className={unir("-mx-7 mt-9 px-7 py-2 font-bold", contraste)}>{e.novedad}</p>}
          <p className={unir("pt-5 text-3xl font-extrabold tracking-[-0.03em] [font-stretch:115%]", !e.novedad && "mt-9 border-t border-current/25")}>{e.precio}</p>
          <p className="mt-1 min-h-[2lh] text-sm">{e.detalle}</p>
          <ul className="mt-4 space-y-2">
            {e.trae.map((t) => {
              const sin = t.startsWith("sin ");
              const Icono = sin ? MinusIcon : CheckIcon;
              return <li key={t} className={unir("flex items-start gap-2.5", sin && "opacity-70")}><Icono size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden /><span className="first-letter:uppercase">{t}</span></li>;
            })}
          </ul>
          {children}
        </div>
      </div>
    </Colgante>
  );
}
