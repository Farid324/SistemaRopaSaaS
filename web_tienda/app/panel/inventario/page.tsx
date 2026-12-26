"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  BarcodeIcon, CoatHangerIcon, DotsThreeIcon, FileCsvIcon, FilePdfIcon, FunnelSimpleIcon, GlobeSimpleIcon, PlusIcon, PrinterIcon, UploadSimpleIcon, XIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { CajonEtiquetas } from "@/components/inventario/etiquetas";
import { FichaPrenda } from "@/components/inventario/ficha";
import { FormularioPrenda, type Opciones } from "@/components/inventario/formulario";
import { ImportarPrendas } from "@/components/inventario/importar";
import { usePanel } from "@/components/panel/contexto";
import { Pagina } from "@/components/panel/marco";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { Boton, BotonIcono, claseBoton } from "@/components/ui/boton";
import { Buscador, Segmentado, Selector } from "@/components/ui/campos";
import { ErrorCarga, Huesos, Vacio } from "@/components/ui/estados";
import { InsigniaVenta } from "@/components/ui/insignias";
import { Menu, Opcion, SeparadorMenu } from "@/components/ui/menu";
import { Paginacion } from "@/components/ui/paginacion";
import { Camara } from "@/components/vender/camara";
import { api, consulta, ErrorApi, mensajeDe, traerTodo } from "@/lib/api";
import { descargarCsv, paraArchivo } from "@/lib/archivos";
import { bs, cuantas, fechaCorta, NOMBRE_CONDICION, NOMBRE_ESTADO, NOMBRE_PARA, nombrePrenda, numero, precioFinal, unir } from "@/lib/formato";
import { refrescarPanel, useFiltros } from "@/lib/ganchos";
import { COLORES } from "@/lib/ropa";
import type { EstadoVenta, Pagina as PaginaDe, Prenda } from "@/lib/tipos";

type Lista = PaginaDe<Prenda> & { conteos: Record<EstadoVenta, number> };
const FILTROS = { estadoVenta: "DISPONIBLE", buscar: "", tipo: "", estado: "", publicada: "", talla: "", color: "", para: "", marca: "", orden: "recientes", pagina: "1" };
const ORDENES = [
  { valor: "recientes", texto: "Recién agregadas" }, { valor: "antiguas", texto: "Más antiguas" }, { valor: "precioMayor", texto: "Mayor precio" },
  { valor: "precioMenor", texto: "Menor precio" }, { valor: "codigo", texto: "Por código" },
];
const PESTANAS: { valor: string; texto: string }[] = [
  { valor: "DISPONIBLE", texto: "Disponibles" }, { valor: "RESERVADO", texto: "Reservadas" }, { valor: "VENDIDO", texto: "Vendidas" }, { valor: "TODAS", texto: "Todas" },
];

