import type { Metadata } from "next";

export const metadata: Metadata = { title: "Planes y cobro" };

export default function Seccion({ children }: LayoutProps<"/super-admin/planes">) {
  return children;
}
