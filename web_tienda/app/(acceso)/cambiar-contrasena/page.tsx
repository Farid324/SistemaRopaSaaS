import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Cambiar } from "@/components/acceso/cambiar";
import { inicioDe } from "@/lib/rutas";
import { obtenerSesion } from "@/lib/servidor";

export const metadata: Metadata = { title: "Elige tu contraseña" };

export default async function PaginaCambiar() {
  const perfil = await obtenerSesion();
  if (!perfil) redirect("/entrar");
  if (!perfil.debeCambiarPass) redirect(inicioDe(perfil));
  return <Cambiar nombre={perfil.nombreCompleto.split(" ")[0]} conCi={perfil.rol !== "OWNER_PRINCIPAL"} />;
}
