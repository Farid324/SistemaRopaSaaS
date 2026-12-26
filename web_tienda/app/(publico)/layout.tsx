import { Cabecera } from "@/components/publico/cabecera";
import { Pie } from "@/components/publico/pie";

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return <><Cabecera />{children}<Pie /></>;
}
