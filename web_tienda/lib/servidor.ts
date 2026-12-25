// Lecturas del backend desde el servidor de Next (antes de mostrar la página).

import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { inicioDe } from "./rutas";
import type { Perfil } from "./tipos";

const API = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");

/** Quién tiene la sesión abierta, o null. Se consulta una sola vez por página. */
export const obtenerSesion = cache(async (): Promise<Perfil | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie.includes("clickmoda_sesion=")) return null;
  const r = await fetch(`${API}/api/sesion`, { headers: { cookie }, cache: "no-store" });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`El backend respondió ${r.status}`);
  return r.json();
});

/** Solo deja pasar a quien le toca esta zona. Sin sesión va a la entrada y, al entrar, vuelve a la página pedida (la anota proxy.ts). */
export async function exigirSesion(zona: "/panel" | "/super-admin"): Promise<Perfil> {
  const perfil = await obtenerSesion();
  if (!perfil) redirect(`/entrar?de=${encodeURIComponent((await headers()).get("x-ruta") ?? zona)}`);
  if (inicioDe(perfil) !== zona) redirect(inicioDe(perfil));
  return perfil;
}

/** Datos de quien tiene la sesión abierta. undefined si no llegaron: el navegador los pide por su cuenta. */
export async function leerPropio<T>(ruta: string): Promise<T | undefined> {
  const r = await fetch(`${API}/api${ruta}`, { headers: { cookie: (await cookies()).toString() }, cache: "no-store" }).catch(() => null);
  return r?.ok ? r.json() : undefined;
}

/**
 * Datos públicos, siempre al día: cada prenda es única y una vendida no puede seguir en el catálogo.
 * Con "segundos" Next guarda la respuesta, pero pasado ese tiempo entrega la vieja una vez más: solo para lo que puede llegar tarde.
 * null si no existe; si el backend no responde, lanza el error.
 */
export async function buscar<T>(ruta: string, segundos = 0): Promise<T | null> {
  const r = await fetch(`${API}/api${ruta}`, { next: { revalidate: segundos } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`El backend respondió ${r.status}`);
  return r.json();
}

/** Igual, pero también devuelve null si el backend no responde: la página se muestra sin esa parte. */
export const leer = <T>(ruta: string, segundos?: number): Promise<T | null> => buscar<T>(ruta, segundos).catch(() => null);

/** Dirección con la que se abrió la web, para armar enlaces que se comparten: "https://mitienda.com". */
export async function origen(): Promise<string> {
  const h = await headers();
  const sitio = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto")?.split(",")[0] ?? "http"}://${sitio}`;
}
