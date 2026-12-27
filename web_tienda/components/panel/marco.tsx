"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, ViewTransition } from "react";
import {
  BarcodeIcon, CaretUpDownIcon, CashRegisterIcon, DotsThreeIcon, HouseIcon, type Icon, PackageIcon, ReceiptIcon, SignOutIcon, StorefrontIcon, TagIcon, UserIcon, UsersThreeIcon,
} from "@phosphor-icons/react";
import { Simbolo } from "@/components/cinta/marca";
import { Ventana } from "@/components/cinta/ventana";
import { Avatar } from "@/components/ui/avatar";
import { claseOpcion, Menu, Opcion, SeparadorMenu } from "@/components/ui/menu";
import { SelectorTema } from "@/components/ui/tema";
import { NOMBRE_ROL, unir } from "@/lib/formato";
import { salir } from "@/lib/sesion";
import type { Perfil } from "@/lib/tipos";
import { AvisoPlan } from "./aviso-plan";
import { usePanel } from "./contexto";

export interface Destino {
  href: string;
  texto: string;
  Icono: Icon;
  destacado?: boolean;
  /** Cuántas cosas esperan ahí, y cuáles: 3, "por activar". */
  cuenta?: { n: number; de: string };
}

const Cuenta = ({ cuenta, className }: Pick<Destino, "cuenta"> & { className: string }) => (cuenta?.n ? <span title={`${cuenta.n} ${cuenta.de}`} className={unir("flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums", className)}>{cuenta.n}<span className="sr-only"> {cuenta.de}</span></span> : null);

const esAqui = (ruta: string, href: string) => (href === "/panel" || href === "/super-admin" ? ruta === href : ruta.startsWith(href));

function MenuPersona({ perfil, destinos = [], boton, claseBoton }: { perfil: Perfil; destinos?: Destino[]; boton: ReactNode; claseBoton: string }) {
  return (
    <Menu className="w-72" claseBoton={claseBoton} boton={boton}>
      <div className="flex items-center gap-3 px-2.5 py-2">
        <Avatar nombre={perfil.nombreCompleto} foto={perfil.fotoPerfil} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{perfil.nombreCompleto}</p>
          <p className="truncate text-sm text-tinta-2">{NOMBRE_ROL[perfil.rol]}{perfil.sucursal && `, ${perfil.sucursal.nombre}`}</p>
        </div>
      </div>
      <SeparadorMenu />
      {destinos.map(({ href, texto, Icono }) => <Link key={href} href={href} className={claseOpcion()}><Icono size={18} aria-hidden />{texto}</Link>)}
      <Opcion icono={<SignOutIcon size={18} aria-hidden />} onClick={() => void salir()}>Cerrar sesión</Opcion>
      <SeparadorMenu />
      <SelectorTema className="p-1" />
    </Menu>
  );
}

