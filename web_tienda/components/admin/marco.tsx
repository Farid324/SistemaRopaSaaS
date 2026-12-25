"use client";

import type { ReactNode } from "react";
import { HouseIcon, StorefrontIcon, TagIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { Consultas } from "@/components/panel/contexto";
import { MarcoBase } from "@/components/panel/marco";
import type { Perfil } from "@/lib/tipos";

export function MarcoAdmin({ perfil, children }: { perfil: Perfil; children: ReactNode }) {
  return (
    <Consultas>
      <MarcoBase
        perfil={perfil} nombre="ClickModa" inicio="/super-admin"
        destinos={[
          { href: "/super-admin", texto: "Resumen", Icono: HouseIcon },
          { href: "/super-admin/tiendas", texto: "Tiendas", Icono: StorefrontIcon },
          { href: "/super-admin/personas", texto: "Personas", Icono: UsersThreeIcon },
          { href: "/super-admin/planes", texto: "Planes", Icono: TagIcon },
        ]}
        menu={[{ href: "/super-admin/perfil", texto: "Mi perfil", Icono: UserIcon }]}
      >
        {children}
      </MarcoBase>
    </Consultas>
  );
}
