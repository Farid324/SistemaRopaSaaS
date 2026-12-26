import { TituloLista } from "@/components/publico/titulo-lista";

/** Silueta de la lista de tiendas: mismas medidas que la página, para que nada salte al llegar. */
export default function Cargando() {
  return (
    <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32">
      <p role="status" className="sr-only">Cargando tiendas</p>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5"><TituloLista en="/tiendas" /><div className="hueso h-12 w-full rounded-control! sm:max-w-sm" /></div>
      <div className="hueso mt-7 h-13 w-full rounded-control! sm:max-w-sm" />
      <div className="mt-8 divide-y divide-linea border-y border-linea">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-5 gap-y-5 py-6 lg:grid-cols-[6.5rem_minmax(0,1fr)_auto] lg:gap-x-9 lg:py-8">
            <div className="hueso aspect-[100/116]" />
            <div><div className="hueso h-[clamp(1.625rem,3.8vw,3.25rem)] w-3/5" /><div className="hueso mt-2 h-6 w-2/5" /></div>
            <div className="grid grid-cols-3 gap-2 max-lg:col-span-2 lg:grid-cols-[repeat(3,6.5rem)]">{[0, 1, 2].map((n) => <div key={n} className="hueso aspect-[4/5] rounded-panel!" />)}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
