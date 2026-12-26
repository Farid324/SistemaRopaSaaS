import type { Metadata } from "next";
import { MarcoAdmin } from "@/components/admin/marco";
import { BARRA_NEGRA } from "@/lib/colores";
import { exigirSesion } from "@/lib/servidor";

export const metadata: Metadata = {
  title: { absolute: "Resumen | Super Admin", template: "%s | Super Admin" },
  robots: { index: false },
};
export const viewport = BARRA_NEGRA;

export default async function LayoutAdmin({ children }: LayoutProps<"/super-admin">) {
  return <MarcoAdmin perfil={await exigirSesion("/super-admin")}>{children}</MarcoAdmin>;
}
