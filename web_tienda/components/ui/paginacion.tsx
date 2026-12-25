import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import { numero } from "@/lib/formato";
import { Boton } from "./boton";

export function Paginacion({ pagina, porPagina, total, alCambiar }: { pagina: number; porPagina: number; total: number; alCambiar: (pagina: number) => void }) {
  if (total <= porPagina && pagina === 1) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-3 border-t border-linea px-4 py-3 text-sm text-tinta-2">
      <p className="tabular-nums">{numero(desde)} a {numero(hasta)} de {numero(total)}</p>
      <div className="flex gap-2">
        <Boton tamano="chico" disabled={pagina <= 1} onClick={() => alCambiar(pagina - 1)} icono={<CaretLeftIcon size={15} aria-hidden />}>Anterior</Boton>
        <Boton tamano="chico" disabled={hasta >= total} onClick={() => alCambiar(pagina + 1)}>Siguiente<CaretRightIcon size={15} aria-hidden /></Boton>
      </div>
    </nav>
  );
}
