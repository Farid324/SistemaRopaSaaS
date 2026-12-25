import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CrearNegocio } from "@/components/acceso/crear-negocio";
import { inicioDe } from "@/lib/rutas";
import { leer, obtenerSesion } from "@/lib/servidor";
import type { Ajustes, Plan } from "@/lib/tipos";

export const metadata: Metadata = { title: "Crear mi negocio" };

export default async function PaginaCrearNegocio({ searchParams }: PageProps<"/crear-negocio">) {
  // Lo que ya eligió en la portada (nombre de la tienda y plan) sigue con la persona
  const { tienda, plan } = await searchParams;
  const nombre = typeof tienda === "string" ? tienda.slice(0, 80) : "";
  const elegido = typeof plan === "string" ? plan.slice(0, 60) : "";
  const perfil = await obtenerSesion();
  if (!perfil) {
    const q = new URLSearchParams({ ...(nombre && { tienda: nombre }), ...(elegido && { plan: elegido }) });
    redirect(`/registro?de=${encodeURIComponent(`/crear-negocio${q.size ? `?${q}` : ""}`)}`);
  }
  if (perfil.rol !== "CLIENTE") redirect(inicioDe(perfil));

  const [planes, ajustes] = await Promise.all([leer<Plan[]>("/tienda/planes"), leer<Ajustes>("/tienda/ajustes")]);
  if (!planes?.length || !ajustes) throw new Error("No se pudieron leer los planes");
  return <CrearNegocio perfil={perfil} planes={planes} dias={perfil.pruebaUsada ? 0 : ajustes.diasPrueba} tiendaInicial={nombre} planInicial={elegido} />;
}
