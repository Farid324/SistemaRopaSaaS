import { Colgante } from "@/components/cinta/colgante";
import { diaYMes, fechaCompleta, mediodia, unir } from "@/lib/formato";
import type { Suscripcion } from "@/lib/tipos";

const BLANCO = "bg-etiqueta text-impresion";
const LILA = "bg-cinta text-impresion";
const NEGRO = "bg-impresion text-white oscuro:bg-barra-2";

interface Cara { papel: string; grande: string; frase: string; pie?: string; sello?: string; bien?: boolean }

/** "28 días gratis"; el último día no es un cero, es hoy. */
const cuenta = (dias: number, uno: string, varios: string, ultimo: string) => (dias > 0 ? { grande: String(dias), frase: dias === 1 ? uno : varios } : { grande: "Hoy", frase: ultimo });

function caraDe({ situacion, quedan, venceEl }: Suscripcion, suspendida?: boolean, conGratis?: boolean): Cara {
  const dias = quedan ?? 0;
  const vencio = venceEl ? `Venció el ${diaYMes(mediodia(venceEl))}` : undefined;
  const hasta = venceEl ? `Hasta el ${fechaCompleta(mediodia(venceEl))}` : undefined;
  if (suspendida) return { papel: BLANCO, grande: "0", frase: "días de acceso", pie: hasta && dias >= 0 ? `Su plan: ${hasta.toLowerCase()}` : vencio, sello: "Suspendida" };
  switch (situacion) {
    case "PRUEBA": return { papel: BLANCO, ...cuenta(dias, "día gratis", "días gratis", "es el último día gratis"), pie: hasta };
    case "ACTIVA": return { papel: LILA, ...cuenta(dias, "día pagado", conGratis ? "días gratis y pagados" : "días pagados", "es el último día pagado"), pie: hasta, sello: "Pagado", bien: true };
    case "GRACIA": return { papel: LILA, ...cuenta(dias, "día para pagar", "días para pagar", "es el último día para pagar"), pie: vencio, sello: "Vencido" };
    case "PAUSA": return { papel: BLANCO, grande: "0", frase: "días", pie: vencio, sello: "En pausa" };
    case "CORTESIA": return { papel: NEGRO, grande: "Bs 0", frase: "Gratis siempre", pie: "No vence ni se paga" };
    case "SIN_ACTIVAR": return { papel: BLANCO, grande: "0", frase: "días", pie: "Se activa con el primer pago" };
  }
}

/** El número se angosta cuando hay sello, para que nunca quede tapado. */
function tallaDe({ grande, sello }: Cara) {
  if (grande.length > 3) return "text-[4rem] tracking-[-0.05em]";
  const ancho = grande.length > 2 ? (sello ? "[font-stretch:62%]" : "[font-stretch:75%]") : sello && grande.length > 1 ? "[font-stretch:100%]" : "[font-stretch:125%]";
  return unir("text-[6rem] tracking-[-0.06em]", ancho);
}

/** Etiqueta con los días que le quedan a una tienda. El sello cae cuando cambia su situación. */
export function Vigencia({ titulo, detalle, suscripcion, suspendida, conGratis, hilo = "h-14", desde = 10, className }: {
  titulo: string;
  detalle?: string;
  suscripcion: Suscripcion;
  /** La suspendió el Super Admin. */
  suspendida?: boolean;
  /** Pagó y todavía le quedan días gratis. */
  conGratis?: boolean;
  /** Largo del hilo del que cuelga. */
  hilo?: string;
  /** Grados desde los que se suelta al aparecer: con el hilo largo, menos. */
  desde?: number;
  className?: string;
}) {
  const cara = caraDe(suscripcion, suspendida, conGratis);
  return (
    <Colgante desde={desde} className={unir("w-66 select-none", className)}>
      <span aria-hidden className={unir("mx-auto block w-0.5 bg-control", hilo)} />
      <div className="drop-shadow-etiqueta">
        <div className={unir("relative -mt-8 px-6 pt-12 pb-9 [clip-path:polygon(22%_0,78%_0,100%_3.8rem,100%_100%,0_100%,0_3.8rem)]", cara.papel)}>
          <span aria-hidden className="absolute top-5 left-1/2 size-4 -translate-x-1/2 rounded-full bg-fondo ring-3 ring-control" />
          <p className="mt-5 text-lg leading-tight font-bold [overflow-wrap:anywhere]">{titulo}</p>
          {detalle && <p className="mt-0.5 text-sm">{detalle}</p>}
          <p className={unir("mt-7 leading-[0.8] font-black whitespace-nowrap", tallaDe(cara))}>{cara.grande}</p>
          <p className="mt-4 text-lg leading-tight font-bold">{cara.frase}</p>
          {cara.pie && <p className="mt-0.5 text-sm">{cara.pie}</p>}
          {cara.sello && (
            <span key={`${cara.sello}${suscripcion.venceEl}`} className={unir("absolute top-[8.25rem] right-4 -rotate-12 animate-[sellar_340ms_520ms_var(--salir)_backwards] rounded-sm border-[3px] px-2 py-0.5 text-lg leading-tight font-extrabold", cara.papel, cara.bien ? "border-sello text-sello!" : "border-decena text-decena!")}>{cara.sello}</span>
          )}
          <span aria-hidden className="marcas absolute inset-x-0 bottom-0 h-3 [--mm:6px]" />
        </div>
      </div>
    </Colgante>
  );
}
