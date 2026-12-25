"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useTransition, ViewTransition } from "react";
import { CaretLeftIcon, CaretRightIcon, CoatHangerIcon, TagIcon } from "@phosphor-icons/react/ssr";
import { Rodante } from "@/components/cinta/rodante";
import { Ventana } from "@/components/cinta/ventana";
import { Boton, BotonEnlace, claseBoton } from "@/components/ui/boton";
import { Buscador, Selector } from "@/components/ui/campos";
import { Vacio } from "@/components/ui/estados";
import { enDireccion, type FiltrosCatalogo, SIN_FILTROS, ULTIMO_CATALOGO } from "@/lib/catalogo";
import { NOMBRE_CONDICION, numero, unir } from "@/lib/formato";
import type { CatalogoPublico } from "@/lib/tipos";
import { ReglaPrecio } from "./regla-precio";
import { TarjetaPrenda } from "./tarjeta-prenda";

export interface Opciones { tipos: { nombre: string; cantidad: number }[]; tiendas: { id: string; nombre: string }[] }

export function Catalogo({ valores, datos, opciones }: { valores: FiltrosCatalogo; datos: CatalogoPublico; opciones: Opciones }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [f, adelantar] = useOptimistic(valores); // los controles responden al instante; la lista llega después
  const { items, total, porPagina, precios } = datos;
  const pagina = Number(f.pagina);
  const hayFiltros = enDireccion({ ...f, orden: "", pagina: "" }) !== "";
  const direccion = enDireccion(valores);
  useEffect(() => { try { sessionStorage.setItem(ULTIMO_CATALOGO, `/prendas${direccion}`); } catch { /* sin almacenamiento: vuelve al catálogo completo */ } }, [direccion]);

  function ir(cambios: Partial<FiltrosCatalogo>) {
    const nuevos = { ...f, pagina: "1", ...cambios };
    iniciar(() => {
      adelantar(nuevos);
      router.replace(`/prendas${enDireccion(nuevos)}`, { scroll: false, transitionTypes: ["filtro"] });
    });
  }

  const tipos = [{ nombre: "", texto: "Todo", cantidad: opciones.tipos.reduce((s, t) => s + t.cantidad, 0) }, ...opciones.tipos.map((t) => ({ ...t, texto: t.nombre }))];
  const clase = "flex h-11 shrink-0 items-center gap-2 rounded-[5px] px-3.5 text-base font-semibold whitespace-nowrap select-none";
  const pestana = (t: (typeof tipos)[number]) => <>{t.texto}<span className="text-sm font-medium tabular-nums opacity-75">{numero(t.cantidad)}</span></>;

  return (
    <main id="contenido" className="contenedor pt-28 pb-24 lg:pt-32">
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h1 className="titular text-[clamp(2.25rem,4.4vw,4rem)]"><Rodante texto={numero(total)} /> {total === 1 ? "prenda publicada" : "prendas publicadas"}</h1>
        <Buscador etiqueta="Buscar prendas" valor={f.buscar} alBuscar={(buscar) => ir({ buscar })} placeholder="Tipo, marca, talla o tienda" className="w-full sm:max-w-sm [&>input]:min-h-12 [&>input]:text-lg" />
      </div>
      <p role="status" className="sr-only">{cargando ? "Buscando" : `${numero(total)} ${total === 1 ? "prenda" : "prendas"}`}</p>

      {tipos.length > 2 && (
        <nav aria-label="Tipos de prenda" className="mt-8 max-w-full overflow-x-auto rounded-control border border-control bg-superficie [scrollbar-width:none] lg:w-fit">
          <Ventana elegido={f.tipo} interior="flex w-max p-[3px] lg:w-auto lg:flex-wrap" marcas="bottom-[3px]" copia={tipos.map((t) => <span key={t.nombre} className={clase}>{pestana(t)}</span>)}>
            {tipos.map((t) => (
              <Link
                key={t.nombre} href={`/prendas${enDireccion({ ...f, tipo: t.nombre, pagina: "1" })}`} replace scroll={false} transitionTypes={["filtro"]} data-elegido={t.nombre === f.tipo ? "" : undefined} aria-current={t.nombre === f.tipo ? "true" : undefined}
                onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); ir({ tipo: t.nombre }); } }}
                className={unir(clase, "text-tinta-2 transition-colors duration-150 hover:text-tinta focus-visible:-outline-offset-2")}
              >{pestana(t)}</Link>
            ))}
          </Ventana>
        </nav>
      )}

      <div className="mt-7 grid grid-cols-1 items-end gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        {precios.tramos.length > 4 ? <ReglaPrecio {...precios} valor={f.hasta ? Number(f.hasta) : null} alCambiar={(n) => ir({ hasta: n ? String(n) : "" })} /> : <span className="max-lg:hidden" />}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-[11rem_11rem]">
          {opciones.tiendas.length > 1 && <Selector etiqueta="Tienda" etiquetaOculta value={f.tienda} alCambiar={(tienda) => ir({ tienda })} opciones={[{ valor: "", texto: "Todas las tiendas" }, ...opciones.tiendas.map((t) => ({ valor: t.id, texto: t.nombre }))]} />}
          <Selector etiqueta="Estado" etiquetaOculta value={f.estado} alCambiar={(estado) => ir({ estado })} opciones={[{ valor: "", texto: "Nueva o usada" }, ...Object.entries(NOMBRE_CONDICION).map(([valor, texto]) => ({ valor, texto }))]} />
          <Selector etiqueta="Ordenar" etiquetaOculta value={f.orden} alCambiar={(orden) => ir({ orden })} opciones={[{ valor: "recientes", texto: "Lo más nuevo" }, { valor: "precioMenor", texto: "Menor precio" }, { valor: "precioMayor", texto: "Mayor precio" }]} />
          <button type="button" aria-pressed={!!f.rebajadas} onClick={() => ir({ rebajadas: f.rebajadas ? "" : "si" })} className={unir(claseBoton(), f.rebajadas && "border-marcado! bg-marcado! text-sobre-marcado!")}><TagIcon size={18} weight={f.rebajadas ? "fill" : "regular"} aria-hidden />Con rebaja</button>
        </div>
      </div>

      {items.length ? (
        <ul aria-busy={cargando} className={unir("mt-10 grid grid-cols-2 gap-x-4 gap-y-9 transition-opacity duration-200 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6", cargando && "opacity-60 delay-150")}>
          {items.map((p, i) => (
            <ViewTransition key={p.id} default="none" enter={{ filtro: "carta-entra", default: "none" }} exit={{ filtro: "carta-sale", default: "none" }} update={{ filtro: "carta", default: "none" }}>
              <li id={`p-${p.id}`} className="scroll-mt-28"><TarjetaPrenda prenda={p} prioridad={i < 4} /></li>
            </ViewTransition>
          ))}
        </ul>
      ) : (
        <Vacio
          className="mt-6 min-h-80 justify-center" icono={<CoatHangerIcon size={52} aria-hidden />} titulo={total ? "Esta página ya no tiene prendas" : hayFiltros ? "Ninguna prenda es así" : "Todavía no hay prendas publicadas"}
          accion={total || hayFiltros ? <Boton onClick={() => ir(total ? {} : { ...SIN_FILTROS, orden: f.orden })}>{total ? "Ir a la primera" : "Quitar filtros"}</Boton> : <BotonEnlace href="/#planes">Ver planes</BotonEnlace>}
        >
          {total ? "Se vendieron o cambió la lista." : hayFiltros ? "Prueba con otro precio, otro tipo u otra palabra." : "Con un plan que incluya catálogo, publicas las tuyas desde Inventario."}
        </Vacio>
      )}

      {total > porPagina && (
        <nav aria-label="Páginas" className="mt-14 flex items-center justify-between gap-4 border-t border-linea pt-5 max-sm:flex-wrap">
          {([[pagina - 1, "Anterior"], [pagina + 1, "Siguiente"]] as const).map(([n, texto], i) => {
            const contenido = <>{i === 0 && <CaretLeftIcon size={16} aria-hidden />}{texto}{i === 1 && <CaretRightIcon size={16} aria-hidden />}</>;
            const boton = n >= 1 && (n - 1) * porPagina < total
              ? <BotonEnlace key={texto} href={`/prendas${enDireccion({ ...f, pagina: String(n) })}`} tamano="grande" className="max-sm:flex-1">{contenido}</BotonEnlace>
              : <Boton key={texto} tamano="grande" disabled className="max-sm:flex-1">{contenido}</Boton>;
            return i === 0 ? [boton, <p key="cual" className="text-tinta-2 tabular-nums max-sm:order-first max-sm:w-full max-sm:text-center">Página {pagina} de {Math.ceil(total / porPagina)}</p>] : boton;
          })}
        </nav>
      )}
    </main>
  );
}
