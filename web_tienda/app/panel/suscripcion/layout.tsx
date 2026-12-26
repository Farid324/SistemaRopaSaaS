import type { Metadata } from "next";

export const metadata: Metadata = { title: "Suscripción" };

export default function Seccion({ children }: LayoutProps<"/panel/suscripcion">) {
  return children;
}
