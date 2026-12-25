import { cabenLosDias, contrasteDe, type DatosEtiqueta, diasGratis, Etiqueta, etiquetaDeDias, etiquetaDePlan } from "@/components/suscripcion/etiqueta";
import { BotonEnlace, claseBoton } from "@/components/ui/boton";
import { consulta } from "@/lib/api";
import { unir } from "@/lib/formato";
import type { Plan } from "@/lib/tipos";

interface Colgada extends DatosEtiqueta {
  id: string;
  href: string;
  boton: string;
  /** Lo que conviene saber antes de tocar el botón. */
  nota?: string;
}

/** Los planes como etiquetas de ropa colgadas de la cinta. La primera son los días gratis. */
export function Planes({ planes, dias, tienda }: { planes: Plan[] | null; dias: number; tienda: string }) {
  const gratis = dias > 0 && diasGratis(dias);
  const conDias = !!planes && cabenLosDias(dias, planes.length);
  const etiquetas: Colgada[] = [
    ...(conDias ? [{ ...etiquetaDeDias(dias), id: "prueba", href: `/crear-negocio${consulta({ tienda })}`, boton: "Empezar gratis" }] : []),
    ...(planes ?? []).map((p, i) => ({
      ...etiquetaDePlan(p, conDias ? i + 1 : i), id: p.id, href: `/crear-negocio${consulta({ plan: p.id, tienda })}`, boton: `Elegir ${p.nombre}`, nota: gratis ? `Primero, tus ${gratis}.` : undefined,
    })),
  ];

  return (
    <section id="planes" className="relative scroll-mt-4" aria-labelledby="titulo-planes">
      <div className="contenedor relative z-10">
        <h2 id="titulo-planes" className="titular text-[clamp(2.5rem,7.5vw,7rem)]">Elige tu talla</h2>
        <p className="mt-5 max-w-[46ch] text-lg lg:mt-7 lg:text-xl/snug">{gratis ? `Empiezas con ${gratis}. Elegir un plan no te cobra nada: pagas recién cuando terminan, si quieres seguir.` : "Eliges un plan al crear tu negocio y se activa con tu primer pago. No hay cobros automáticos."}</p>
      </div>
      <div data-cinta="cordel" aria-hidden className="mt-14 h-1 lg:mt-20" />
      <span aria-hidden className="cinta-plana absolute inset-x-0 -mt-3 h-12 bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-3" /></span>
      {planes?.length ? (
        <ul className="relative z-10 mx-auto flex w-full max-w-328 gap-6 overflow-x-auto overflow-y-clip px-5 pb-10 [scrollbar-width:none] max-lg:-mb-18 max-lg:snap-x max-lg:snap-mandatory max-lg:pb-28 lg:justify-center lg:gap-8 lg:overflow-visible lg:px-10 xl:gap-12">
          {etiquetas.map(({ id, href, boton, nota, ...e }, i) => (
            <li key={id} data-cuelga="plan" className="shrink-0 max-lg:snap-center">
              <Etiqueta {...e} lugar={i} className="w-70 xl:w-80">
                <BotonEnlace href={href} tamano="grande" ancho className={unir("mt-7 border-0! hover:opacity-90", contrasteDe(i))}>{boton}</BotonEnlace>
                {nota && <p className="mt-2.5 text-center text-sm">{nota}</p>}
              </Etiqueta>
            </li>
          ))}
        </ul>
      ) : (
        <p className="contenedor relative z-10 mt-24 text-lg">No pudimos cargar los planes ahora. <a href="/registro" className={claseBoton({ variante: "secundario" })}>Crear una cuenta</a></p>
      )}
    </section>
  );
}
