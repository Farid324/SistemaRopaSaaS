"use client";

import { useSyncExternalStore } from "react";
import type { Prenda } from "./tipos";

// La venta en curso. Vive fuera de React para no perderse al cambiar de sección o recargar.

let dueno = "";
let lista: Prenda[] = [];
const VACIO: Prenda[] = [];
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

export function cambiarTicket(usuario: string, cambio: (actual: Prenda[]) => Prenda[]) {
  cargar(usuario);
  lista = cambio(lista);
  sessionStorage.setItem(`ticket:${usuario}`, JSON.stringify(lista));
  oyentes.forEach((avisar) => avisar());
}

export function useTicket(usuario: string): Prenda[] {
  return useSyncExternalStore(
    (avisar) => { oyentes.add(avisar); return () => oyentes.delete(avisar); },
    () => { cargar(usuario); return lista; },
    () => VACIO,
  );
}
