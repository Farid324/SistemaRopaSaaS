import { api } from "./api";

/** Cierra la sesión. Se recarga a propósito: así no queda en la memoria nada de quien salió. */
export async function salir(destino = "/entrar") {
  await api("/sesion/salir", "POST").catch(() => {});
  window.location.assign(destino);
}
