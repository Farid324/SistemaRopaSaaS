"use client";

import type { ReactNode } from "react";
import useSWR from "swr";
import { HouseIcon, StorefrontIcon, TagIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { Consultas } from "@/components/panel/contexto";
import { MarcoBase } from "@/components/panel/marco";
import { porActivar, porVencer, vencida } from "@/lib/planes";
import type { EmpresaAdmin, Perfil } from "@/lib/tipos";

function Marco({ perfil, children }: { perfil: Perfil; children: ReactNode }) {
  // Cuántas esperan que las active, y a cuántas se les acaba el plan, se ve desde cualquier sección
  const { data = [] } = useSWR<EmpresaAdmin[]>("/superadmin/empresas", { refreshInterval: 60_000 });
  return (
    <MarcoBase
      perfil={perfil} nombre="Wearti" inicio="/super-admin"
      destinos={[
        { href: "/super-admin", texto: "Resumen", Icono: HouseIcon, cuenta: { n: data.filter(porActivar).length, de: "por activar" } },
        { href: "/super-admin/tiendas", texto: "Tiendas", Icono: StorefrontIcon, cuenta: { n: data.filter((e) => porVencer(e) || vencida(e)).length, de: "por vencer o vencidas" } },
        { href: "/super-admin/personas", texto: "Personas", Icono: UsersThreeIcon },
        { href: "/super-admin/planes", texto: "Planes", Icono: TagIcon },
      ]}
      menu={[{ href: "/super-admin/perfil", texto: "Mi perfil", Icono: UserIcon }]}
    >
      {children}
    </MarcoBase>
  );
}

export const MarcoAdmin = (props: { perfil: Perfil; children: ReactNode }) => <Consultas><Marco {...props} /></Consultas>;
