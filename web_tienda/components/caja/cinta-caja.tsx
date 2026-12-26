import { unir } from "@/lib/formato";
import type { CajaDeSucursal } from "@/lib/tipos";

/**
 * Todo lo que entró a la caja es una cinta: primero el cambio, después lo vendido en efectivo.
 * Los gastos le cortan la punta, y lo que sigue estirado es lo que tiene que haber.
 */
export function CintaDeCaja({ caja: { cambio, efectivo, gastado }, chica, className }: { caja: CajaDeSucursal; chica?: boolean; className?: string }) {
  const entro = cambio + efectivo;
  const parte = (monto: number) => (entro && monto ? Math.min(Math.max((monto / entro) * 100, 3), 100) : 0); // lo muy chico también se tiene que ver
  const corte = parte(gastado);
  const tramos = [{ nombre: "Cambio", ancho: parte(cambio), desde: 0 }, { nombre: "Ventas en efectivo", ancho: parte(efectivo), desde: 100 - parte(efectivo) }];

  return (
    // Los mismos montos están escritos al lado
    <div aria-hidden className={unir("relative mr-3", chica ? "h-9" : "h-14", className)}>
      <span className="absolute inset-0 overflow-clip rounded-sm bg-superficie-2"><span className="marcas absolute inset-x-0 bottom-0 h-2.5 opacity-30 [--marca:var(--tinta)]" /></span>
      {entro > 0 && (
        <span className="tira absolute inset-0 rounded-l-sm bg-cinta text-impresion" style={{ "--falta": `${corte}%` } as React.CSSProperties}>
          {!chica && tramos.map((t) => t.ancho > 17 && t.desde < 100 - corte && (
            <span key={t.nombre} className="absolute top-1.5 truncate px-3 text-base font-bold [font-stretch:72%]" style={{ left: `${t.desde}%`, width: `${Math.min(t.ancho, 100 - corte - t.desde)}%` }}>{t.nombre}</span>
          ))}
          {cambio > 0 && efectivo > 0 && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-impresion" style={{ left: `${tramos[1].desde}%` }} />}
          <span className={unir("marcas absolute inset-x-0 bottom-0", chica ? "h-3" : "h-4")} />
        </span>
      )}
      {corte > 0 && (
        <span key={gastado} className="trozo absolute inset-y-0 right-0 overflow-clip rounded-r-sm bg-cinta text-impresion" style={{ width: `${corte}%`, "--giro": `${Math.min(60 / corte, 5)}deg` } as React.CSSProperties}>
          {!chica && corte > 14 && <span className="absolute inset-x-0 top-1.5 truncate px-3 text-base font-bold [font-stretch:72%]">Gastos</span>}
          <span className={unir("marcas absolute inset-x-0 bottom-0", chica ? "h-3" : "h-4")} />
        </span>
      )}
    </div>
  );
}
