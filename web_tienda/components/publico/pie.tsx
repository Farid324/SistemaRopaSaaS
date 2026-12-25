import Link from "next/link";
import { Marca } from "@/components/cinta/marca";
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
  const enlaces = [["/prendas", "Prendas"], ["/#planes", "Planes"], ...(perfil && perfil.rol !== "CLIENTE" ? [] : [["/crear-negocio", "Crear mi negocio"]]), [mio.href, mio.texto], ["/terminos", "Términos y privacidad"]];
  return (
    <footer data-sobre-barra className="relative bg-barra text-barra-tinta">
      <div className="contenedor flex flex-wrap items-center justify-between gap-x-10 gap-y-7 pt-12 pb-[calc(3rem+env(safe-area-inset-bottom,0px))]">
        <Link href="/" className="inline-flex h-11 items-center rounded-sm"><Marca /></Link>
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
