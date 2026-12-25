import type { Metadata } from "next";
import { MarcoAcceso } from "@/components/acceso/marco";
import { BARRA_ACCESO } from "@/lib/colores";

export const metadata: Metadata = { robots: { index: false } };
export const viewport = BARRA_ACCESO;

export default function LayoutAcceso({ children }: { children: React.ReactNode }) {
  return <MarcoAcceso>{children}</MarcoAcceso>;
}
