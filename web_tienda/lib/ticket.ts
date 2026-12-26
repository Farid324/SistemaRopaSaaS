"use client";

import { useSyncExternalStore } from "react";
import { precioFinal } from "./formato";
import type { EnVenta } from "./tipos";

// La venta en curso. Vive fuera de React para no perderse al cambiar de sección o recargar.

let dueno = "";
let lista: EnVenta[] = [];
const VACIO: EnVenta[] = [];
const oyentes = new Set<() => void>();

/** Cada persona tiene su ticket: si en la misma pestaña entra otra, no ve lo que dejó la anterior. */
function cargar(usuario: string) {
  if (dueno === usuario) return;
  dueno = usuario;
  try {
    lista = JSON.parse(sessionStorage.getItem(`ticket:${usuario}`) ?? "[]");
  } catch {
    lista = [];
  }
}

export function cambiarTicket(usuario: string, cambio: (actual: EnVenta[]) => EnVenta[]) {
  cargar(usuario);
  lista = cambio(lista);
  sessionStorage.setItem(`ticket:${usuario}`, JSON.stringify(lista));
  oyentes.forEach((avisar) => avisar());
}

/** La prenda con esa rebaja. Sin ninguna, si es 0 o si no le alcanza el precio. */
export function conRebaja(p: EnVenta, menos = 0, motivo = ""): EnVenta {
  const va = menos > 0 && menos < precioFinal(p);
  return { ...p, menos: va ? menos : undefined, motivo: (va && motivo) || undefined };
}
/** Cambia en la venta las prendas que vienen en `nuevas`. */
export const reemplazar = (lista: EnVenta[], nuevas: EnVenta[]) => lista.map((p) => nuevas.find((n) => n.id === p.id) ?? p);

export function useTicket(usuario: string): EnVenta[] {
  return useSyncExternalStore(
    (avisar) => { oyentes.add(avisar); return () => oyentes.delete(avisar); },
    () => { cargar(usuario); return lista; },
    () => VACIO,
  );
}
