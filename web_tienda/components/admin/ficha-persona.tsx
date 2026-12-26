"use client";

import Link from "next/link";
import { useState } from "react";
import { TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Credencial } from "@/components/personal/credencial";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { api, consulta, mensajeDe } from "@/lib/api";
import { whatsapp } from "@/lib/enlaces";
import { enLista, fechaHora } from "@/lib/formato";
import { refrescarAdmin } from "@/lib/ganchos";
import type { PersonaAdmin } from "@/lib/tipos";

/** "trabaja en Boutique Alameda y es cliente": lo que hace alguien en Wearti con sus otras cuentas. Vacío si solo tiene esta. */
export const otrasCuentas = ({ otras }: PersonaAdmin) =>
  enLista(otras.map(({ rol, empresa }) => (rol === "CLIENTE" ? "es cliente" : rol === "OWNER_PRINCIPAL" ? `tiene ${empresa}` : `trabaja en ${empresa}`)));

/** Una cuenta vista desde Super Admin. */
export function FichaPersona({ persona: p, alCerrar }: { persona: PersonaAdmin | null; alCerrar: () => void }) {
  const confirmar = useConfirmar();
  const [ocupada, setOcupada] = useState(false);

  async function hacer(tarea: () => Promise<unknown>, listo: string) {
    setOcupada(true);
    try {
      await tarea();
      refrescarAdmin();
      toast.success(listo);
      return true;
    } catch (e) {
      toast.error(mensajeDe(e));
      return false;
    } finally {
      setOcupada(false);
    }
  }
  async function eliminar() {
    if (!p) return;
    const detalle = p.otras.length ? `Se borra su cuenta de cliente y no se puede deshacer. También ${otrasCuentas(p)}: eso no cambia.` : "Se borra su cuenta y no se puede deshacer. Podrá crear otra con el mismo correo.";
    if (!(await confirmar({ titulo: `¿Eliminar a ${p.nombreCompleto}?`, detalle, accion: "Eliminar cuenta", peligro: true }))) return;
    if (await hacer(() => api(`/superadmin/usuarios/${p.id}`, "DELETE"), "Cuenta eliminada")) alCerrar();
  }

  const otras = p ? otrasCuentas(p) : "";
  const escribirle = p && whatsapp(p.telefono, `Hola ${p.nombreCompleto.split(" ")[0]}, te escribo de Wearti.`);
  const datos = p && ([
    ["Tienda", p.empresa && <Link key="t" href={`/super-admin/tiendas${consulta({ buscar: p.empresa.nombre })}`} transitionTypes={["arriba"]} className="enlace">{p.empresa.nombre}</Link>],
    ["También", otras && <>{otras.charAt(0).toUpperCase() + otras.slice(1)}<span className="block text-sm font-normal text-tinta-2">Con otra cuenta y el mismo correo.</span></>],
    ["Correo", <a key="c" href={`mailto:${p.correo}`} className="enlace">{p.correo}</a>],
    ["Correo confirmado", p.rol === "CLIENTE" && (p.emailVerificado ? "Sí" : "Todavía no")],
    ["Entra con", p.conGoogle && "Google"],
    ["Teléfono", escribirle ? <a key="w" href={escribirle} target="_blank" rel="noreferrer" className="enlace">{p.telefono}</a> : p.telefono],
    ["CI", p.ci],
    ["Creó su cuenta", p.rol === "CLIENTE" || p.rol === "OWNER_PRINCIPAL" ? fechaHora(p.fechaIngreso) : false],
    ["Abrió su tienda", p.rol === "OWNER_PRINCIPAL" && fechaHora(p.registro)],
    ["Entró al equipo", p.rol !== "CLIENTE" && p.rol !== "OWNER_PRINCIPAL" && fechaHora(p.registro)],
  ] as const);

  return (
    <Cajon abierto={!!p} alCerrar={alCerrar} titulo={p?.nombreCompleto ?? ""} pie={p?.rol === "CLIENTE" && <Boton variante="borrar" className="mr-auto" disabled={ocupada} icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar()}>Eliminar cuenta</Boton>}>
      {p && (
        <div className="space-y-5">
          <div className="-mt-5 flex justify-center overflow-x-clip pb-2"><Credencial key={p.id} persona={{ ...p, sucursal: null }} tienda={p.empresa?.nombre ?? "Sin tienda"} /></div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
            {datos!.map(([titulo, valor]) => valor && (
              <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium break-words">{valor}</dd></div>
            ))}
          </dl>
          <div className="border-t border-linea pt-4">
            <Interruptor
              etiqueta="Puede entrar al sistema" ayuda={p.rol === "OWNER_PRINCIPAL" ? "Solo cambia su acceso. Para cortar el de todo su equipo, suspende la tienda." : "Si lo apagas, su sesión se cierra en el momento."} disabled={ocupada} activo={p.estado === "ACTIVO"}
              alCambiar={(si) => void hacer(() => api(`/superadmin/usuarios/${p.id}/estado`, "PUT", { estado: si ? "ACTIVO" : "BLOQUEADO" }), si ? "Acceso devuelto" : "Acceso bloqueado")}
            />
          </div>
        </div>
      )}
    </Cajon>
  );
}
