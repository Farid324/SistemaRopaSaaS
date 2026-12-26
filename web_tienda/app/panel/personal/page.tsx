"use client";

import { useState } from "react";
import useSWR from "swr";
import { StorefrontIcon, UserPlusIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { usePanel } from "@/components/panel/contexto";
import { Pagina } from "@/components/panel/marco";
import { useAvisoLimite, useMiPlan } from "@/components/panel/plan";
import { FichaPersona } from "@/components/personal/ficha";
import { FormularioPersona } from "@/components/personal/formulario";
import { Avatar } from "@/components/ui/avatar";
import { Boton } from "@/components/ui/boton";
import { Buscador, Segmentado, Selector } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Nota, Renglon, Vacio } from "@/components/ui/estados";
import { Insignia, InsigniaEstado } from "@/components/ui/insignias";
import { cuantas, NOMBRE_ROL, unir } from "@/lib/formato";
import { useFiltros } from "@/lib/ganchos";
import type { Persona, Rol } from "@/lib/tipos";

const FILTROS = { cargo: "", acceso: "", buscar: "" };
/** A quién puede administrar cada cargo. El backend lo vuelve a comprobar. */
const A_CARGO: Partial<Record<Rol, Rol[]>> = { OWNER_PRINCIPAL: ["CO_OWNER", "ADMINISTRADOR", "EMPLEADO"], CO_OWNER: ["ADMINISTRADOR", "EMPLEADO"], ADMINISTRADOR: ["EMPLEADO"] };
const GRUPOS: { valor: string; texto: string; roles: Rol[] }[] = [
  { valor: "", texto: "Todos", roles: ["OWNER_PRINCIPAL", "CO_OWNER", "ADMINISTRADOR", "EMPLEADO"] },
  { valor: "empleados", texto: "Empleados", roles: ["EMPLEADO"] },
  { valor: "administradores", texto: "Administradores", roles: ["ADMINISTRADOR"] },
  { valor: "duenos", texto: "Dueños", roles: ["OWNER_PRINCIPAL", "CO_OWNER"] },
];
const ORDEN: Partial<Record<Rol, number>> = { OWNER_PRINCIPAL: 0, CO_OWNER: 1, ADMINISTRADOR: 2, EMPLEADO: 3 };

const sinSucursal = (p: Persona) => !p.sucursalId && (p.rol === "ADMINISTRADOR" || p.rol === "EMPLEADO");
const accesoDe = (p: Persona) => (p.estado === "BLOQUEADO" ? "bloqueado" : p.debeCambiarPass ? "nuevo" : "activo");
const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Acceso({ persona: p }: { persona: Persona }) {
  if (p.estado === "BLOQUEADO") return <InsigniaEstado estado="BLOQUEADO" texto="Sin acceso" />;
  if (sinSucursal(p)) return <Insignia tono="aviso" icono={<StorefrontIcon size={14} weight="fill" aria-hidden />}>Sin sucursal</Insignia>;
  return p.debeCambiarPass ? <InsigniaEstado estado="PENDIENTE" texto="Falta que entre" /> : <InsigniaEstado estado="ACTIVO" texto="Con acceso" />;
}

