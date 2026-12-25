"use client";

import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useConfirmar } from "@/components/ui/confirmar";
import type { MiPlan } from "@/lib/tipos";
import { usePanel } from "./contexto";

/** El plan de la tienda, cuánto usa y lo que pagó. Solo se carga para los dueños. */
export function useMiPlan(refreshInterval?: number) {
  const { esDueno } = usePanel();
  return useSWR<MiPlan>(esDueno ? "/panel/suscripcion" : null, { refreshInterval });
}

/** Avisa que el plan llegó a su límite y lleva a ver los demás. */
export function useAvisoLimite() {
  const confirmar = useConfirmar();
  const router = useRouter();
  return async (titulo: string, detalle: string) => {
    if (await confirmar({ titulo, detalle, accion: "Ver planes", cancelar: "Ahora no" })) router.push("/panel/suscripcion", { transitionTypes: ["abajo"] });
  };
}
