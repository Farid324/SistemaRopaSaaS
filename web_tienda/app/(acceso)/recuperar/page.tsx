import type { Metadata } from "next";
import { Recuperar } from "@/components/acceso/recuperar";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default async function PaginaRecuperar({ searchParams }: PageProps<"/recuperar">) {
  const { correo } = await searchParams;
  return <Recuperar correoInicial={typeof correo === "string" ? correo.slice(0, 160) : ""} />;
}
