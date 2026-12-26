import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MiCuenta } from "@/components/publico/mi-cuenta";
import { inicioDe } from "@/lib/rutas";
import { leer, obtenerSesion } from "@/lib/servidor";
import type { Ajustes } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

export default async function PaginaCuenta() {
  const perfil = await obtenerSesion();
  if (!perfil) redirect("/entrar?de=/cuenta");
  if (perfil.rol !== "CLIENTE") redirect(inicioDe(perfil));
  const ajustes = await leer<Ajustes>("/tienda/ajustes");
  return <MiCuenta perfil={perfil} dias={perfil.pruebaUsada ? 0 : (ajustes?.diasPrueba ?? 0)} />;
}
