/** Silueta del catálogo: mismas medidas que la página, para que nada salte al llegar. */
export default function Cargando() {
  return (
    <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32">
      <p role="status" className="sr-only">Cargando prendas</p>
      <div className="hueso h-[clamp(2.25rem,4.4vw,4rem)] w-3/5" />
      <div className="hueso mt-8 h-13 max-w-4xl" />
      <div className="hueso mt-7 h-29" />
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {Array.from({ length: 8 }, (_, i) => <div key={i}><div className="hueso aspect-[4/5] rounded-panel!" /><div className="hueso mt-3 h-5 w-3/4" /></div>)}
      </div>
    </main>
  );
}
