import type { Metadata } from "next";

export const metadata: Metadata = { title: "Personas" };

export default function Seccion({ children }: LayoutProps<"/super-admin/personas">) {
  return children;
}
