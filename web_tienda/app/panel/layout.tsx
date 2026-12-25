import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ProveedorPanel } from "@/components/panel/contexto";
import { MarcoPanel } from "@/components/panel/marco";
import { BARRA_NEGRA } from "@/lib/colores";
import { esDueno } from "@/lib/rutas";
import { exigirSesion, leerPropio, obtenerSesion } from "@/lib/servidor";
import type { Sucursal } from "@/lib/tipos";

export const viewport = BARRA_NEGRA;

export async function generateMetadata(): Promise<Metadata> {
  const tienda = (await obtenerSesion())?.empresa?.nombre ?? "ClickModa";
  return { title: { absolute: `Inicio | ${tienda}`, template: `%s | ${tienda}` }, robots: { index: false } };
}

export default async function LayoutPanel({ children }: LayoutProps<"/panel">) {
  const perfil = await exigirSesion("/panel");
  const sucursal = (await cookies()).get("sucursal")?.value ?? "";
  const sucursales = esDueno(perfil) ? await leerPropio<Sucursal[]>("/panel/sucursales") : undefined;
  return (
    <ProveedorPanel perfil={perfil} sucursalInicial={sucursal} sucursalesIniciales={sucursales}>
      <MarcoPanel>{children}</MarcoPanel>
    </ProveedorPanel>
  );
}
