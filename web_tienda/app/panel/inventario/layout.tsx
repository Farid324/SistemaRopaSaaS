import type { Metadata } from "next";

export const metadata: Metadata = { title: "Inventario" };

export default function Seccion({ children }: LayoutProps<"/panel/inventario">) {
  return children;
}
