/* eslint-disable @next/next/no-img-element -- es un dibujo: no hay nada que comprimir */
import Link from "next/link";
import { HuellaViva } from "@/components/cinta/huella-viva";
import { SelectorTema } from "@/components/ui/tema";
import { whatsapp } from "@/lib/enlaces";
import { acceso } from "@/lib/rutas";
import { leer, obtenerSesion } from "@/lib/servidor";
import type { Ajustes } from "@/lib/tipos";

const enlace = "inline-flex min-h-11 items-center text-barra-tinta-2 underline-offset-4 hover:text-barra-tinta hover:underline";

export async function Pie() {
  const [ajustes, perfil] = await Promise.all([leer<Ajustes>("/tienda/ajustes"), obtenerSesion().catch(() => null)]);
  const chat = whatsapp(ajustes?.whatsapp);
  const mio = acceso(perfil);
  const enlaces = [["/prendas", "Prendas"], ["/tiendas", "Tiendas"], ["/#planes", "Planes"], ...(perfil && perfil.rol !== "CLIENTE" ? [] : [["/crear-negocio", "Crear mi negocio"]]), [mio.href, mio.texto], ["/terminos", "Términos y privacidad"]];
  return (
    <footer data-sobre-barra className="relative z-10 bg-barra text-barra-tinta">
      <div className="relative isolate flex justify-center overflow-clip px-5 pt-28 pb-10 lg:pt-36 lg:pb-14">
        <HuellaViva semilla="Wearti" nombre="Wearti" />
        <Link href="/" data-huella className="flex flex-col items-center gap-3 rounded-control lg:gap-4">
          <img src="/logo.svg" alt="Wearti, inicio" width={383} height={120} loading="lazy" className="h-20 w-auto lg:h-30" />
          <span className="text-lg font-medium lg:text-xl">Cada prenda es única</span>
        </Link>
      </div>
      <div className="contenedor flex flex-wrap items-center justify-between gap-x-10 gap-y-7 pt-8 pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
        <nav aria-label="Pie de página">
          <ul className="flex flex-wrap gap-x-7 gap-y-1">
            {enlaces.map(([href, texto]) => <li key={href}><Link href={href} className={enlace}>{texto}</Link></li>)}
            {chat && <li><a href={chat} target="_blank" rel="noreferrer" className={enlace}>Escríbenos</a></li>}
          </ul>
        </nav>
        <SelectorTema className="text-tinta" />
      </div>
    </footer>
  );
}