/** Marco común del panel de la tienda y del super administrador. */
export function MarcoBase({ perfil, nombre, inicio, destinos, menu, contexto, contextoChico = contexto, aviso, children }: {
  perfil: Perfil;
  nombre: string;
  inicio: string;
  destinos: Destino[];
  /** Enlaces del menú de la persona. */
  menu: Destino[];
  /** Qué parte de la tienda se está mirando (sucursal). */
  contexto?: ReactNode;
  /** Lo mismo, para la barra de arriba del celular: ahí el lugar lo necesita el nombre de la tienda. */
  contextoChico?: ReactNode;
  /** Franja encima del contenido, en todas las secciones. */
  aviso?: ReactNode;
  children: ReactNode;
}) {
  const ruta = usePathname();
  const actual = destinos.findIndex((d) => esAqui(ruta, d.href));
  const claseItem = "flex h-11 items-center gap-3 rounded-[5px] px-3.5 font-semibold";

  // En el celular caben cinco: cuatro destinos y "Más"
  const destacado = destinos.find((d) => d.destacado);
  const otros = destinos.filter((d) => !d.destacado);
  const abajo = destacado ? [...otros.slice(0, 2), destacado, ...otros.slice(2, 3)] : otros.slice(0, 4);
  const resto = destinos.filter((d) => !abajo.includes(d));

  return (
    <div className="min-h-dvh pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0 lg:pl-60">
      <a href="#contenido" className="sr-only z-50 rounded-control bg-superficie px-4 py-2 font-semibold text-enlace focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Ir al contenido</a>

      <ViewTransition name="barra" share="barra" default="none">
      <aside data-sobre-barra className="no-imprimir fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto bg-barra text-barra-tinta lg:flex">
        <Link href={inicio} className="mt-4 mr-1 ml-3 flex items-center gap-2.5 rounded-control py-2 pl-2">
          <Simbolo className="h-14" />
          <span className="line-clamp-2 min-w-0 wrap-break-word text-lg leading-[1.1] font-extrabold tracking-[-0.02em] [font-stretch:112%]">{nombre}</span>
        </Link>
        <div className="px-3 pt-3 empty:hidden">{contexto}</div>
        <nav aria-label="Principal" className="mt-4 px-3">
          <Ventana
            vertical elegido={ruta} interior="flex flex-col gap-1"
            copia={destinos.map(({ href, texto, Icono, cuenta }) => <span key={href} className={claseItem}><Icono size={20} weight="fill" />{texto}<Cuenta cuenta={cuenta} className="ml-auto bg-impresion text-white" /></span>)}
          >
            {destinos.map(({ href, texto, Icono, cuenta }, i) => (
              <Link
                key={href} href={href} aria-current={i === actual ? "page" : undefined} data-elegido={i === actual ? "" : undefined}
                transitionTypes={[i > actual ? "abajo" : "arriba"]}
                className={unir(claseItem, "text-barra-tinta-2 transition-colors duration-150 hover:bg-barra-2 hover:text-barra-tinta")}
              >
                <Icono size={20} aria-hidden />{texto}<Cuenta cuenta={cuenta} className="ml-auto bg-cinta text-impresion" />
              </Link>
            ))}
          </Ventana>
        </nav>
        <div className="mt-auto p-3">
          <MenuPersona
            perfil={perfil} destinos={menu} claseBoton="flex w-full items-center gap-3 rounded-control p-2 text-left transition-colors duration-150 hover:bg-barra-2"
            boton={
              <>
                <Avatar nombre={perfil.nombreCompleto} foto={perfil.fotoPerfil} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm leading-tight font-semibold">{perfil.nombreCompleto}</span>
                  <span className="block truncate text-xs text-barra-tinta-2">{NOMBRE_ROL[perfil.rol]}</span>
                </span>
                <CaretUpDownIcon size={16} className="shrink-0 text-barra-tinta-2" aria-hidden />
              </>
            }
          />
        </div>
      </aside>
      </ViewTransition>

      <header data-sobre-barra className="no-imprimir sticky top-0 z-30 flex items-center gap-3 bg-barra px-4 pt-[env(safe-area-inset-top,0px)] text-barra-tinta lg:hidden">
        <Link href={inicio} className="flex h-14 min-w-0 flex-1 items-center gap-2.5">
          <Simbolo className="h-10" />
          <span className="truncate text-lg font-extrabold tracking-[-0.02em]">{nombre}</span>
        </Link>
        {contextoChico && <div className="max-w-[60vw] shrink-0">{contextoChico}</div>}
      </header>

      {aviso}
      <main id="contenido">{children}</main>

      <nav aria-label="Principal" className="no-imprimir fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-linea bg-superficie px-1 pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
        {abajo.map(({ href, texto, Icono, destacado: d, cuenta }) => {
          const aqui = esAqui(ruta, href);
          return (
            <Link key={href} href={href} aria-current={aqui ? "page" : undefined} className={unir("flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold", aqui || d ? "text-tinta" : "text-tinta-2")}>
              <span className={unir("relative flex h-8 items-center justify-center rounded-control px-4 transition-colors duration-150", d ? "bg-cinta text-impresion" : aqui && "bg-superficie-2")}>
                <Icono size={22} weight={aqui || d ? "fill" : "regular"} aria-hidden />
                <Cuenta cuenta={cuenta} className="absolute -top-1 right-0 bg-cinta text-impresion" />
              </span>
              {texto}
            </Link>
          );
        })}
        <MenuPersona
          perfil={perfil} destinos={[...resto, ...menu]} claseBoton="flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-tinta-2"
          boton={<><span className="flex h-8 items-center"><DotsThreeIcon size={26} weight="bold" aria-hidden /></span>Más</>}
        />
      </nav>
    </div>
  );
}

/** Contenido de cada sección: título, acciones y la transición que sigue al menú. */
const COLUMNAS = {
  lg: { rejilla: "lg:grid-cols-[minmax(0,1fr)_var(--lateral)]", derecha: "max-lg:hidden" },
  xl: { rejilla: "xl:grid-cols-[minmax(0,1fr)_var(--lateral)]", derecha: "max-xl:hidden" },
};

