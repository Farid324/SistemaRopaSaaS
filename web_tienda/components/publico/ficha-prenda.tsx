"use client";
/* eslint-disable @next/next/no-img-element -- las fotos ya llegan comprimidas y con caché del backend */

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { CaretLeftIcon, MagnifyingGlassPlusIcon, MapPinIcon, PhoneIcon, WhatsappLogoIcon, XIcon } from "@phosphor-icons/react/ssr";
import { CintaViva } from "@/components/cinta/cinta-viva";
import { Colgante } from "@/components/cinta/colgante";
import { Huella } from "@/components/cinta/huella";
import { rodear } from "@/components/cinta/rodear";
import { CodigoBarras } from "@/components/prenda/codigo-barras";
import { FotoGrande, Lamina } from "@/components/prenda/foto-prenda";
import { BotonIcono, claseBoton } from "@/components/ui/boton";
import { ULTIMO_CATALOGO } from "@/lib/catalogo";
import { enMapa, llamar, whatsapp } from "@/lib/enlaces";
import { bs, descuento, NOMBRE_CONDICION, NOMBRE_PARA, nombrePrenda, precioFinal, unir } from "@/lib/formato";
import { useMedia } from "@/lib/ganchos";
import { mostrar, quieto } from "@/lib/movimiento";
import { muestraDe } from "@/lib/ropa";
import type { FichaPublica } from "@/lib/tipos";
import { Compartir } from "./compartir";
import { TarjetaPrenda } from "./tarjeta-prenda";

const fijo = () => () => {};
const ultimoCatalogo = () => { try { return sessionStorage.getItem(ULTIMO_CATALOGO) ?? "/prendas"; } catch { return "/prendas"; } };

