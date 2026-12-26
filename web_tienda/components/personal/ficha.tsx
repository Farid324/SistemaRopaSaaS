"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowsLeftRightIcon, CopyIcon, HandWavingIcon, PencilSimpleIcon, StorefrontIcon, TrashIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Boton, claseBoton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { Nota } from "@/components/ui/estados";
import { Menu, Opcion } from "@/components/ui/menu";
import { api, mensajeDe } from "@/lib/api";
import { whatsapp } from "@/lib/enlaces";
import { fechaCorta, NOMBRE_ROL } from "@/lib/formato";
import { refrescarPanel } from "@/lib/ganchos";
import type { Persona, Rol } from "@/lib/tipos";
import { Credencial } from "./credencial";
import { Recorrido } from "./recorrido";

/** Todo sobre una persona del equipo y lo que se puede hacer con su cuenta. */
export function FichaPersona({ persona: p, cargos, alCerrar, alCambiar, alEditar }: {
  persona: Persona | null;
  /** Cargos que puede administrar quien está mirando. */
  cargos: Rol[];
  alCerrar: () => void;
  alCambiar: (p: Persona) => void;
  alEditar: (p: Persona) => void;
}) {
  const { perfil, tienda, esDueno, alDia, sucursales, cambiarSucursal } = usePanel();
  const confirmar = useConfirmar();
  const [ocupada, setOcupada] = useState(false);
  const esYo = p?.id === perfil.id;
  const aCargo = !!p && !esYo && cargos.includes(p.rol);
  const primerNombre = p?.nombreCompleto.split(" ")[0] ?? "";
  const sinSucursal = !!p && !p.sucursalId && p.rol !== "CO_OWNER" && p.rol !== "OWNER_PRINCIPAL";

  async function guardar(tarea: () => Promise<Persona>, cambio: Partial<Persona>, listo: string, deshacer?: () => void) {
    if (!p) return;
    alCambiar({ ...p, ...cambio }); // se ve al instante; si falla, vuelve
    setOcupada(true);
    try {
      alCambiar(await tarea());
      refrescarPanel();
      toast.success(listo, deshacer && { action: { label: "Deshacer", onClick: deshacer } });
    } catch (e) {
      alCambiar(p);
      toast.error(mensajeDe(e));
    } finally {
      setOcupada(false);
    }
  }

  function darAcceso(si: boolean, conDeshacer = true) {
    if (!p) return;
    const estado = si ? "ACTIVO" : "BLOQUEADO";
    void guardar(() => api<Persona>(`/panel/usuarios/${p.id}/estado`, "PUT", { estado }), { estado }, si ? `${primerNombre} puede entrar otra vez` : `${primerNombre} ya no puede entrar`, conDeshacer ? () => darAcceso(!si, false) : undefined);
  }

  function mandarA(s: { id: string; nombre: string }, conDeshacer = true) {
    if (!p) return;
    const estaba = p.sucursalId && p.sucursal ? { id: p.sucursalId, nombre: p.sucursal.nombre } : null;
    void guardar(
      () => api<Persona>(`/panel/usuarios/${p.id}/sucursal`, "PUT", { sucursalId: s.id }), { sucursalId: s.id, sucursal: { nombre: s.nombre } },
      conDeshacer ? `${primerNombre} ahora trabaja en ${s.nombre}. Lo que ya vendió queda guardado` : `${primerNombre} sigue en ${s.nombre}`,
      conDeshacer && estaba ? () => mandarA(estaba, false) : undefined,
    );
  }

  async function eliminar() {
    if (!p || !(await confirmar({
      titulo: `¿Eliminar a ${p.nombreCompleto}?`, accion: "Eliminar del equipo", peligro: true,
      detalle: "Deja de tener acceso y libera un lugar de tu plan. Sus ventas se conservan. Si vuelve, puedes reactivar su cuenta registrando el mismo CI.",
    }))) return;
    try {
      await api(`/panel/usuarios/${p.id}`, "DELETE");
      toast.success(`${primerNombre} ya no está en el equipo`);
      refrescarPanel();
      alCerrar();
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }

  const otras = sucursales.filter((s) => s.id !== p?.sucursalId && s.estado !== "CERRADO");
  const invitacion = p ? `Hola ${primerNombre}, ya tienes tu cuenta en ${tienda}.\nEntra aquí: ${typeof window === "undefined" ? "" : window.location.origin}/entrar\nCorreo: ${p.correo}\nContraseña inicial: tu número de CI. Al entrar te pedirá una nueva.` : "";
  const chat = whatsapp(p?.telefono);

  return (
    <Cajon
      abierto={!!p} alCerrar={alCerrar} titulo={p?.nombreCompleto ?? ""}
      pie={p && aCargo && (
        <>
          <Boton variante="borrar" className="mr-auto" icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar()}>Eliminar</Boton>
          {alDia && <Boton icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => alEditar(p)}>Editar</Boton>}
        </>
      )}
    >
      {p && (
        <div className="space-y-5">
          <div className="-mt-5 flex justify-center overflow-x-clip pb-2"><Credencial key={p.id} persona={p} tienda={tienda} /></div>

          {sinSucursal && (
            <Nota tono="aviso" icono={<StorefrontIcon size={18} aria-hidden />}>
              No tiene sucursal, así que todavía no puede vender ni ver el inventario.
            </Nota>
          )}
          {p.debeCambiarPass && p.estado === "ACTIVO" && aCargo && (
            <div className="rounded-control bg-superficie-2 p-4">
              <p className="flex items-center gap-2 font-semibold"><HandWavingIcon size={18} aria-hidden />{primerNombre} todavía no entró</p>
              <p className="mt-1 text-sm text-tinta-2">Entra con su correo y, como contraseña inicial, su CI. Mándale los pasos:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {chat && <a href={whatsapp(p.telefono, invitacion)!} target="_blank" rel="noreferrer" className={claseBoton({ tamano: "chico" })}><WhatsappLogoIcon size={18} aria-hidden />Enviar por WhatsApp</a>}
                <Boton tamano="chico" icono={<CopyIcon size={17} aria-hidden />} onClick={() => navigator.clipboard.writeText(invitacion).then(() => toast.success("Mensaje copiado"), () => toast.error("El navegador no dejó copiar"))}>Copiar mensaje</Boton>
              </div>
            </div>
          )}

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
            {([
              ["Cargo", NOMBRE_ROL[p.rol]], ["Sucursal", p.sucursal?.nombre ?? (sinSucursal ? null : "Todas")],
              ["Correo", <a key="c" href={`mailto:${p.correo}`} className="enlace">{p.correo}</a>],
              ["Teléfono", p.telefono && (chat ? <a key="t" href={chat} target="_blank" rel="noreferrer" className="enlace">{p.telefono}</a> : p.telefono)],
              ["CI", p.ci], ["Edad", p.edad && `${p.edad} años`], ["En el equipo desde", fechaCorta(p.fechaIngreso)],
            ] as const).map(([titulo, valor]) => valor && (
              <div key={titulo} className="contents"><dt className="text-tinta-2">{titulo}</dt><dd className="font-medium break-words">{valor}</dd></div>
            ))}
          </dl>

          {esDueno && aCargo && alDia && p.rol !== "CO_OWNER" && otras.length > 0 && (
            <Menu
              className="w-60" claseBoton={claseBoton({ variante: sinSucursal ? "primario" : "secundario", ancho: true })}
              boton={<><ArrowsLeftRightIcon size={18} aria-hidden />{sinSucursal ? "Elegir su sucursal" : "Cambiar de sucursal"}</>}
            >
              {otras.map((s) => <Opcion key={s.id} disabled={ocupada} icono={<StorefrontIcon size={18} aria-hidden />} onClick={() => mandarA(s)}>{s.nombre}</Opcion>)}
            </Menu>
          )}

          <div className="space-y-4 border-t border-linea pt-4">
            <Recorrido key={p.id} usuario={p.id} propio={esYo} />
            <Link href={`/panel/ventas?vendedor=${p.id}`} transitionTypes={["arriba"]} onClick={() => { if (esDueno) cambiarSucursal(""); }} className="enlace inline-block font-semibold">Ver las ventas que {esYo ? "hiciste" : "hizo"} este mes</Link>
          </div>

          {aCargo && (
            <div className="space-y-3 border-t border-linea pt-4">
              <Interruptor etiqueta="Puede entrar al sistema" ayuda="Si lo apagas, su sesión se cierra en el momento." disabled={ocupada} activo={p.estado === "ACTIVO"} alCambiar={(si) => darAcceso(si)} />
              {alDia && p.rol === "EMPLEADO" && (
                <Interruptor
                  etiqueta="Puede agregar y editar prendas" ayuda="Sin este permiso solo vende y consulta." disabled={ocupada || sinSucursal} activo={p.permisoEditarPrendas}
                  alCambiar={(si) => void guardar(
                    () => api<Persona>(`/panel/usuarios/${p.id}`, "PUT", { nombreCompleto: p.nombreCompleto, ci: p.ci, correo: p.correo, telefono: p.telefono, edad: p.edad, rol: p.rol, sucursalId: p.sucursalId, permisoEditarPrendas: si }),
                    { permisoEditarPrendas: si }, si ? `${primerNombre} puede editar prendas` : `${primerNombre} ya no puede editar prendas`,
                  )}
                />
              )}
            </div>
          )}
          {esYo && <p className="text-tinta-2">Es tu cuenta. <Link href="/panel/perfil" className="enlace">Cambia tus datos en tu perfil</Link>.</p>}
        </div>
      )}
    </Cajon>
  );
}
