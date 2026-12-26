import { NoEsta } from "@/components/publico/no-esta";

export default function PrendaNoDisponible() {
  return <NoEsta titulo="Esta prenda ya no está publicada" href="/prendas" boton="Ver las que hay ahora">Se vendió o la tienda la retiró. Cada prenda es única, así que no vuelve.</NoEsta>;
}
