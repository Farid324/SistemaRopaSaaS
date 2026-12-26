import { TituloLista } from "@/components/publico/titulo-lista";

/** Silueta del catálogo: mismas medidas que la página, para que nada salte al llegar. */
export default function Cargando() {
  return (
    <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32">
      <p role="status" className="sr-only">Cargando prendas</p>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5"><TituloLista en="/prendas" /><div className="hueso h-12 w-full rounded-control! sm:max-w-sm" /></div>
      <div className="hueso mt-7 h-13 w-full rounded-control! sm:max-w-lg" />
      <div className="mt-7 grid grid-cols-1 gap-x-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-x-14">
        <div className="hueso h-[34rem] max-lg:hidden" />
        <div>
          <div className="hueso h-29 max-lg:hidden" />
          <div className="hueso h-11 rounded-control! lg:mt-7 lg:ml-auto lg:h-10 lg:w-44" />
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <div key={i}><div className="hueso aspect-[4/5] rounded-panel!" /><div className="hueso mt-3 h-5 w-3/4" /></div>)}
          </div>
        </div>
      </div>
    </main>
  );
}
