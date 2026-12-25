import { CodigoBarras } from "@/components/prenda/codigo-barras";
import { bs, fechaHora, NOMBRE_METODO, nombrePrenda, numeroVenta, unir } from "@/lib/formato";
import type { Venta } from "@/lib/tipos";

/** Nota de venta en papel. Se ve igual en pantalla, impresa y en los dos temas. */
export function Comprobante({ venta, tienda, className }: { venta: Venta; tienda: string; className?: string }) {
  const numero = numeroVenta(venta.id);
  return (
    <div className={unir("papel mx-auto w-full max-w-[21rem] px-6 pt-6 pb-8 text-sm leading-snug [font-stretch:88%]", className)}>
      <header className="text-center">
        <p className="text-xl leading-tight font-extrabold [font-stretch:112%]">{tienda}</p>
        <p className="mt-1">{venta.sucursal.nombre}</p>
        {venta.sucursal.direccion && <p>{venta.sucursal.direccion}</p>}
      </header>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 border-y border-dashed border-current/40 py-2.5">
        <dt>Nota de venta</dt><dd className="text-right font-bold">{numero}</dd>
        <dt>Fecha</dt><dd className="text-right">{fechaHora(venta.fecha)}</dd>
        <dt>Atendió</dt><dd className="text-right">{venta.vendedor.nombreCompleto}</dd>
      </dl>
      <ul className="py-1.5">
        {venta.detallesPrendas.map((d) => (
          <li key={d.id} className="flex justify-between gap-4 py-1.5">
            <span className="min-w-0">
              <span className="block font-semibold">{nombrePrenda(d.prenda)}</span>
              <span className="block opacity-75">{d.prenda.codigo}{d.prenda.talla && `, talla ${d.prenda.talla}`}</span>
            </span>
            <span className="shrink-0 text-right tabular-nums">
              {bs(d.precioVendido)}
              {d.precioVendido < d.prenda.precio && <span className="block line-through opacity-60">{bs(d.prenda.precio)}</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="border-t border-dashed border-current/40 pt-2.5">
        <p className="flex items-baseline justify-between text-xl font-extrabold"><span>Total</span><span className="tabular-nums">{bs(venta.totalCobrado)}</span></p>
        {venta.metodosDePago.map((m, i) => (
          <p key={i} className="mt-0.5 flex justify-between"><span>{NOMBRE_METODO[m.metodo]}</span><span className="tabular-nums">{bs(m.monto)}</span></p>
        ))}
      </div>
      <CodigoBarras codigo={numero} className="mx-auto mt-5 h-11 w-44" />
      <p className="mt-2 text-center">Gracias por tu compra</p>
      <p className="mt-0.5 text-center text-xs opacity-75">Este documento no es una factura</p>
    </div>
  );
}
