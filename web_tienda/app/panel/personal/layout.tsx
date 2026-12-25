import type { Metadata } from "next";

export const metadata: Metadata = { title: "Personal" };

export default function Seccion({ children }: LayoutProps<"/panel/personal">) {
  return children;
}
