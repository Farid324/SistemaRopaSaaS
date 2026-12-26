import { Colgante } from "@/components/cinta/colgante";
import { BotonEnlace } from "@/components/ui/boton";

/** Página de algo que ya no está publicado: una etiqueta colgada de la cinta que lo dice y ofrece seguir. */
export function NoEsta({ titulo, children, href, boton }: { titulo: string; children: React.ReactNode; href: string; boton: string }) {
  return (
    <main id="contenido" className="relative isolate flex min-h-svh flex-col items-center overflow-clip px-5 pb-20">
      <span aria-hidden className="absolute inset-x-0 top-28 z-10 h-14 bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-4" /></span>
      <Colgante desde={14} className="mt-36 w-full max-w-[26rem]">
        <span aria-hidden className="mx-auto block h-24 w-0.5 bg-control" />
        <div className="drop-shadow-etiqueta">
          <div className="relative -mt-9 bg-etiqueta px-8 pt-20 pb-9 text-center text-impresion [--foco:var(--impresion)] [clip-path:polygon(20%_0,80%_0,100%_4.2rem,100%_100%,0_100%,0_4.2rem)]">
            <span aria-hidden className="absolute top-6 left-1/2 size-4.5 -translate-x-1/2 rounded-full bg-fondo ring-3 ring-ojal" />
            <h1 className="titular text-3xl">{titulo}</h1>
            <p className="mt-4 text-lg">{children}</p>
            <BotonEnlace href={href} variante="primario" tamano="grande" ancho className="mt-7">{boton}</BotonEnlace>
          </div>
        </div>
      </Colgante>
    </main>
  );
}