export function Pagina({ titulo, detalle, acciones, ancha, lateral, anchoLateral = "clamp(24rem, 30vw, 27rem)", lateralDesde = "lg", children }: {
  titulo: ReactNode;
  detalle?: ReactNode;
  acciones?: ReactNode;
  ancha?: boolean;
  /** Columna derecha que ocupa todo el alto de la ventana y no se mueve al bajar. Solo en pantallas grandes. */
  lateral?: ReactNode;
  anchoLateral?: string;
  /** Con `lg`, a lo principal le quedan unos 320 px: si trae un formulario, usa `xl`. */
  lateralDesde?: keyof typeof COLUMNAS;
  children: ReactNode;
}) {
  return (
    <ViewTransition
      default="none"
      enter={{ abajo: "seccion-abajo", arriba: "seccion-arriba", default: "none" }}
      exit={{ abajo: "seccion", arriba: "seccion", default: "none" }}
    >
      <div
        className={unir("mx-auto w-full px-4 py-6 sm:px-7", ancha ? "max-w-[100rem]" : "max-w-[84rem]", lateral ? unir("grid grid-cols-1 gap-6", COLUMNAS[lateralDesde].rejilla) : "lg:py-8")}
        style={lateral ? ({ "--lateral": anchoLateral } as React.CSSProperties) : undefined}
      >
        <div className="min-w-0">
          <div className={unir("no-imprimir mb-6 flex flex-wrap justify-between gap-x-6 gap-y-4", detalle ? "items-end" : "items-center")}>
            <div className="min-w-0">
              <h1 className="titular estira text-2xl sm:text-3xl">{titulo}</h1>
              {detalle && <p className="mt-2 text-tinta-2">{detalle}</p>}
            </div>
            {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
          </div>
          {children}
        </div>
        {lateral && <div className={unir("sticky top-6 flex h-[calc(100dvh-3rem)] flex-col", COLUMNAS[lateralDesde].derecha)}>{lateral}</div>}
      </div>
    </ViewTransition>
  );
}

function SelectorSucursal({ corto }: { corto?: boolean }) {
  const { sucursales, sucursalId, cambiarSucursal } = usePanel();
  if (sucursales.length < 2) return null;
  return (
    <label className="relative flex items-center">
      <span className="sr-only">Sucursal que estás mirando</span>
      <StorefrontIcon size={17} className="pointer-events-none absolute left-3 text-barra-tinta-2" aria-hidden />
      <select
        value={sucursalId} onChange={(e) => cambiarSucursal(e.target.value)}
        className={unir("h-10 min-w-0 cursor-pointer appearance-none truncate rounded-control border border-barra-linea bg-barra pr-8 pl-9 text-sm font-semibold transition-colors duration-150 hover:bg-barra-2", corto ? "max-w-full field-sizing-content" : "w-full")}
      >
        <option value="">{corto ? "Todas" : "Todas las sucursales"}</option>
        {sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <CaretUpDownIcon size={16} className="pointer-events-none absolute right-2.5 text-barra-tinta-2" aria-hidden />
    </label>
  );
}

export function MarcoPanel({ children }: { children: ReactNode }) {
  const { perfil, tienda, esDueno, puedeAdministrar, nombreSucursal } = usePanel();
  const destinos: Destino[] = [
    { href: "/panel", texto: "Inicio", Icono: HouseIcon },
    { href: "/panel/vender", texto: "Vender", Icono: BarcodeIcon, destacado: true },
    { href: "/panel/inventario", texto: "Inventario", Icono: PackageIcon },
    { href: "/panel/ventas", texto: "Ventas", Icono: ReceiptIcon },
    { href: "/panel/caja", texto: "Caja", Icono: CashRegisterIcon },
    ...(puedeAdministrar ? [{ href: "/panel/personal", texto: "Personal", Icono: UsersThreeIcon }] : []),
    ...(esDueno ? [{ href: "/panel/sucursales", texto: "Sucursales", Icono: StorefrontIcon }, { href: "/panel/suscripcion", texto: "Suscripción", Icono: TagIcon }] : []),
  ];
  return (
    <MarcoBase
      perfil={perfil} nombre={tienda} inicio="/panel" destinos={destinos} aviso={<AvisoPlan />}
      menu={[{ href: "/panel/perfil", texto: "Mi perfil", Icono: UserIcon }]}
      contextoChico={esDueno ? <SelectorSucursal corto /> : undefined}
      contexto={esDueno ? <SelectorSucursal /> : nombreSucursal && <p className="flex items-center gap-2 px-2 text-sm text-barra-tinta-2"><StorefrontIcon size={17} aria-hidden /><span className="truncate">{nombreSucursal}</span></p>}
    >
      {children}
    </MarcoBase>
  );
}
