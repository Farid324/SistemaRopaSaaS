/** Números de la cinta: más de los que caben en la página más larga. */
const CENTIMETROS = 80;

/**
 * Cinta que sale de su rollo a medida que se lee: la punta queda siempre a la misma altura de la
 * pantalla y la cinta baja con ella. Es solo CSS (`sticky`): el tramo todavía enrollado está por encima
 * del borde y se recorta. Va dentro de un contenedor `relative` tan alto como el texto que acompaña.
 */
export function CintaTirada() {
  return (
    <div aria-hidden className="absolute inset-y-0 left-0 w-3 lg:w-48">
      <svg viewBox="0 0 32 32" fill="none" className="rollo absolute inset-x-0 top-0 size-48 max-lg:hidden">
        <circle cx="16" cy="16" r="11.33" stroke="var(--cinta-2)" strokeWidth="9.34" />
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} d={i % 3 ? "M.3 16h2.1" : "M.3 16h4.4"} stroke="var(--impresion)" strokeWidth={0.32} transform={`rotate(${i * 15} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="9.8" stroke="var(--impresion)" strokeOpacity="0.28" strokeWidth="0.16" />
        <circle cx="16" cy="16" r="8.2" stroke="var(--impresion)" strokeOpacity="0.28" strokeWidth="0.16" />
      </svg>
      <div className="absolute top-0 bottom-0 left-0 w-3 overflow-clip lg:top-24 lg:w-14">
        <div className="cinta-tirada bg-cinta text-impresion">
          <span className="marcas-v absolute inset-y-0 right-0 w-2 lg:w-4" />
          {Array.from({ length: CENTIMETROS }, (_, i) => CENTIMETROS - 1 - i).map((n) => (
            <span key={n} className={`grid h-20 content-end pb-1 pl-2.5 text-2xl leading-none font-extrabold tabular-nums [font-stretch:68%] max-lg:invisible ${n % 10 === 0 && n ? "text-decena" : ""}`}>{n || ""}</span>
          ))}
          <span className="absolute inset-x-0 bottom-0 h-2 bg-control lg:h-3" />
        </div>
      </div>
    </div>
  );
}
