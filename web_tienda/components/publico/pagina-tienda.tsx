import { MapPinIcon, PhoneIcon, WhatsappLogoIcon } from "@phosphor-icons/react/ssr";
import { HuellaViva } from "@/components/cinta/huella-viva";
import { claseBoton } from "@/components/ui/boton";
import { enMapa, llamar, whatsapp } from "@/lib/enlaces";
import { anchoDe, enLista, enRenglones, unir } from "@/lib/formato";
import type { TiendaPublica } from "@/lib/tipos";
import { Compartir } from "./compartir";

const saludo = (nombre: string, enlace: string) => `Hola, estoy viendo las prendas de ${nombre} en Wearti.\n${enlace}`;

/** Lo primero que se ve de una tienda: su nombre rodeado por su propia huella, con la cinta que lo lleva impreso. */
export function EncabezadoTienda({ tienda: t, enlace }: { tienda: TiendaPublica; /** La dirección completa de esta página. */ enlace: string }) {
  const ciudades = [...new Set(t.sucursales.flatMap((s) => s.ciudad ?? []))];
  const chat = t.sucursales.length === 1 ? whatsapp(t.sucursales[0].telefono, saludo(t.nombre, enlace)) : null;
  const [uno, dos] = [anchoDe(t.nombre), Math.max(...enRenglones(t.nombre).map(anchoDe))]; // en el celular va en dos renglones; en la computadora, en uno mientras entre
  return (
    <header data-sobre-barra data-cabecera="negra" className="relative isolate overflow-clip bg-barra text-barra-tinta oscuro:bg-fondo">
      <HuellaViva semilla={t.enlace} nombre={t.nombre} />
      <div className="contenedor flex max-w-5xl flex-col items-center pt-48 pb-14 text-center lg:pt-56 lg:pb-20">
        <h1 style={{ "--uno": uno > 24 ? dos : uno, "--dos": dos } as React.CSSProperties} className="titular text-[min(3.5rem,calc((100vw-2.5rem)/(var(--dos)*0.76)))] lg:text-[min(6.25rem,calc(min(58rem,76vw)/(var(--uno)*0.76)))]"><span data-huella>{t.nombre}</span></h1>
        <p data-huella className="mt-4 text-lg text-balance lg:mt-6 lg:text-xl">Tienda de ropa{ciudades.length > 0 && ` en ${enLista(ciudades)}`}</p>
        <div data-huella className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {chat && <a href={chat} target="_blank" rel="noreferrer" className={claseBoton({ variante: "primario", tamano: "grande" })}><WhatsappLogoIcon size={22} weight="fill" aria-hidden />Escribir por WhatsApp</a>}
          {!chat && t.sucursales.length > 0 && <a href="#donde" className={claseBoton({ variante: "primario", tamano: "grande" })}><MapPinIcon size={22} weight="fill" aria-hidden />{t.sucursales.length === 1 ? "Dónde está" : "Ver sucursales"}</a>}
          <Compartir titulo={t.nombre} enlace={enlace} className={claseBoton({ variante: "barra", tamano: "grande" })} />
        </div>
      </div>
    </header>
  );
}

/** Las sucursales de la tienda: cómo escribirles y cómo llegar. */
export function DondeEsta({ tienda: t, enlace }: { tienda: TiendaPublica; enlace: string }) {
  if (!t.sucursales.length) return null;
  return (
    <section id="donde" aria-labelledby="titulo-donde" className="contenedor mt-20 scroll-mt-8 lg:mt-28">
      <h2 id="titulo-donde" className="titular text-[clamp(1.75rem,3.4vw,3rem)]">{t.sucursales.length === 1 ? "Dónde está" : "Sus sucursales"}</h2>
      <ul className="mt-6 divide-y divide-linea border-y border-linea lg:mt-8">
        {t.sucursales.map((s) => {
          const chat = whatsapp(s.telefono, saludo(t.nombre, enlace));
          const telefono = llamar(s.telefono);
          const mapa = s.direccion && enMapa(t.nombre, s.direccion, s.ciudad);
          return (
            <li key={`${s.nombre} ${s.direccion}`} className="grid gap-x-12 gap-y-4 py-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] lg:items-center lg:py-8">
              <div>
                <h3 className="text-xl font-extrabold tracking-[-0.02em] break-words [font-stretch:115%]">{s.nombre}</h3>
                {s.ciudad && <p className="mt-0.5 text-lg text-tinta-2">{s.ciudad}</p>}
              </div>
              {(s.direccion || s.horarios) && <div className="space-y-1 text-lg break-words">{s.direccion && <p>{s.direccion}</p>}{s.horarios && <p className="text-tinta-2">{s.horarios}</p>}</div>}
              <div className="flex flex-wrap gap-2 lg:col-start-3">
                {chat ? <a href={chat} target="_blank" rel="noreferrer" aria-label={`Escribir a ${s.nombre} por WhatsApp`} className={claseBoton()}><WhatsappLogoIcon size={20} weight="fill" aria-hidden />WhatsApp</a>
                  : telefono && <a href={telefono} aria-label={`Llamar a ${s.nombre}`} className={unir(claseBoton(), "tabular-nums")}><PhoneIcon size={20} weight="fill" aria-hidden />{s.telefono}</a>}
                {mapa && <a href={mapa} target="_blank" rel="noreferrer" aria-label={`Cómo llegar a ${s.nombre}`} className={claseBoton()}><MapPinIcon size={20} weight="fill" aria-hidden />Cómo llegar</a>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
