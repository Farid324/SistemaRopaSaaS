import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import { Boton, BotonEnlace } from "@/components/ui/boton";

/** Anterior y siguiente de una lista pública. Si todo entra en una página, no aparece. */
export function Paginas({ pagina, total, porPagina, aDonde }: { pagina: number; total: number; porPagina: number; aDonde: (pagina: number) => string }) {
  const ultima = Math.ceil(total / porPagina);
  if (ultima < 2) return null;
  const boton = (a: number, contenido: React.ReactNode) => a >= 1 && a <= ultima
    ? <BotonEnlace href={aDonde(a)} tamano="grande" className="max-sm:flex-1">{contenido}</BotonEnlace>
    : <Boton tamano="grande" disabled className="max-sm:flex-1">{contenido}</Boton>;
  return (
    <nav aria-label="Páginas" className="mt-14 flex items-center justify-between gap-4 border-t border-linea pt-5 max-sm:flex-wrap">
      {boton(pagina - 1, <><CaretLeftIcon size={16} aria-hidden />Anterior</>)}
      <p className="text-tinta-2 tabular-nums max-sm:order-first max-sm:w-full max-sm:text-center">Página {pagina} de {ultima}</p>
      {boton(pagina + 1, <>Siguiente<CaretRightIcon size={16} aria-hidden /></>)}
    </nav>
  );
}
