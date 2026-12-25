import type { Perfil } from "./tipos";

/** Página a la que va cada quien después de entrar. */
export function inicioDe(p: Pick<Perfil, "rol" | "debeCambiarPass">): string {
  if (p.debeCambiarPass) return "/cambiar-contrasena";
  if (p.rol === "SUPER_ADMIN") return "/super-admin";
  return p.rol === "CLIENTE" ? "/cuenta" : "/panel";
}

/** Dueño principal o co-dueño: ven toda la tienda, no una sola sucursal. */
export const esDueno = (p: Pick<Perfil, "rol">) => p.rol === "OWNER_PRINCIPAL" || p.rol === "CO_OWNER";

/** El enlace de acceso: entrar o, con la sesión abierta, ir a lo suyo. */
export const acceso = (p: Pick<Perfil, "rol" | "debeCambiarPass"> | null) =>
  p ? { href: inicioDe(p), texto: p.rol === "CLIENTE" ? "Mi cuenta" : "Mi panel" } : { href: "/entrar", texto: "Entrar" };

/** Solo se aceptan rutas internas: un enlace no puede mandar a otro sitio después de entrar. */
export const rutaInterna = (ruta: string | null | undefined) => (ruta && /^\/(?![/\\])/.test(ruta) ? ruta : null);