export default function Personal() {
  const { perfil, esDueno, alDia, puedeAdministrar, sucursalId, nombreSucursal } = usePanel();
  const { valores: f, cambiar, limpiar } = useFiltros(FILTROS);
  const { data, error, mutate } = useSWR<Persona[]>(puedeAdministrar ? "/panel/usuarios" : null);
  const { data: plan, error: sinPlan } = useMiPlan();
  const [ficha, setFicha] = useState<Persona | null>(null);
  const [form, setForm] = useState<{ n: number; abierto: boolean; persona: Persona | null }>({ n: 0, abierto: false, persona: null });
  const avisarLimite = useAvisoLimite();

  if (!puedeAdministrar) return <Pagina titulo="Personal"><div className="panel"><Vacio icono={<UsersThreeIcon size={44} aria-hidden />} titulo="Esta sección es de quienes administran la tienda">Si necesitas cambiar tus datos, entra a tu perfil.</Vacio></div></Pagina>;

  const cargos = A_CARGO[perfil.rol] ?? [];
  const limite = plan?.limites.empleados ?? null;
  const lleno = limite !== null && !!plan && plan.uso.empleados >= limite;
  const cupo = plan && (limite === null
    ? `Tu ${plan.plan.nombre} no tiene límite de personal.`
    : `Tu ${plan.plan.nombre} permite ${cuantas(limite, "persona")}, sin contar la cuenta principal. ${lleno ? "Ya no quedan lugares." : `${limite - plan.uso.empleados === 1 ? "Queda" : "Quedan"} ${cuantas(limite - plan.uso.empleados, "lugar", "lugares")}.`}`);

  // Con una sucursal elegida se ve su equipo; quien no tiene ninguna aparece siempre, para que no se pierda
  const equipo = (data ?? []).filter((p) => !sucursalId || p.sucursalId === sucursalId || sinSucursal(p));
  const buscado = plano(f.buscar);
  const grupo = GRUPOS.find((g) => g.valor === f.cargo) ?? GRUPOS[0];
  const porAcceso = equipo.filter((p) => (!f.acceso || (f.acceso === "sinSucursal" ? sinSucursal(p) : accesoDe(p) === f.acceso)) && (!buscado || plano(`${p.nombreCompleto} ${p.correo} ${p.ci ?? ""} ${p.telefono ?? ""}`).includes(buscado)));
  const lista = porAcceso.filter((p) => grupo.roles.includes(p.rol)).sort((a, b) => ORDEN[a.rol]! - ORDEN[b.rol]! || a.nombreCompleto.localeCompare(b.nombreCompleto, "es"));
  const perdidos = equipo.filter((p) => sinSucursal(p) && p.estado === "ACTIVO").length;
  const filtrando = !!(f.cargo || f.acceso || f.buscar);

  const abrirForm = (persona: Persona | null) => { setFicha(null); setForm({ n: form.n + 1, abierto: true, persona }); };
  async function agregar() {
    if (!lleno) return abrirForm(null);
    await avisarLimite(`Tu ${plan!.plan.nombre} permite ${cuantas(limite!, "persona")}`, "Ya usas todos los lugares. Puedes eliminar a quien ya no trabaja contigo (bloquear no libera el lugar) o pasar a un plan más grande.");
  }

  return (
    <Pagina
      titulo="Personal"
      detalle={cupo ?? (esDueno && !sinPlan ? <Renglon className="w-96" /> : nombreSucursal && `El equipo de ${nombreSucursal}.`)}
      acciones={alDia && <Boton variante="primario" icono={<UserPlusIcon size={18} weight="bold" aria-hidden />} onClick={() => void agregar()}>Agregar persona</Boton>}
    >
      <div className="mb-4 space-y-3">
        {esDueno && (
          <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
            <Segmentado
              etiqueta="Cargo" etiquetaOculta className="w-max" valor={grupo.valor} alCambiar={(cargo) => cambiar({ cargo })}
              opciones={GRUPOS.map((g) => ({ valor: g.valor, texto: <>{g.texto}{data && <span className="font-normal tabular-nums opacity-80">{porAcceso.filter((p) => g.roles.includes(p.rol)).length}</span>}</> }))}
            />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Buscador etiqueta="Buscar en el equipo" className="flex-1 sm:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} placeholder="Nombre, correo, CI o teléfono" />
          <Selector
            etiqueta="Acceso" etiquetaOculta className="max-sm:w-full" value={f.acceso} alCambiar={(acceso) => cambiar({ acceso })}
            opciones={[{ valor: "", texto: "Todo acceso" }, { valor: "activo", texto: "Con acceso" }, { valor: "nuevo", texto: "Falta que entre" }, { valor: "bloqueado", texto: "Sin acceso" }, ...(esDueno ? [{ valor: "sinSucursal", texto: "Sin sucursal" }] : [])]}
          />
        </div>
        {esDueno && perdidos > 0 && f.acceso !== "sinSucursal" && (
          <Nota tono="aviso" icono={<StorefrontIcon size={18} aria-hidden />}>
            {perdidos === 1 ? "Hay una persona sin sucursal y todavía no puede trabajar." : `Hay ${cuantas(perdidos, "persona")} sin sucursal y todavía no pueden trabajar.`}{" "}
            <button type="button" className="font-semibold underline underline-offset-2" onClick={() => cambiar({ acceso: "sinSucursal", cargo: "", buscar: "" })}>Ver</button>
          </Nota>
        )}
      </div>

      <div className="panel overflow-clip">
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={7} /> : lista.length === 0 ? (
          <Vacio
            icono={<UsersThreeIcon size={44} aria-hidden />} titulo={filtrando ? "Nadie coincide con la búsqueda" : "Todavía trabajas sin equipo"}
            accion={filtrando ? <Boton onClick={limpiar}>Quitar filtros</Boton> : alDia && <Boton variante="primario" onClick={() => void agregar()}>Agregar persona</Boton>}
          >
            {filtrando ? "Prueba con otra palabra o quita los filtros." : "Cada persona entra con su propio correo, y cada venta dice quién la hizo."}
          </Vacio>
        ) : (
          <table className="tabla table-fixed">
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col" className="w-36 max-md:hidden xl:w-44">Cargo</th>
                {esDueno && <th scope="col" className="w-36 max-lg:hidden xl:w-48">Sucursal</th>}
                <th scope="col" className="w-32 max-xl:hidden">Teléfono</th>
                <th scope="col" className="w-36 sm:w-40 xl:w-44">Acceso</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id} data-abre data-elegida={ficha?.id === p.id ? "" : undefined} onClick={() => setFicha(p)}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar nombre={p.nombreCompleto} foto={p.fotoPerfil} className={unir("size-11 text-base", p.estado === "BLOQUEADO" && "opacity-60 grayscale")} />
                      <div className="min-w-0">
                        <button type="button" className="block max-w-full truncate text-base font-semibold">{p.nombreCompleto}{p.id === perfil.id && " (tú)"}</button>
                        <span className="block truncate text-tinta-2"><span className="md:hidden">{NOMBRE_ROL[p.rol]}</span><span className="max-md:hidden">{p.correo}</span></span>
                      </div>
                    </div>
                  </td>
                  <td className="max-md:hidden">{NOMBRE_ROL[p.rol]}</td>
                  {esDueno && <td className="truncate max-lg:hidden">{p.sucursal?.nombre ?? (sinSucursal(p) ? "" : "Todas")}</td>}
                  <td className="tabular-nums max-xl:hidden">{p.telefono}</td>
                  <td><Acceso persona={p} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <FichaPersona persona={ficha} cargos={cargos} alCerrar={() => setFicha(null)} alCambiar={setFicha} alEditar={abrirForm} />
      <FormularioPersona key={form.n} abierto={form.abierto} persona={form.persona} cargos={cargos} alCerrar={() => setForm({ ...form, abierto: false })} alGuardar={(p) => { setForm({ ...form, abierto: false }); setFicha(p); }} />
    </Pagina>
  );
}
