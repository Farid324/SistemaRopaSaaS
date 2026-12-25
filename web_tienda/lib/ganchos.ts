"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { mutate } from "swr";
import { ErrorApi, mensajeDe } from "./api";

/** Vuelve a pedir todo lo que empieza así: se usa después de guardar algo que se ve en varias pantallas. */
const refrescar = (inicio: string) => void mutate((clave) => typeof clave === "string" && clave.startsWith(inicio));
export const refrescarPanel = () => refrescar("/panel/");
export const refrescarAdmin = () => refrescar("/superadmin/");

/** Filtros guardados en la dirección: se pueden compartir y sobreviven a recargar la página. */
export function useFiltros<T extends Record<string, string>>(porDefecto: T) {
  const params = useSearchParams();
  const valores = Object.fromEntries(Object.entries(porDefecto).map(([k, v]) => [k, params.get(k) ?? v])) as T;

  function cambiar(cambios: Partial<T>) {
    const q = new URLSearchParams(window.location.search);
    if (!("pagina" in cambios)) q.delete("pagina"); // otro filtro, otra lista: se vuelve al principio
    for (const [k, v] of Object.entries(cambios)) {
      if (v && v !== porDefecto[k]) q.set(k, v);
      else q.delete(k);
    }
    window.history.replaceState(null, "", q.size ? `?${q}` : window.location.pathname);
  }
  const hayFiltros = Object.entries(porDefecto).some(([k, v]) => k !== "pagina" && valores[k] !== v);
  return { valores, cambiar, hayFiltros, limpiar: () => cambiar(porDefecto) };
}

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: unknown };

/** Envío de formularios: evita el doble clic y reparte los errores del backend en sus campos. */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  async function enviar<T>(tarea: () => Promise<T>): Promise<Resultado<T>> {
    setEnviando(true);
    setErrores({});
    try {
      return { ok: true, valor: await tarea() };
    } catch (error) {
      marcar({ [(error instanceof ErrorApi && error.campo) || "general"]: mensajeDe(error) });
      return { ok: false, error };
    } finally {
      setEnviando(false);
    }
  }

  /** Muestra errores y lleva el foco al primero. */
  function marcar(nuevos: Record<string, string>) {
    setErrores(nuevos);
    setTimeout(() => document.querySelector<HTMLElement>('dialog[open] [aria-invalid="true"], [aria-invalid="true"]')?.focus(), 30);
  }

  /** Quita el error de lo que se acaba de corregir. */
  const corregir = (...campos: string[]) =>
    setErrores((e) => (campos.some((c) => e[c]) ? Object.fromEntries(Object.entries(e).filter(([c]) => !campos.includes(c))) : e));

  return { enviando, errores, marcar, corregir, enviar };
}

/** La hora actual, que avanza sola. Es 0 mientras se arma la página en el servidor. */
export function useAhora(cada = 60_000): number {
  return useSyncExternalStore(
    (avisar) => { const t = setInterval(avisar, cada); return () => clearInterval(t); },
    () => Math.floor(Date.now() / cada) * cada,
    () => 0,
  );
}

/** Teclas de función para lo que se hace a cada rato: `useAtajos({ F4: cobrar })`. */
export function useAtajos(atajos: Record<string, () => void>) {
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    const accion = atajos[e.key];
    if (!accion || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    accion();
  });
  useEffect(() => {
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);
}

const medidas = new Map<string, boolean>();
/** Al imprimir, el navegador mide la página con el ancho del papel: eso no es cambiar de pantalla. */
function medir(consulta: string): boolean {
  if (!matchMedia("print").matches) medidas.set(consulta, matchMedia(consulta).matches);
  return medidas.get(consulta) ?? true;
}

/** ¿Se cumple esta consulta CSS? Mientras se arma en el servidor se supone que sí (PC primero). */
export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => { const m = matchMedia(consulta); m.addEventListener("change", avisar); return () => m.removeEventListener("change", avisar); },
    () => medir(consulta),
    () => true,
  );
}
