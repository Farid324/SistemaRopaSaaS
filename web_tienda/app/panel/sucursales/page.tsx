"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { DotsThreeIcon, DownloadSimpleIcon, PackageIcon, PencilSimpleIcon, PlusIcon, ReceiptIcon, StorefrontIcon, TrashIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Pagina } from "@/components/panel/marco";
import { useAvisoLimite, useMiPlan } from "@/components/panel/plan";
import { FormularioSucursal } from "@/components/sucursales/formulario";
import { Boton, claseBoton } from "@/components/ui/boton";
import { Buscador } from "@/components/ui/campos";
import { useConfirmar } from "@/components/ui/confirmar";
import { ErrorCarga, Huesos, Renglon, Vacio } from "@/components/ui/estados";
import { InsigniaEstado } from "@/components/ui/insignias";
import { Menu, Opcion, SeparadorMenu } from "@/components/ui/menu";
import { api, mensajeDe } from "@/lib/api";
import { descargar, paraArchivo } from "@/lib/archivos";
import { bs, cuantas, hoy, numero } from "@/lib/formato";
import { refrescarPanel } from "@/lib/ganchos";
import { type DatosRespaldo, respaldoXml } from "@/lib/respaldo";
import type { Sucursal } from "@/lib/tipos";

/** Lo que vendió una sucursal este mes, como un tramo de cinta. La que más vendió la tira entera. */
function CintaDeVentas({ monto, mayor, turno }: { monto: number; mayor: number; turno: number }) {
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-7 flex-1 overflow-clip rounded-sm bg-superficie-2">
        <span className="tira absolute inset-0 bg-cinta" style={{ "--falta": `${100 - (mayor ? Math.max((monto / mayor) * 100, monto ? 1 : 0) : 0)}%`, transitionDelay: `${turno * 70}ms` } as React.CSSProperties}>
          <span className="marcas absolute inset-x-0 bottom-0 h-3" />
        </span>
      </div>
      <span className="w-24 shrink-0 text-right text-base font-semibold tabular-nums">{bs(monto)}</span>
    </div>
  );
}

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Sucursales() {
  const { esDueno, alDia, sucursales, cambiarSucursal } = usePanel();
  const router = useRouter();
  const confirmar = useConfirmar();
  const avisarLimite = useAvisoLimite();
  // Las que ya conoce el panel se muestran al instante, mientras llegan las cifras del momento
  const { data = sucursales.length ? sucursales : undefined, error, mutate } = useSWR<Sucursal[]>(esDueno ? "/panel/sucursales" : null);
  const { data: plan, error: sinPlan } = useMiPlan();
  const [buscar, setBuscar] = useState("");
  const [form, setForm] = useState<{ n: number; abierto: boolean; sucursal: Sucursal | null }>({ n: 0, abierto: false, sucursal: null });

  if (!esDueno) return <Pagina titulo="Sucursales"><div className="panel"><Vacio icono={<StorefrontIcon size={44} aria-hidden />} titulo="Esta sección es de los dueños de la tienda" /></div></Pagina>;

  const limite = plan?.limites.sucursales ?? null;
  const lleno = limite !== null && !!plan && plan.uso.sucursales >= limite;
  const cupo = plan && (limite === null
    ? `Tu ${plan.plan.nombre} no tiene límite de sucursales.`
    : `Tu ${plan.plan.nombre} permite ${cuantas(limite, "sucursal", "sucursales")}${lleno ? " y ya las usas todas." : `. ${limite - plan.uso.sucursales === 1 ? "Queda" : "Quedan"} ${cuantas(limite - plan.uso.sucursales, "lugar", "lugares")}.`}`);
  const mayor = Math.max(0, ...(data ?? []).map((s) => s.ingresosMes));
  const lista = (data ?? []).filter((s) => plano(`${s.nombre} ${s.direccion ?? ""}`).includes(plano(buscar))).sort((a, b) => b.ingresosMes - a.ingresosMes);

  const abrirForm = (sucursal: Sucursal | null) => setForm({ n: form.n + 1, abierto: true, sucursal });
  async function agregar() {
    if (!lleno) return abrirForm(null);
    await avisarLimite(`Tu ${plan!.plan.nombre} permite ${cuantas(limite!, "sucursal", "sucursales")}`, "Ya las usas todas. Para abrir otra necesitas un plan más grande.");
  }

  function irA(s: Sucursal, ruta: string) {
    cambiarSucursal(s.id);
    router.push(ruta, { transitionTypes: ["arriba"] });
  }

  const respaldar = (s: Sucursal) =>
    toast.promise(
      api<DatosRespaldo>(`/panel/sucursales/${s.id}/export-data`).then((d) => descargar(`respaldo-${paraArchivo(s.nombre)}-${hoy()}.xml`, respaldoXml(d), "application/xml")),
      { loading: "Preparando el respaldo…", success: "Respaldo descargado", error: (e) => mensajeDe(e) },
    );

  async function eliminar(s: Sucursal) {
    try {
      const { usuarios, prendas, ventas } = await api<{ usuarios: number; prendas: number; ventas: number }>(`/panel/sucursales/${s.id}/delete-info`);
      const conDatos = prendas + ventas > 0;
      const seguir = await confirmar({
        titulo: `¿Eliminar ${s.nombre}?`, accion: "Eliminar sucursal", peligro: true, escribir: conDatos ? s.nombre : undefined,
        detalle: (
          <div className="space-y-3">
            <p>{conDatos ? <>Se borran para siempre {prendas > 0 && <b className="text-tinta">{cuantas(prendas, "prenda")}</b>}{prendas > 0 && ventas > 0 && " y "}{ventas > 0 && <><b className="text-tinta">{cuantas(ventas, "venta")}</b> con sus comprobantes</>}.</> : "No tiene prendas ni ventas."}{usuarios > 0 && ` ${usuarios === 1 ? "Una persona queda" : `${numero(usuarios)} personas quedan`} sin sucursal hasta que le${usuarios === 1 ? "" : "s"} asignes otra.`}</p>
            {conDatos && <Boton tamano="chico" icono={<DownloadSimpleIcon size={17} aria-hidden />} onClick={() => respaldar(s)}>Descargar respaldo antes</Boton>}
          </div>
        ),
      });
      if (!seguir) return;
      await api(`/panel/sucursales/${s.id}`, "DELETE");
      toast.success(`${s.nombre} eliminada`);
      refrescarPanel();
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }

  return (
    <Pagina
      titulo="Sucursales"
      detalle={cupo ?? (!sinPlan && <Renglon className="w-96" />)}
      acciones={alDia && <Boton variante="primario" icono={<PlusIcon size={18} weight="bold" aria-hidden />} onClick={() => void agregar()}>Agregar sucursal</Boton>}
    >
      {(data?.length ?? 0) > 5 && <Buscador etiqueta="Buscar sucursal" className="mb-4 max-w-md" valor={buscar} alBuscar={setBuscar} placeholder="Nombre o dirección" />}
      <div className="panel overflow-clip">
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={3} /> : lista.length === 0 ? (
          <Vacio icono={<StorefrontIcon size={44} aria-hidden />} titulo={buscar ? "Ninguna sucursal coincide" : "Abre tu primera sucursal"} accion={!buscar && alDia && <Boton variante="primario" onClick={() => void agregar()}>Agregar sucursal</Boton>}>
            {buscar ? "Prueba con otra palabra." : "Cada una tiene su inventario, su equipo y sus ventas."}
          </Vacio>
        ) : (
          <table className="tabla table-fixed">
            <thead>
              <tr>
                <th scope="col">Sucursal<span className="md:hidden"> y lo vendido este mes</span></th>
                <th scope="col" className="w-[42%] max-md:hidden">Vendido este mes</th>
                <th scope="col" className="num w-28 max-lg:hidden">Por vender</th>
                <th scope="col" className="num w-24 max-lg:hidden">Personal</th>
                <th scope="col" className="w-20"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((s, i) => (
                <tr key={s.id} data-abre={alDia ? "" : undefined} onClick={alDia ? () => abrirForm(s) : undefined}>
                  <td className="py-4!">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {alDia ? <button type="button" className="text-left text-lg leading-tight font-bold">{s.nombre}</button> : <span className="text-lg leading-tight font-bold">{s.nombre}</span>}
                      {s.estado === "CERRADO" && <InsigniaEstado estado="CERRADO" />}
                    </div>
                    <p className="mt-0.5 text-tinta-2">{s.direccion ?? "Falta la dirección"}</p>
                    {s.horarios && <p className="text-tinta-2">{s.horarios}</p>}
                    <div className="mt-3 md:hidden"><CintaDeVentas monto={s.ingresosMes} mayor={mayor} turno={i} /></div>
                    <p className="mt-2 text-tinta-2 lg:hidden">{cuantas(s._count.prendas, "prenda")} por vender, {cuantas(s._count.usuarios, "persona")}</p>
                  </td>
                  <td className="max-md:hidden"><CintaDeVentas monto={s.ingresosMes} mayor={mayor} turno={i} /></td>
                  <td className="num max-lg:hidden">{numero(s._count.prendas)}</td>
                  <td className="num max-lg:hidden">{numero(s._count.usuarios)}</td>
                  <td className="text-right align-top! md:align-middle!" onClick={(e) => e.stopPropagation()}>
                    <Menu etiqueta={`Opciones de ${s.nombre}`} claseBoton={claseBoton({ variante: "neutro" }, true)} boton={<DotsThreeIcon size={24} weight="bold" aria-hidden />} className="w-56">
                      <Opcion icono={<ReceiptIcon size={18} aria-hidden />} onClick={() => irA(s, "/panel/ventas")}>Ver sus ventas</Opcion>
                      <Opcion icono={<PackageIcon size={18} aria-hidden />} onClick={() => irA(s, "/panel/inventario")}>Ver su inventario</Opcion>
                      <Opcion icono={<UsersThreeIcon size={18} aria-hidden />} onClick={() => irA(s, "/panel/personal")}>Ver su equipo</Opcion>
                      <SeparadorMenu />
                      {alDia && <Opcion icono={<PencilSimpleIcon size={18} aria-hidden />} onClick={() => abrirForm(s)}>Editar</Opcion>}
                      <Opcion icono={<DownloadSimpleIcon size={18} aria-hidden />} onClick={() => respaldar(s)}>Descargar respaldo</Opcion>
                      {data.length > 1 && <Opcion peligro icono={<TrashIcon size={18} aria-hidden />} onClick={() => void eliminar(s)}>Eliminar</Opcion>}
                    </Menu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <FormularioSucursal key={form.n} abierto={form.abierto} sucursal={form.sucursal} alCerrar={() => setForm({ ...form, abierto: false })} />
    </Pagina>
  );
}
