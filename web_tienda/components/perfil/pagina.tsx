"use client";

import { Pagina } from "@/components/panel/marco";
import { MiCredencial, MiPerfil } from "@/components/perfil/mi-perfil";
import type { Perfil } from "@/lib/tipos";

export function PaginaPerfil({ perfil }: { perfil: Perfil }) {
  return (
    <Pagina titulo="Mi perfil" anchoLateral="24rem" lateralDesde="xl" lateral={<MiCredencial perfil={perfil} correa="h-32" className="-mt-6" />}>
      {/* Si no cabe al lado, la cinta baja desde arriba, junto al título */}
      <MiCredencial perfil={perfil} correa="h-32" className="-mt-21 mb-8 xl:hidden" />
      <MiPerfil perfil={perfil} />
    </Pagina>
  );
}
