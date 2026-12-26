import type { Metadata } from "next";

export const metadata: Metadata = { title: "Vender" };

export default function Seccion({ children }: LayoutProps<"/panel/vender">) {
  return children;
}
