import type { Metadata } from "next";
import { PaginaPerfil } from "@/components/perfil/pagina";
import { obtenerSesion } from "@/lib/servidor";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function Perfil() {
  return <PaginaPerfil perfil={(await obtenerSesion())!} />;
}
