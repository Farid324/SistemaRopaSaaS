"use client";

import { useState } from "react";
import useSWR from "swr";
import { TrashIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Pagina } from "@/components/panel/marco";
import { Credencial } from "@/components/personal/credencial";
import { Avatar } from "@/components/ui/avatar";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Buscador, Interruptor, Selector } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { InsigniaEstado } from "@/components/ui/insignias";
import { Paginacion } from "@/components/ui/paginacion";
import { api, consulta, mensajeDe } from "@/lib/api";
import { fechaCorta, NOMBRE_ROL, unir } from "@/lib/formato";
import { refrescarAdmin, useFiltros } from "@/lib/ganchos";
import type { Pagina as Lista, PersonaAdmin, Rol } from "@/lib/tipos";

const FILTROS = { rol: "", buscar: "", pagina: "1" };
const POR_PAGINA = 30;
const ROLES: Rol[] = ["CLIENTE", "OWNER_PRINCIPAL", "CO_OWNER", "ADMINISTRADOR", "EMPLEADO"];

function Ficha({ persona: p, alCerrar }: { persona: PersonaAdmin | null; alCerrar: () => void }) {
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
    if (!p || !(await confirmar({ titulo: `¿Eliminar a ${p.nombreCompleto}?`, detalle: "Se borra su cuenta y no se puede deshacer. Podrá crear otra con el mismo correo.", accion: "Eliminar cuenta", peligro: true }))) return;
    if (await hacer(() => api(`/superadmin/usuarios/${p.id}`, "DELETE"), "Cuenta eliminada")) alCerrar();
  }
  return (
    <Cajon abierto={!!p} alCerrar={alCerrar} titulo={p?.nombreCompleto ?? ""} pie={p?.rol === "CLIENTE" && <Boton variante="borrar" className="mr-auto" disabled={ocupada} icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar()}>Eliminar cuenta</Boton>}>
      {p && (
        <div className="space-y-5">
          <div className="-mt-5 flex justify-center overflow-x-clip pb-2"><Credencial key={p.id} persona={{ ...p, sucursal: null }} tienda={p.empresa?.nombre ?? "Sin tienda"} /></div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
            {([["Tienda", p.empresa?.nombre], ["Correo", <a key="c" href={`mailto:${p.correo}`} className="enlace">{p.correo}</a>], ["Correo confirmado", p.rol === "CLIENTE" && (p.emailVerificado ? "Sí" : "Todavía no")], ["Entra con", p.conGoogle && "Google"], ["Teléfono", p.telefono], ["CI", p.ci], ["Desde", fechaCorta(p.fechaIngreso)]] as const).map(([titulo, valor]) => valor && (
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

export default function Personas() {
  const { valores: f, cambiar, hayFiltros, limpiar } = useFiltros(FILTROS);
  const { data, error, mutate } = useSWR<Lista<PersonaAdmin>>(`/superadmin/usuarios${consulta({ ...f, porPagina: POR_PAGINA })}`);
  const [abierta, setAbierta] = useState<string | null>(null);
  return (
    <Pagina titulo="Personas" detalle="Todas las cuentas de ClickModa, menos la tuya.">
      <div className="mb-4 flex flex-wrap gap-2">
        <Buscador etiqueta="Buscar personas" className="flex-1 sm:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} placeholder="Nombre, correo, CI o tienda" />
        <Selector etiqueta="Cargo" etiquetaOculta className="max-sm:w-full" value={f.rol} alCambiar={(rol) => cambiar({ rol })} opciones={[{ valor: "", texto: "Todos los cargos" }, ...ROLES.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] }))]} />
      </div>
      <div className="panel overflow-clip">
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={8} /> : data.items.length === 0 ? (
          <Vacio icono={<UsersThreeIcon size={44} aria-hidden />} titulo="Nadie coincide con la búsqueda" accion={hayFiltros && <Boton onClick={limpiar}>Quitar filtros</Boton>}>Prueba con otra palabra o quita los filtros.</Vacio>
        ) : (
          <>
            <table className="tabla table-fixed">
              <thead>
                <tr>
                  <th scope="col">Persona</th>
                  <th scope="col" className="w-52 max-md:hidden">Tienda</th>
                  <th scope="col" className="w-44 max-lg:hidden">Cargo</th>
                  <th scope="col" className="w-36 max-xl:hidden">Desde</th>
                  <th scope="col" className="w-36">Acceso</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} data-abre data-elegida={abierta === p.id ? "" : undefined} onClick={() => setAbierta(p.id)}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar nombre={p.nombreCompleto} foto={p.fotoPerfil} className={unir("size-11 text-base", p.estado === "BLOQUEADO" && "opacity-60 grayscale")} />
                        <div className="min-w-0">
                          <button type="button" className="block max-w-full truncate text-base font-semibold">{p.nombreCompleto}</button>
                          <span className="block truncate text-tinta-2"><span className="lg:hidden">{NOMBRE_ROL[p.rol]}</span><span className="max-lg:hidden">{p.correo}</span></span>
                        </div>
                      </div>
                    </td>
                    <td className="truncate max-md:hidden">{p.empresa?.nombre}</td>
                    <td className="max-lg:hidden">{NOMBRE_ROL[p.rol]}</td>
                    <td className="max-xl:hidden">{fechaCorta(p.fechaIngreso)}</td>
                    <td>{p.estado === "BLOQUEADO" ? <InsigniaEstado estado="BLOQUEADO" /> : p.rol === "CLIENTE" && !p.emailVerificado ? <InsigniaEstado estado="PENDIENTE" texto="Sin confirmar" /> : <InsigniaEstado estado="ACTIVO" texto="Con acceso" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Paginacion pagina={data.pagina} porPagina={data.porPagina} total={data.total} alCambiar={(n) => { cambiar({ pagina: String(n) }); window.scrollTo({ top: 0 }); }} />
          </>
        )}
      </div>
      <Ficha persona={data?.items.find((p) => p.id === abierta) ?? null} alCerrar={() => setAbierta(null)} />
    </Pagina>
  );
}
