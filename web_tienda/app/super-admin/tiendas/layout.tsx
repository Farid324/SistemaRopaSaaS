import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tiendas" };

export default function Seccion({ children }: LayoutProps<"/super-admin/tiendas">) {
  return children;
}
