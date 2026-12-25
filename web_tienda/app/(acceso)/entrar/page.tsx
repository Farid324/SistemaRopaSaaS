import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Entrar } from "@/components/acceso/entrar";
import { inicioDe, rutaInterna } from "@/lib/rutas";
import { obtenerSesion } from "@/lib/servidor";

export const metadata: Metadata = { title: "Entrar" };

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  const { de, correo } = await searchParams;
  const destino = rutaInterna(uno(de));
  const perfil = await obtenerSesion();
  if (perfil) redirect(perfil.debeCambiarPass ? inicioDe(perfil) : (destino ?? inicioDe(perfil)));
  return <Entrar destino={destino} correoInicial={uno(correo).slice(0, 160)} />;
}