/** Una prenda publicada: su foto y, colgada de la cinta, su etiqueta. `enlace` es la dirección completa de esta página. */
export function FichaPrenda({ prenda: p, enlace }: { prenda: FichaPublica; enlace: string }) {
  const grande = useMedia("(min-width: 1024px)");
  const lista = useSyncExternalStore(fijo, ultimoCatalogo, () => "/prendas");
  const contacto = useRef<HTMLAnchorElement>(null);
  const [falta, setFalta] = useState(false); // en el celular, el botón de la etiqueta todavía no se ve

  const nombre = nombrePrenda(p);
  const precio = bs(precioFinal(p)).replace("\u00a0", " ");
  const chat = whatsapp(p.sucursal.telefono, `Hola, vi esta prenda en Wearti: ${nombre}${p.talla ? `, talla ${p.talla}` : ""}, código ${p.codigo}, a ${precio}. ¿Sigue disponible?\n${enlace}`);
  const telefono = llamar(p.sucursal.telefono);
  const lugar = p.sucursal.direccion && enMapa(p.empresa.nombre, p.sucursal.direccion);

  // Lo mejor para esa tienda: escribirle, llamarla o ir
  const accion = chat ? { href: chat, texto: "Preguntar por WhatsApp", Icono: WhatsappLogoIcon } : telefono ? { href: telefono, texto: "Llamar a la tienda", Icono: PhoneIcon } : lugar ? { href: lugar, texto: "Cómo llegar", Icono: MapPinIcon } : null;

  useEffect(() => {
    if (!contacto.current) return;
    const vigia = new IntersectionObserver(([v]) => setFalta(!v.isIntersecting && v.boundingClientRect.top > 0));
    vigia.observe(contacto.current);
    return () => vigia.disconnect();
  }, []);

  return (
    <main id="contenido" className="relative isolate overflow-clip pb-24 lg:pb-32">
      <CintaViva trazo={rodear} nombre={p.empresa.nombre} grosor={grande ? 62 : 46} nudos={150} />

      <div className="contenedor relative z-10 pt-20 lg:pt-22">
        {/* Con todo lo de la lista ya traído, la foto vuelve a su lugar en ella */}
        <Link href={`${lista}#p-${p.id}`} prefetch transitionTypes={["ficha"]} className="-ml-2 inline-flex h-11 items-center gap-1 rounded-control pr-3 pl-1.5 font-semibold transition-colors duration-150 hover:bg-superficie"><CaretLeftIcon size={18} weight="bold" aria-hidden />{lista.startsWith("/tiendas/") ? "Volver a la tienda" : "Todas las prendas"}</Link>

        <div className="mt-3 grid grid-cols-1 items-start gap-x-10 lg:grid-cols-[minmax(0,1fr)_25rem] xl:gap-x-24">
          <Foto prenda={p} nombre={nombre} />

          <div data-cuelga="etiqueta" className="relative mx-auto w-full max-w-[25rem] max-lg:mt-14">
            <span aria-hidden className="cinta-plana absolute inset-x-[-100vw] -top-6 h-12 bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-3" /></span>
            <Colgante desde={7} empuje={0.14}>
              <span aria-hidden className="mx-auto block h-20 w-0.5 bg-control lg:h-24" />
              <div className="drop-shadow-etiqueta">
                <div className="relative -mt-9 bg-etiqueta px-6 pt-13 pb-5 text-impresion [--foco:var(--impresion)] [clip-path:polygon(20%_0,80%_0,100%_4.2rem,100%_100%,0_100%,0_4.2rem)] sm:px-8">
                  <span aria-hidden className="absolute top-5 left-1/2 size-4.5 -translate-x-1/2 rounded-full bg-fondo ring-3 ring-ojal" />
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="text-2xl leading-[1.05] font-extrabold tracking-[-0.02em] [font-stretch:115%]">{nombre}{p.talla && <span className="sr-only">, talla {p.talla}</span>}</h1>
                      <p className="mt-1.5">{NOMBRE_CONDICION[p.estado]}{p.talla && p.talla.length > 5 && `, talla ${p.talla}`}</p>
                    </div>
                    {p.talla && p.talla.length <= 5 && <span aria-hidden className={unir("shrink-0 leading-[0.76] font-black tracking-[-0.06em] [font-stretch:125%]", p.talla.length < 3 ? "text-[6rem]" : p.talla.length === 3 ? "text-[4.5rem]" : "text-[2.75rem]")}>{p.talla}</span>}
                  </div>
                  {(p.color || p.para) && (
                    <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2">
                      {p.color && <div><dt className="text-sm">Color</dt><dd className="mt-0.5 flex items-center gap-2 font-bold"><span aria-hidden className="size-4.5 rounded-full ring-1 ring-impresion/35" style={{ background: muestraDe(p.color) }} />{p.color}</dd></div>}
                      {p.para && <div><dt className="text-sm">Para</dt><dd className="mt-0.5 font-bold">{NOMBRE_PARA[p.para]}</dd></div>}
                    </dl>
                  )}
                  <p className="mt-5 flex flex-wrap items-baseline gap-x-3 border-t border-impresion/20 pt-4">
                    <span className="text-[2.75rem] leading-none font-extrabold tracking-[-0.03em] [font-stretch:115%]">{bs(precioFinal(p))}</span>
                    {!!p.rebaja && <><s className="text-lg opacity-80"><span className="sr-only">Antes </span>{bs(p.precio)}</s><span className="rounded-sm bg-impresion px-1.5 font-bold text-acento">-{descuento(p)} %</span></>}
                  </p>
                  {p.detalles && <p className="mt-3 text-base break-words whitespace-pre-line">{p.detalles}</p>}

                  <div className="mt-5 space-y-1.5">
                    {accion && <a ref={contacto} href={accion.href} target={accion.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={unir(claseBoton({ variante: "primario", tamano: "grande", ancho: true }), "max-sm:gap-2 max-sm:px-3")}><accion.Icono size={22} weight="fill" className="shrink-0" aria-hidden />{accion.texto}</a>}
                    <Compartir titulo={nombre} enlace={enlace} className={unir(claseBoton({ variante: "simple", ancho: true }), "text-impresion! hover:bg-impresion/8!")} />
                  </div>

                  {/* Talón que se corta: lo que se muestra en la tienda */}
                  <div className="relative -mx-6 mt-3 border-t-2 border-dashed border-impresion/30 px-6 pt-4 sm:-mx-8 sm:px-8">
                    <span aria-hidden className="absolute -top-2.5 -left-2.5 size-4.5 rounded-full bg-fondo" /><span aria-hidden className="absolute -top-2.5 -right-2.5 size-4.5 rounded-full bg-fondo" />
                    <div className="flex items-center gap-5">
                      <div className="min-w-0 flex-1">
                        <CodigoBarras codigo={p.codigo} className="h-12 w-full" />
                        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm"><span>Muéstralo en la tienda</span><span className="font-bold [font-stretch:88%]">{p.codigo}</span></p>
                      </div>
                      <Huella de={p.id} className="w-15" />
                    </div>
                  </div>
                </div>
              </div>
            </Colgante>
          </div>
        </div>
      </div>

      <section className="contenedor relative z-10 mt-20 lg:mt-28" aria-labelledby="tienda">
        <div className="grid grid-cols-1 gap-x-16 gap-y-8 border-t border-linea pt-10 lg:grid-cols-[minmax(0,1fr)_25rem] lg:pt-12">
          <div>
            <h2 id="tienda" className="titular text-[clamp(2.25rem,5vw,4.5rem)]">{p.empresa.nombre}</h2>
            <Link href={`/tiendas/${p.empresa.enlace}`} className={unir(claseBoton({ tamano: "grande" }), "mt-7")}>Ver toda la tienda</Link>
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-6 gap-y-3 text-lg">
            {([
              ["Está en", p.sucursal.nombre],
              ["Ciudad", p.sucursal.ciudad],
              ["Dirección", lugar && <a href={lugar} target="_blank" rel="noreferrer" className="enlace">{p.sucursal.direccion}</a>],
              ["Horario", p.sucursal.horarios],
              ["Teléfono", telefono ? <a href={telefono} className="enlace tabular-nums">{p.sucursal.telefono}</a> : p.sucursal.telefono],
            ] as const).map(([titulo, valor]) => valor && <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium break-words">{valor}</dd></div>)}
          </dl>
        </div>
      </section>

      {p.parecidas.length > 0 && (
        <section className="contenedor relative z-10 mt-20 lg:mt-28" aria-labelledby="parecidas">
          <h2 id="parecidas" className="titular text-[clamp(1.75rem,3.4vw,3rem)]">Parecidas</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6">{p.parecidas.map((o) => <li key={o.id}><TarjetaPrenda prenda={o} /></li>)}</ul>
        </section>
      )}

      {accion && (
        <div inert={!falta} className={unir("fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-superficie pb-[env(safe-area-inset-bottom,0px)] transition-transform duration-300 ease-cajon lg:hidden", !falta && "translate-y-full")}>
          <div className="contenedor flex items-center justify-between gap-4 py-3">
            <p className="min-w-0 leading-tight"><span className="block truncate text-sm text-tinta-2">{nombre}</span><span className="text-xl font-extrabold tracking-[-0.02em]">{bs(precioFinal(p))}</span></p>
            <a href={accion.href} target={accion.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={claseBoton({ variante: "primario", tamano: "grande" })}><accion.Icono size={22} weight="fill" aria-hidden />{chat ? "Preguntar" : accion.texto}</a>
          </div>
        </div>
      )}
    </main>
  );
}

/** Al tocarla se ve entera: crece desde su lugar y vuelve a él. */
function Foto({ prenda: p, nombre }: { prenda: FichaPublica; nombre: string }) {
  const marco = useRef<HTMLDivElement>(null);
  const visor = useRef<HTMLDialogElement>(null);
  const entera = useRef<HTMLImageElement>(null);

  /** Hace el cambio mostrando que `antes` y `despues` son la misma foto. */
  function crecer(antes: HTMLElement | null, despues: HTMLElement | null, cambio: () => void) {
    if (!antes || !despues || !document.startViewTransition || quieto()) return cambio();
    antes.style.viewTransitionName = "foto-entera";
    const t = document.startViewTransition(() => { antes.style.viewTransitionName = ""; despues.style.viewTransitionName = "foto-entera"; cambio(); });
    void t.finished.finally(() => { despues.style.viewTransitionName = ""; });
  }
  const abrir = () => crecer(marco.current, entera.current, () => mostrar(visor.current!));
  const cerrar = () => crecer(entera.current, marco.current, () => visor.current!.close());

  return (
    <div data-cinta="rodea" className="relative mx-auto w-full max-w-[calc(min(100svh-9.5rem,44rem)*0.8)] max-lg:max-w-[26rem]">
      <div ref={marco} className="overflow-clip rounded-panel">
        <ViewTransition name={`prenda-${p.id}`} share="prenda" default="none">
          {p.foto ? <FotoGrande prenda={p} prioridad className="aspect-[4/5]" /> : <Lamina prenda={p} className="aspect-[4/5]" />}
        </ViewTransition>
      </div>
      {p.foto && (
        <>
          <button type="button" aria-label="Ver la foto entera" onClick={abrir} className="group absolute inset-0 cursor-zoom-in rounded-panel">
            <span className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-impresion text-white transition-transform duration-200 ease-salir group-hover:scale-110"><MagnifyingGlassPlusIcon size={20} aria-hidden /></span>
          </button>
          <dialog ref={visor} aria-label={`Foto de ${nombre}`} onCancel={(e) => { e.preventDefault(); cerrar(); }} onClick={cerrar} className="visor">
            <img ref={entera} src={p.foto} alt={nombre} className="max-h-full max-w-full cursor-zoom-out rounded-control object-contain" />
            <BotonIcono etiqueta="Cerrar" tamano="grande" className="absolute! top-[max(1rem,env(safe-area-inset-top))] right-4 rounded-full! bg-impresion! text-white!"><XIcon size={22} aria-hidden /></BotonIcono>
          </dialog>
        </>
      )}
    </div>
  );
}
