"use client";

import { useState } from "react";
import { PrinterIcon } from "@phosphor-icons/react";
import { usePanel } from "@/components/panel/contexto";
import { CodigoBarras } from "@/components/prenda/codigo-barras";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor, Segmentado } from "@/components/ui/campos";
import { useImprimir } from "@/components/ui/imprimir";
import { bs, cuantas, nombrePrenda, precioFinal, unir } from "@/lib/formato";
import type { Prenda } from "@/lib/tipos";

/** Etiqueta de 50 × 30 mm. Las medidas van en milímetros: en pantalla y en papel es la misma. */
function Etiqueta({ prenda, tienda, conPrecio, className }: { prenda: Prenda; tienda: string; conPrecio: boolean; className?: string }) {
  return (
    <div className={unir("flex h-[30mm] w-[50mm] flex-col items-center justify-center overflow-clip bg-white px-[3mm] text-center text-[2.7mm] leading-[1.25] text-black", className)}>
      <p className="w-full truncate font-bold">{tienda}</p>
      <p className="w-full truncate">{nombrePrenda(prenda)}{prenda.talla && `, talla ${prenda.talla}`}</p>
      <CodigoBarras codigo={prenda.codigo} className="mt-[0.8mm] h-[9mm] w-[42mm]" />
      <p className="mt-[0.4mm]">{prenda.codigo}</p>
      {conPrecio && <p className="text-[4.4mm] leading-[1.1] font-extrabold">{bs(precioFinal(prenda))}</p>}
    </div>
  );
}

export function CajonEtiquetas({ prendas, alCerrar }: { prendas: Prenda[]; alCerrar: () => void }) {
  const { tienda } = usePanel();
  const { imprimir, hoja } = useImprimir();
  const [papel, setPapel] = useState<"hoja" | "rollo">("hoja");
  const [conPrecio, setConPrecio] = useState(true);

  const lista = (clase: string) => prendas.map((p) => <Etiqueta key={p.id} prenda={p} tienda={tienda} conPrecio={conPrecio} className={clase} />);
  const mandar = () =>
    imprimir(
      papel === "rollo"
        ? <><style>{"@page { size: 50mm 30mm; margin: 0 }"}</style>{lista("break-after-page")}</>
        : <><style>{"@page { margin: 10mm }"}</style><div className="flex flex-wrap gap-[3mm]">{lista("break-inside-avoid border-[0.2mm] border-dashed border-black/40")}</div></>,
    );

  return (
    <>
      <Cajon
        abierto={prendas.length > 0} alCerrar={alCerrar} titulo={`Imprimir ${cuantas(prendas.length, "etiqueta")}`}
        pie={<Boton variante="primario" icono={<PrinterIcon size={18} aria-hidden />} onClick={mandar}>Imprimir</Boton>}
      >
        <div className="space-y-5">
          <Segmentado etiqueta="Papel" valor={papel} alCambiar={setPapel} opciones={[{ valor: "hoja", texto: "Hoja carta o A4" }, { valor: "rollo", texto: "Rollo de 50 × 30 mm" }]} />
          <Interruptor etiqueta="Mostrar el precio" activo={conPrecio} alCambiar={setConPrecio} />
          <div>
            <p className="mb-2 text-sm font-semibold">Así salen</p>
            <div className="flex max-h-96 flex-wrap gap-3 overflow-y-auto rounded-control bg-superficie-2 p-3" tabIndex={0} role="region" aria-label="Vista previa de las etiquetas">{lista("rounded-sm")}</div>
          </div>
        </div>
      </Cajon>
      {hoja}
    </>
  );
}
