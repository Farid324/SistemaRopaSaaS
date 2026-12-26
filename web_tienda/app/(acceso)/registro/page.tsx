import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Registro } from "@/components/acceso/registro";
import { inicioDe, rutaInterna } from "@/lib/rutas";
import { obtenerSesion } from "@/lib/servidor";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function PaginaRegistro({ searchParams }: PageProps<"/registro">) {
  const { de } = await searchParams;
  const destino = rutaInterna(typeof de === "string" ? de : null) ?? "/cuenta";
  const perfil = await obtenerSesion();
  if (perfil) redirect(perfil.rol === "CLIENTE" ? destino : inicioDe(perfil));
  return <Registro destino={destino} />;
}