export default function Inventario() {
  const { perfil, tienda, esDueno, alDia, puedeEditar, puedeAdministrar, tieneWeb, sucursales, sucursalId, nombreSucursal } = usePanel();
  const { valores: f, cambiar, limpiar } = useFiltros(FILTROS);
  const [conFiltros, setConFiltros] = useState(false);
  const [camara, setCamara] = useState(false);
  const [ficha, setFicha] = useState<Prenda | null>(null);
  const [form, setForm] = useState<{ n: number; abierto: boolean; prenda: Prenda | null; codigo?: string }>({ n: 0, abierto: false, prenda: null });
  const [importando, setImportando] = useState(false);
  const [etiquetas, setEtiquetas] = useState<Prenda[]>([]);
  const [marcadas, setMarcadas] = useState<Map<string, Prenda>>(new Map());
  const [recien, setRecien] = useState("");

  const pedido = { buscar: f.buscar, tipo: f.tipo, estado: f.estado, publicada: f.publicada, talla: f.talla, color: f.color, para: f.para, marca: f.marca, orden: f.orden, sucursalId, estadoVenta: f.estadoVenta === "TODAS" ? "" : f.estadoVenta };
  const { data, error, isValidating, mutate } = useSWR<Lista>(`/panel/prendas${consulta({ ...pedido, pagina: f.pagina === "1" ? "" : f.pagina })}`);
  const { data: opciones } = useSWR<Opciones>("/panel/prendas/opciones");
  const conMas = !!(f.talla || f.color || f.para || f.marca);
  const filtrando = conMas || !!(f.buscar || f.tipo || f.estado || f.publicada);
  const conSucursal = esDueno && !sucursalId && sucursales.length > 1;
  const todasMarcadas = !!data?.items.length && data.items.every((p) => marcadas.has(p.id));
  const algunaMarcada = !!data?.items.some((p) => marcadas.has(p.id));

  const abrirForm = (prenda: Prenda | null, codigo?: string) => { setFicha(null); setForm({ n: form.n + 1, abierto: true, prenda, codigo }); };
  const marcar = (prendas: Prenda[], si: boolean) =>
    setMarcadas((antes) => { const m = new Map(antes); for (const p of prendas) { if (si) m.set(p.id, p); else m.delete(p.id); } return m; });

  /** Un código escaneado abre su prenda; si no existe, se ofrece agregarla. */
  async function porCodigo(codigo: string) {
    try {
      setFicha(await api<Prenda>(`/panel/prendas/codigo/${encodeURIComponent(codigo)}`));
      setCamara(false);
    } catch (e) {
      if (!(e instanceof ErrorApi && e.codigo === "SIN_PRENDA")) return toast.error(mensajeDe(e));
      cambiar({ buscar: codigo, estadoVenta: "TODAS" });
      if (/\d/.test(codigo) && !/\s/.test(codigo)) toast.info(`Ninguna prenda tiene el código ${codigo}`, puedeEditar ? { action: { label: "Agregarla", onClick: () => abrirForm(null, codigo) } } : undefined);
    }
  }

  const exportar = (tipo: "csv" | "pdf") =>
    toast.promise(
      traerTodo<Prenda>("/panel/prendas", pedido).then(async (prendas) => {
        if (!prendas.length) throw new Error("No hay prendas para exportar con estos filtros.");
        if (tipo === "pdf") return (await import("@/lib/pdf")).pdfInventario(prendas, tienda, nombreSucursal ?? "todas las sucursales");
        descargarCsv(
          `inventario-${paraArchivo(tienda)}`,
          ["codigo", "tipo", "marca", "talla", "color", "para", "condicion", "precio", "rebaja", "detalles", "sucursal", "situacion", "en la web", "agregada"],
          prendas.map((p) => [p.codigo, p.tipo, p.marca, p.talla, p.color, p.para && NOMBRE_PARA[p.para], NOMBRE_CONDICION[p.estado], p.precio, p.rebaja, p.detalles, p.sucursal.nombre, NOMBRE_ESTADO[p.estadoVenta], p.publicadoWeb ? "si" : "no", fechaCorta(p.creadoEn)]),
        );
      }),
      { loading: "Preparando el archivo…", success: "Inventario descargado", error: (e) => mensajeDe(e) },
    );

  async function publicar(publicadoWeb: boolean) {
    const lista = [...marcadas.values()].filter((p) => p.estadoVenta !== "VENDIDO" && p.publicadoWeb !== publicadoWeb);
    try {
      for (let i = 0; i < lista.length; i += 6) await Promise.all(lista.slice(i, i + 6).map((p) => api(`/panel/prendas/${p.id}`, "PUT", { publicadoWeb })));
      if (!lista.length) toast.info("No había nada que cambiar");
      else if (!publicadoWeb) toast.success(`${cuantas(lista.length, "prenda quitada", "prendas quitadas")} de la web`);
      else toast.success(cuantas(lista.length, "prenda publicada", "prendas publicadas"), { action: { label: "Ver mi página", onClick: () => window.open(`/tiendas/${perfil.empresa?.enlace}`, "_blank", "noreferrer") } });
      setMarcadas(new Map());
    } catch (e) {
      toast.error(mensajeDe(e));
    }
    refrescarPanel();
  }

  const selectores = (
    <>
      <Selector etiqueta="Tipo" etiquetaOculta value={f.tipo} alCambiar={(tipo) => cambiar({ tipo })} opciones={[{ valor: "", texto: "Todos los tipos" }, ...(opciones?.tipos ?? (f.tipo ? [f.tipo] : [])).map((t) => ({ valor: t, texto: t }))]} />
      <Selector etiqueta="Condición" etiquetaOculta value={f.estado} alCambiar={(estado) => cambiar({ estado })} opciones={[{ valor: "", texto: "Toda condición" }, ...Object.entries(NOMBRE_CONDICION).map(([valor, texto]) => ({ valor, texto }))]} />
      {tieneWeb && <Selector etiqueta="Tienda web" etiquetaOculta value={f.publicada} alCambiar={(publicada) => cambiar({ publicada })} opciones={[{ valor: "", texto: "En la web o no" }, { valor: "si", texto: "En la web" }, { valor: "no", texto: "Fuera de la web" }]} />}
      <Selector etiqueta="Orden" etiquetaOculta value={f.orden} alCambiar={(orden) => cambiar({ orden })} opciones={ORDENES} />
    </>
  );
  const lista = (valores: string[] | undefined, elegido: string) => (valores ?? (elegido ? [elegido] : [])).map((valor) => ({ valor, texto: valor }));
  const masSelectores = (
    <>
      <Selector etiqueta="Talla" etiquetaOculta value={f.talla} alCambiar={(talla) => cambiar({ talla })} opciones={[{ valor: "", texto: "Todas las tallas" }, ...lista(opciones?.tallas, f.talla)]} />
      <Selector etiqueta="Color" etiquetaOculta value={f.color} alCambiar={(color) => cambiar({ color })} opciones={[{ valor: "", texto: "Todos los colores" }, ...lista(Object.keys(COLORES), f.color)]} />
      <Selector etiqueta="Para quién" etiquetaOculta value={f.para} alCambiar={(para) => cambiar({ para })} opciones={[{ valor: "", texto: "Para todos" }, ...Object.entries(NOMBRE_PARA).map(([valor, texto]) => ({ valor, texto }))]} />
      <Selector etiqueta="Marca" etiquetaOculta value={f.marca} alCambiar={(marca) => cambiar({ marca })} opciones={[{ valor: "", texto: "Todas las marcas" }, ...lista(opciones?.marcas, f.marca)]} />
    </>
  );

  return (
    <Pagina
      titulo="Inventario"
      acciones={
        <>
          <Menu etiqueta="Importar y exportar" claseBoton={claseBoton({}, true)} boton={<DotsThreeIcon size={24} weight="bold" aria-hidden />} className="w-64">
            {puedeAdministrar && alDia && <><Opcion icono={<UploadSimpleIcon size={18} aria-hidden />} onClick={() => setImportando(true)}>Importar CSV o XML</Opcion><SeparadorMenu /></>}
            <Opcion icono={<FileCsvIcon size={18} aria-hidden />} onClick={() => exportar("csv")}>Descargar CSV</Opcion>
            <Opcion icono={<FilePdfIcon size={18} aria-hidden />} onClick={() => exportar("pdf")}>Descargar PDF</Opcion>
          </Menu>
          {puedeEditar && <Boton variante="primario" icono={<PlusIcon size={18} weight="bold" aria-hidden />} onClick={() => abrirForm(null)}>Agregar prenda</Boton>}
        </>
      }
    >
      <div className="mb-4 space-y-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
          <Segmentado
            etiqueta="Mostrar" etiquetaOculta className="w-max" valor={f.estadoVenta} alCambiar={(estadoVenta) => cambiar({ estadoVenta })}
            opciones={PESTANAS.map((p) => {
              const n = data && (p.valor === "TODAS" ? data.conteos.DISPONIBLE + data.conteos.RESERVADO + data.conteos.VENDIDO : data.conteos[p.valor as EstadoVenta]);
              return { valor: p.valor, texto: <>{p.texto}{n !== undefined && <span className="font-normal tabular-nums opacity-80">{numero(n)}</span>}</> };
            })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Buscador etiqueta="Buscar en el inventario" className="min-w-0 flex-1 md:min-w-64" valor={f.buscar} alBuscar={(buscar) => cambiar({ buscar })} alEnviar={(t) => void porCodigo(t)} placeholder="Código, prenda o color" />
          <BotonIcono etiqueta="Escanear un código" variante="secundario" aria-pressed={camara} onClick={() => setCamara(!camara)}><BarcodeIcon size={20} aria-hidden /></BotonIcono>
          <BotonIcono etiqueta="Filtros" variante="secundario" aria-expanded={conFiltros} className="md:hidden" onClick={() => setConFiltros(!conFiltros)}><FunnelSimpleIcon size={20} weight={filtrando ? "fill" : "regular"} aria-hidden /></BotonIcono>
          <div className={unir("w-full grid-cols-2 gap-2 md:flex md:w-auto", conFiltros ? "grid" : "hidden")}>{selectores}</div>
          <BotonIcono etiqueta={conFiltros ? "Menos filtros" : "Más filtros: talla, color, para quién y marca"} variante="secundario" aria-expanded={conFiltros || conMas} className="max-md:hidden" onClick={() => setConFiltros(!conFiltros)}><FunnelSimpleIcon size={20} weight={conMas ? "fill" : "regular"} aria-hidden /></BotonIcono>
          <div className={unir("w-full grid-cols-2 gap-2 md:grid-cols-4", conFiltros ? "grid" : conMas ? "hidden md:grid" : "hidden")}>{masSelectores}</div>
        </div>
        {camara && <div className="max-w-xl"><Camara alLeer={(t) => void porCodigo(t)} alCerrar={() => setCamara(false)} /></div>}
        {filtrando && data && (
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-tinta-2">
            {cuantas(data.total, "prenda")} con estos filtros
            <button type="button" className="enlace font-semibold" onClick={() => { const { estadoVenta, orden } = f; limpiar(); cambiar({ estadoVenta, orden }); }}>Quitar filtros</button>
          </p>
        )}
      </div>

      <div className={unir("panel overflow-clip transition-opacity duration-200", isValidating && data && "opacity-80")}>
        {error && !data ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : !data ? <Huesos filas={9} /> : data.items.length === 0 ? (
          <Vacio
            icono={<CoatHangerIcon size={44} aria-hidden />} titulo={filtrando ? "Ninguna prenda coincide" : f.estadoVenta === "RESERVADO" ? "No hay prendas reservadas" : f.estadoVenta === "VENDIDO" ? "Todavía no se vendió ninguna" : "Tu inventario está vacío"}
            accion={filtrando ? <Boton onClick={limpiar}>Quitar filtros</Boton> : puedeEditar && f.estadoVenta !== "VENDIDO" && f.estadoVenta !== "RESERVADO" ? <><Boton variante="primario" onClick={() => abrirForm(null)}>Agregar prenda</Boton>{puedeAdministrar && <Boton onClick={() => setImportando(true)}>Importar un archivo</Boton>}</> : undefined}
          >
            {filtrando ? "Prueba con otra palabra o revisa las demás pestañas." : f.estadoVenta === "RESERVADO" ? "Abre una prenda y marca Reservada para apartarla." : f.estadoVenta === "VENDIDO" ? "Aparecerán aquí apenas cobres la primera." : puedeEditar ? "Agrega la primera prenda o trae tu lista desde Excel." : "Las prendas que se agreguen aparecerán aquí."}
          </Vacio>
        ) : (
          <>
            <table className="tabla table-fixed">
              <thead>
                <tr>
                  <th scope="col" className="w-13">
                    <label className="-my-2.5 -mr-3 -ml-5 flex h-11 cursor-pointer items-center pl-5">
                      <input ref={(casilla) => { if (casilla) casilla.indeterminate = algunaMarcada && !todasMarcadas; }} type="checkbox" aria-label="Marcar todas las de esta página" checked={todasMarcadas} onChange={(e) => marcar(data.items, e.target.checked)} className="casilla" />
                    </label>
                  </th>
                  <th scope="col">Prenda</th>
                  <th scope="col" className="w-24 max-md:hidden">Talla</th>
                  <th scope="col" className="w-32 max-lg:hidden">Condición</th>
                  {f.estadoVenta === "TODAS" && <th scope="col" className="w-36 max-md:hidden">Estado</th>}
                  {conSucursal && <th scope="col" className="w-44 max-lg:hidden">Sucursal</th>}
                  {tieneWeb && f.estadoVenta !== "VENDIDO" && <th scope="col" className="w-20 text-center! max-sm:hidden">Web</th>}
                  <th scope="col" className="num w-28 sm:w-36">Precio</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} data-abre data-elegida={ficha?.id === p.id ? "" : undefined} onClick={() => setFicha(p)} className={p.id === recien ? "animate-[destello_2200ms_ease-out]" : undefined}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <label className="-my-2 -mr-3 -ml-5 flex h-15 cursor-pointer items-center pl-5"><input type="checkbox" aria-label={`Marcar ${p.codigo}`} checked={marcadas.has(p.id)} onChange={(e) => marcar([p], e.target.checked)} className="casilla" /></label>
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        <Miniatura prenda={p} className="size-11" />
                        <div className="min-w-0">
                          <button type="button" className="block max-w-full truncate text-base font-semibold">{nombrePrenda(p)}</button>
                          <span className="block truncate text-tinta-2">{p.codigo}<span className="md:hidden">{p.talla && `, ${p.talla}`}</span>{p.color && <span className="max-md:hidden">, {p.color.toLowerCase()}</span>}</span>
                        </div>
                      </div>
                    </td>
                    <td className="truncate max-md:hidden">{p.talla}</td>
                    <td className="max-lg:hidden">{NOMBRE_CONDICION[p.estado]}</td>
                    {f.estadoVenta === "TODAS" && <td className="max-md:hidden"><InsigniaVenta estado={p.estadoVenta} /></td>}
                    {conSucursal && <td className="truncate max-lg:hidden">{p.sucursal.nombre}</td>}
                    {tieneWeb && f.estadoVenta !== "VENDIDO" && <td className="max-sm:hidden">{p.publicadoWeb && <GlobeSimpleIcon size={20} className="mx-auto text-info" aria-label="Publicada en la web" />}</td>}
                    <td className="num">
                      <span className="block text-base font-semibold">{bs(precioFinal(p))}</span>
                      {!!p.rebaja && <s className="block text-tinta-2">{bs(p.precio)}</s>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Paginacion pagina={data.pagina} porPagina={data.porPagina} total={data.total} alCambiar={(n) => { cambiar({ pagina: String(n) }); window.scrollTo({ top: 0 }); }} />
          </>
        )}
      </div>

      {marcadas.size > 0 && (
        <div data-sobre-barra data-flotante role="region" aria-label="Prendas marcadas" className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto flex max-w-2xl animate-[asomar_260ms_var(--resorte)] items-center gap-1 overflow-x-auto rounded-panel bg-barra p-2 text-barra-tinta shadow-flotante lg:bottom-5 lg:left-60">
          <BotonIcono etiqueta="Desmarcar todas" variante="barra" onClick={() => setMarcadas(new Map())}><XIcon size={18} aria-hidden /></BotonIcono>
          <p className="mr-auto shrink-0 pr-3 font-semibold tabular-nums">{cuantas(marcadas.size, "marcada")}</p>
          <Boton variante="barra" icono={<PrinterIcon size={18} aria-hidden />} onClick={() => setEtiquetas([...marcadas.values()])}>Etiquetas</Boton>
          {tieneWeb && puedeEditar && (
            <>
              <Boton variante="barra" icono={<GlobeSimpleIcon size={18} aria-hidden />} onClick={() => void publicar(true)}>Publicar</Boton>
              <Boton variante="barra" onClick={() => void publicar(false)}>Quitar de la web</Boton>
            </>
          )}
        </div>
      )}

      <FichaPrenda prenda={ficha} alCerrar={() => setFicha(null)} alCambiar={setFicha} alEditar={(p) => abrirForm(p)} alImprimir={(p) => setEtiquetas([p])} />
      <FormularioPrenda key={form.n} abierto={form.abierto} prenda={form.prenda} codigoInicial={form.codigo} alCerrar={() => setForm({ ...form, abierto: false })} alGuardar={(p) => setRecien(p.id)} />
      <ImportarPrendas abierto={importando} alCerrar={() => setImportando(false)} />
      <CajonEtiquetas prendas={etiquetas} alCerrar={() => setEtiquetas([])} />
    </Pagina>
  );
}
