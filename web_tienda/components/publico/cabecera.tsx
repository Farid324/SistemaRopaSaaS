import Link from "next/link";
import { Marca } from "@/components/cinta/marca";
import { BotonEnlace } from "@/components/ui/boton";
import { unir } from "@/lib/formato";
import { acceso } from "@/lib/rutas";
import { obtenerSesion } from "@/lib/servidor";

const enlace = "inline-flex h-11 items-center rounded-control px-3 max-sm:px-2 font-semibold transition-colors duration-150 hover:bg-superficie";

export async function Cabecera() {
  const perfil = await obtenerSesion().catch(() => null); // si el backend no responde, la página se ve igual
  const mio = acceso(perfil);
  return (
    <header className="absolute inset-x-0 top-0 z-30 pt-[env(safe-area-inset-top,0px)]">
      <a href="#contenido" className="absolute top-2 left-2 z-10 -translate-y-24 rounded-control bg-marcado px-4 py-2 font-semibold text-sobre-marcado focus-visible:translate-y-0">Ir al contenido</a>
      <div className="contenedor flex h-18 items-center justify-between gap-3">
        {/* Si no hay lugar, el nombre pasa a un segundo renglón que no se ve y queda el símbolo */}
        <Link href="/" aria-label="ClickModa, inicio" className="flex h-11 min-w-8 items-center rounded-sm"><Marca className="h-8 min-w-0 flex-wrap gap-y-4 overflow-clip max-sm:gap-x-2 max-sm:[&>span]:text-lg" /></Link>
        <nav aria-label="Principal" className="flex shrink-0 items-center gap-1">
          <Link href="/prendas" className={enlace}>Prendas</Link>
          <Link href="/#planes" className={`${enlace} max-sm:hidden`}>Planes</Link>
          {!perfil && <Link href={mio.href} className={`${enlace} max-sm:hidden`}>{mio.texto}</Link>}
          <BotonEnlace href={perfil ? mio.href : "/registro"} className={unir("sm:ml-1", !perfil && "max-sm:hidden")}>{perfil ? mio.texto : "Crear cuenta"}</BotonEnlace>
          {!perfil && <BotonEnlace href={mio.href} className="sm:hidden">{mio.texto}</BotonEnlace>}
        </nav>
      </div>
    </header>
  );
}
