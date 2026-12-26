"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, ViewTransition } from "react";
import { CoatHangerIcon, SlidersHorizontalIcon, XIcon } from "@phosphor-icons/react/ssr";
import { Rodante } from "@/components/cinta/rodante";
import { Boton, BotonEnlace } from "@/components/ui/boton";
import { Buscador, Selector } from "@/components/ui/campos";
import { Cajon } from "@/components/ui/cajon";
import { Vacio } from "@/components/ui/estados";
import { enDireccion, type FiltrosCatalogo, nombreOpcion, puestos, SIN_FILTROS, ULTIMO_CATALOGO } from "@/lib/catalogo";
import { cuantas, numero, unir } from "@/lib/formato";
import { useMedia } from "@/lib/ganchos";
import type { CatalogoPublico, FiltroLista } from "@/lib/tipos";
import { FilaTienda } from "./fila-tienda";
import { Filtros } from "./filtros";
import { Paginas } from "./paginas";
import { PestanasLista } from "./pestanas-lista";
import { ReglaPrecio } from "./regla-precio";
import { TarjetaPrenda } from "./tarjeta-prenda";
import { TituloLista } from "./titulo-lista";

/** Las prendas publicadas, con todo lo que se puede elegir de ellas. Es el mismo en el catálogo de todas y en la página de una tienda. */
export function Catalogo({ valores, datos, tienda }: {
  valores: FiltrosCatalogo;
  datos: CatalogoPublico;
  /** El enlace de la tienda, si es la página de una. */
  tienda?: string;
}) {
  const base = tienda ? `/tiendas/${tienda}` : "/prendas";
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [f, adelantar] = useOptimistic(valores); // los controles responden al instante; la lista llega después
  const [abierto, setAbierto] = useState(false);
  const grande = useMedia("(min-width: 1024px)");
  const { items, total, porPagina, precios, opciones, tiendas } = datos;
  const menos: FiltroLista[] = tienda ? ["para", "tienda"] : ["para"];
  const elegidos = puestos(f, opciones, menos);
  const hayFiltros = elegidos.length > 0 || f.para.length > 0 || !!f.buscar;
  const sinNada = !total && !elegidos.length; // no hay nada que filtrar ni que ordenar
  const direccion = enDireccion(valores);
  useEffect(() => { try { sessionStorage.setItem(ULTIMO_CATALOGO, base + direccion); } catch { /* sin almacenamiento: vuelve al catálogo completo */ } }, [base, direccion]);

  function ir(cambios: Partial<FiltrosCatalogo>) {
    const nuevos = { ...f, pagina: "1", ...cambios };
    iniciar(() => {
      adelantar(nuevos);
      router.replace(base + enDireccion(nuevos), { scroll: false, transitionTypes: ["filtro"] });
    });
  }
  const limpiar = () => ir({ ...SIN_FILTROS, orden: f.orden });

  const para = opciones.para.map((o) => ({ ...o, texto: nombreOpcion("para", o) }));
  const deQuien = f.para[0] ?? "";
  const soloPara = (valor: string) => ({ para: valor ? [valor] : [] });

  const filtros = <Filtros f={f} opciones={opciones} cambiar={ir} menos={menos} />;
  const regla = precios.tramos.length > 4 && <ReglaPrecio {...precios} desde={Number(f.desde) || null} hasta={Number(f.hasta) || null} alCambiar={(desde, hasta) => ir({ desde: desde ? String(desde) : "", hasta: hasta ? String(hasta) : "" })} />;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        {tienda
          ? <h2 className="titular text-[clamp(2rem,3.8vw,3.25rem)]"><Rodante texto={numero(total)} /> {total === 1 ? "prenda" : "prendas"}</h2>
          : <TituloLista en="/prendas" total={total} />}
        <Buscador etiqueta="Buscar prendas" valor={f.buscar} alBuscar={(buscar) => ir({ buscar })} placeholder={tienda ? "Blusa roja M" : "Blusa roja M, o una tienda"} className="w-full sm:max-w-sm [&>input]:min-h-12 [&>input]:text-lg" />
      </div>
      <p role="status" className="sr-only">{cargando ? "Buscando" : cuantas(total, "prenda")}</p>

      {tiendas.length > 0 && !tienda && (
        <ul className="mt-8 divide-y divide-linea border-y border-linea">{tiendas.map((t) => <li key={t.enlace}><FilaTienda tienda={t} /></li>)}</ul>
      )}

      {(para.length > 1 || deQuien) && (
        <PestanasLista
          etiqueta="Para quién" elegida={deQuien} pestanas={[{ valor: "", texto: "Todo" }, ...para]} className="mt-7"
          aDonde={(valor) => base + enDireccion({ ...f, ...soloPara(valor), pagina: "1" })} alElegir={(valor) => ir(soloPara(valor))}
        />
      )}

      <div className={unir("mt-7 grid grid-cols-1 gap-x-10 xl:gap-x-14", !sinNada && "lg:grid-cols-[15rem_minmax(0,1fr)]")}>
        <aside aria-label="Filtros" className={sinNada ? "hidden" : "max-lg:hidden"}>
          {/* La columna acompaña la lista; si no entra en la pantalla, se desplaza por su cuenta */}
          <div className="sticky top-6 -mr-3 max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain pr-3 [scrollbar-width:thin]">{grande && filtros}</div>
        </aside>

        <div className="min-w-0">
          <div className="max-lg:hidden">{grande && !sinNada && regla}</div>
          <div className={unir("flex flex-wrap items-center justify-between gap-3 lg:mt-7", sinNada && "hidden")}>
            <Boton onClick={() => setAbierto(true)} icono={<SlidersHorizontalIcon size={20} aria-hidden />} className="flex-1 lg:hidden">Filtros{elegidos.length > 0 && <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-marcado px-1.5 text-xs text-sobre-marcado">{elegidos.length}</span>}</Boton>
            {elegidos.length > 0 && (
              <ul aria-label="Filtros puestos" className="flex min-w-0 flex-wrap items-center gap-1.5 max-lg:order-last max-lg:w-full">
                {elegidos.map((e) => (
                  <li key={e.clave}>
                    <button type="button" onClick={() => ir(e.sin)} aria-label={`Quitar ${e.texto}`} className="flex h-9 items-center gap-1.5 rounded-full bg-primario-suave pr-2.5 pl-3.5 text-sm font-semibold transition-[transform,background-color] duration-150 hover:bg-cinta hover:text-impresion active:scale-[0.97] tactil:h-10">{e.texto}<XIcon size={14} weight="bold" aria-hidden /></button>
                  </li>
                ))}
                <li><button type="button" onClick={limpiar} className="enlace flex h-9 items-center px-2 text-sm font-semibold tactil:h-10">Quitar todo</button></li>
              </ul>
            )}
            <Selector etiqueta="Ordenar" etiquetaOculta value={f.orden} alCambiar={(orden) => ir({ orden })} opciones={[{ valor: "recientes", texto: "Lo más nuevo" }, { valor: "precioMenor", texto: "Menor precio" }, { valor: "precioMayor", texto: "Mayor precio" }]} className="max-lg:flex-1 lg:ml-auto lg:w-44" />
          </div>

          {items.length ? (
            <ul aria-busy={cargando} className={unir("mt-6 grid grid-cols-2 gap-x-4 gap-y-9 transition-opacity duration-200 sm:grid-cols-3 lg:gap-x-6 xl:grid-cols-4", cargando && "opacity-60 delay-150")}>
              {items.map((p, i) => (
                <ViewTransition key={p.id} default="none" enter={{ filtro: "carta-entra", default: "none" }} exit={{ filtro: "carta-sale", default: "none" }} update={{ filtro: "carta", default: "none" }}>
                  <li id={`p-${p.id}`} className="scroll-mt-28"><TarjetaPrenda prenda={p} prioridad={i < 4} enSuTienda={!!tienda} /></li>
                </ViewTransition>
              ))}
            </ul>
          ) : (
            <Vacio
              className="mt-6 min-h-80 justify-center" icono={<CoatHangerIcon size={52} aria-hidden />} titulo={total ? "Esta página ya no tiene prendas" : hayFiltros ? "Ninguna prenda es así" : "Todavía no hay prendas publicadas"}
              accion={total ? <Boton onClick={() => ir({})}>Ir a la primera</Boton> : hayFiltros ? <Boton onClick={limpiar}>Quitar filtros</Boton> : !tienda && <BotonEnlace href="/#planes">Ver planes</BotonEnlace>}
            >
              {total ? "Se vendieron o cambió la lista." : hayFiltros ? "Quita algún filtro o prueba con otra palabra." : tienda ? "Cuando esta tienda publique, sus prendas aparecen aquí." : "Con un plan que incluya catálogo, publicas las tuyas desde Inventario."}
            </Vacio>
          )}

          <Paginas pagina={Number(f.pagina)} total={total} porPagina={porPagina} aDonde={(n) => base + enDireccion({ ...f, pagina: String(n) })} />
        </div>
      </div>

      {/* En el celular, lo mismo dentro de un cajón. La lista de atrás ya cambia mientras se elige */}
      <Cajon
        abierto={abierto && !grande} alCerrar={() => setAbierto(false)} titulo="Filtros"
        pie={<>{elegidos.length > 0 && <Boton variante="simple" onClick={limpiar}>Quitar todo</Boton>}<Boton variante="primario" onClick={() => setAbierto(false)} className="flex-1">{total ? `Ver ${cuantas(total, "prenda")}` : "Ninguna prenda es así"}</Boton></>}
      >
        {regla && <div className="mb-6">{regla}</div>}
        {filtros}
      </Cajon>
    </>
  );
}
