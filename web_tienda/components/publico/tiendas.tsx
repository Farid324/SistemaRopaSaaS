"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { StorefrontIcon } from "@phosphor-icons/react/ssr";
import { Boton } from "@/components/ui/boton";
import { Buscador } from "@/components/ui/campos";
import { Vacio } from "@/components/ui/estados";
import { enDireccion, type FiltrosCatalogo, SIN_FILTROS } from "@/lib/catalogo";
import { cuantas, unir } from "@/lib/formato";
import type { ListaTiendas } from "@/lib/tipos";
import { FilaTienda } from "./fila-tienda";
import { Paginas } from "./paginas";
import { PestanasLista } from "./pestanas-lista";
import { TituloLista } from "./titulo-lista";

/** Las tiendas que publican sus prendas: se buscan por nombre y por ciudad. */
export function Tiendas({ valores, datos: { items, total, porPagina, ciudades }, invita }: {
  valores: FiltrosCatalogo;
  datos: ListaTiendas;
  /** A quien no tiene tienda se le ofrece crear la suya. */
  invita: boolean;
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [f, adelantar] = useOptimistic(valores);
  const ciudad = f.ciudad[0] ?? "";
  const aDonde = (cambios: Partial<FiltrosCatalogo>) => `/tiendas${enDireccion({ buscar: f.buscar, ciudad: f.ciudad, pagina: "1", ...cambios })}`;
  function ir(cambios: Partial<FiltrosCatalogo>) {
    iniciar(() => {
      adelantar({ ...f, pagina: "1", ...cambios });
      router.replace(aDonde(cambios), { scroll: false });
    });
  }
  const deCiudad = (valor: string) => ({ ciudad: valor ? [valor] : [] });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <TituloLista en="/tiendas" total={total} />
        <Buscador etiqueta="Buscar tiendas" valor={f.buscar} alBuscar={(buscar) => ir({ buscar })} placeholder="El nombre de la tienda" className="w-full sm:max-w-sm [&>input]:min-h-12 [&>input]:text-lg" />
      </div>
      <p role="status" className="sr-only">{cargando ? "Buscando" : cuantas(total, "tienda")}</p>

      {(ciudades.length > 1 || ciudad) && (
        <PestanasLista
          etiqueta="Ciudad" elegida={ciudad} pestanas={[{ valor: "", texto: "Todas" }, ...ciudades.map((c) => ({ ...c, texto: c.valor }))]} className="mt-7"
          aDonde={(valor) => aDonde(deCiudad(valor))} alElegir={(valor) => ir(deCiudad(valor))}
        />
      )}

      {items.length > 0 ? (
        <ul aria-busy={cargando} className={unir("mt-8 divide-y divide-linea border-y border-linea transition-opacity duration-200", cargando && "opacity-60 delay-150")}>
          {items.map((t) => <li key={t.enlace}><FilaTienda tienda={t} /></li>)}
        </ul>
      ) : (
        <Vacio
          className="mt-6 min-h-80 justify-center" icono={<StorefrontIcon size={52} aria-hidden />} titulo={f.buscar || ciudad ? "Ninguna tienda se llama así" : "Todavía no hay tiendas publicadas"}
          accion={(f.buscar || ciudad) && <Boton onClick={() => ir(SIN_FILTROS)}>Ver todas</Boton>}
        >
          {f.buscar || ciudad ? "Prueba con otra palabra o mira en todas las ciudades." : "Cuando una tienda publique sus prendas, aparece aquí."}
        </Vacio>
      )}
      <Paginas pagina={Number(f.pagina)} total={total} porPagina={porPagina} aDonde={(n) => aDonde({ pagina: String(n) })} />

      {invita && <p className="mt-10 text-lg">¿Tienes una tienda de ropa? <Link href="/crear-negocio" className="enlace font-semibold">Crea tu negocio</Link> y tendrás tu propia página aquí.</p>}
    </>
  );
}
