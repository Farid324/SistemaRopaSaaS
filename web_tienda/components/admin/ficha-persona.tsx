"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { GiftIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Credencial } from "@/components/personal/credencial";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { api, consulta, mensajeDe } from "@/lib/api";
import { whatsapp } from "@/lib/enlaces";
import { cuantas, enLista, fechaHora } from "@/lib/formato";
import { refrescarAdmin } from "@/lib/ganchos";
import type { EmpresaAdmin, PersonaAdmin } from "@/lib/tipos";

/** "trabaja en Boutique Alameda y es cliente": lo que hace alguien en Wearti con sus otras cuentas. Vacío si solo tiene esta. */
export const otrasCuentas = ({ otras }: PersonaAdmin) =>
  enLista(otras.map(({ rol, empresa }) => (rol === "CLIENTE" ? "es cliente" : rol === "OWNER_PRINCIPAL" ? `tiene ${empresa}` : `trabaja en ${empresa}`)));

/** Una cuenta vista desde Super Admin. */
export function FichaPersona({ persona: p, alRegalar, alCerrar }: { persona: PersonaAdmin | null; alRegalar: (correo: string) => void; alCerrar: () => void }) {
  const confirmar = useConfirmar();
  const [ocupada, setOcupada] = useState(false);
  const { data: empresas } = useSWR<EmpresaAdmin[]>("/superadmin/empresas");
  const suTienda = p?.rol === "OWNER_PRINCIPAL" ? p.empresa : null; // la que abrió, no en la que trabaja

  async function hacer(tarea: () => Promise<unknown>, listo: string) {
    setOcupada(true);
    try {
      await tarea();
      toast.success(listo);
      return true;
    } catch (e) {
      toast.error(mensajeDe(e));
      return false;
    } finally {
      refrescarAdmin(); // también si falló: pudo cambiar algo mientras se miraba la ficha
      setOcupada(false);
    }
  }
  async function eliminar() {
    if (!p) return;
    const sigue = p.otras.length > 0 && ` También ${otrasCuentas(p)}: eso no cambia.`;
    const ventas = empresas?.find((e) => e.dueno?.id === p.id)?.tiene.ventas;
    const si = await confirmar(suTienda ? {
      titulo: `¿Eliminar a ${p.nombreCompleto} y su tienda?`, accion: "Eliminar cuenta y tienda", peligro: true, escribir: suTienda.nombre,
      detalle: <>Se borran para siempre su cuenta y {suTienda.nombre} entera: sus prendas, {ventas ? cuantas(ventas, "venta") : "sus ventas"}, su caja y las cuentas de su equipo. Los pagos que te hizo siguen en tus cuentas.{sigue} Para borrar solo la tienda, hazlo desde Tiendas.</>,
    } : {
      titulo: `¿Eliminar a ${p.nombreCompleto}?`, accion: "Eliminar cuenta", peligro: true,
      detalle: p.empresa ? <>Se borran su cuenta y sus datos, y no se puede deshacer. Lo que vendió y gastó es de {p.empresa.nombre}: se queda ahí, con su nombre.{sigue}</>
        : sigue ? <>Se borra su cuenta de cliente y no se puede deshacer.{sigue}</> : "Se borra su cuenta y no se puede deshacer. Podrá crear otra con el mismo correo.",
    });
    if (si && await hacer(() => api(`/superadmin/usuarios/${p.id}${consulta({ conTienda: suTienda && "si" })}`, "DELETE"), suTienda ? "Cuenta y tienda eliminadas" : "Cuenta eliminada")) alCerrar();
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
    <Cajon abierto={!!p} alCerrar={alCerrar} titulo={p?.nombreCompleto ?? ""} pie={p && <><Boton variante="borrar" className="mr-auto" disabled={ocupada} icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar()}>{suTienda ? "Eliminar cuenta y tienda" : "Eliminar cuenta"}</Boton>{p.rol === "CLIENTE" && p.estado === "ACTIVO" && <Boton disabled={ocupada} icono={<GiftIcon size={18} aria-hidden />} onClick={() => alRegalar(p.correo)}>Darle una tienda gratis</Boton>}</>}>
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
