import type { Metadata } from "next";

export const metadata: Metadata = { title: "Caja" };

export default function Seccion({ children }: LayoutProps<"/panel/caja">) {
  return children;
}
