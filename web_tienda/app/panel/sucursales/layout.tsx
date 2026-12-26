import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sucursales" };

export default function Seccion({ children }: LayoutProps<"/panel/sucursales">) {
  return children;
}
