import type { Metadata } from "next";

export const metadata: Metadata = { title: "Ventas" };

export default function Seccion({ children }: LayoutProps<"/panel/ventas">) {
  return children;
}
