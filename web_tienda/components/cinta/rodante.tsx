import { unir } from "@/lib/formato";

const CIFRAS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Número que rueda como un contador mecánico al aparecer y cada vez que cambia. */
export function Rodante({ texto, className }: { texto: string; className?: string }) {
  const letras = [...texto];
  return (
    <span className={unir("inline-block whitespace-nowrap", className)}>
      <span className="sr-only">{texto}</span>
      <span aria-hidden className="rodante">
        {letras.map((l, i) => {
          const desdeElFinal = letras.length - i; // las unidades siguen siendo las mismas aunque el número crezca
          if (!/\d/.test(l)) return <span key={`s${desdeElFinal}`}>{l}</span>;
          return (
            <span key={desdeElFinal} className="rodante-cifra">
              <span style={{ "--cifra": l, "--turno": i } as React.CSSProperties}>
                {CIFRAS.map((c) => <span key={c}>{c}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
