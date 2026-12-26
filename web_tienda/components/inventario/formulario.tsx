"use client";

import { useId, useRef, useState } from "react";
import useSWR from "swr";
import { CameraIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { usePanel } from "@/components/panel/contexto";
import { Miniatura } from "@/components/prenda/foto-prenda";
import { Boton, BotonIcono } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Area, Entrada, Interruptor, Segmentado, Selector, Toques } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { CampoFoto } from "@/components/ui/foto";
import { Camara } from "@/components/vender/camara";
import { api, consulta } from "@/lib/api";
import { aNumero, cuantas, NOMBRE_CONDICION, NOMBRE_PARA, paraCampo, unir } from "@/lib/formato";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import { COLORES, muestraDe } from "@/lib/ropa";
import type { Condicion, ParaQuien, Prenda, TipoCodigo } from "@/lib/tipos";

const TIPOS = ["Blusa", "Pantalón", "Vestido", "Falda", "Short", "Camisa", "Chaqueta", "Sudadera", "Polera"];
const LETRAS = ["XS", "S", "M", "L", "XL", "XXL"];
const NUMEROS = ["28", "30", "32", "34", "36", "38", "40"];
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export interface Opciones { tipos: string[]; marcas: string[]; tallas: string[] }

/** Cada tipo con su dibujo, el mismo que se ve en las listas. El elegido toma el color de la prenda. */
function ElegirTipo({ valor, color, alCambiar, usados, error }: { valor: string; color: string; alCambiar: (tipo: string) => void; usados: string[]; error?: string }) {
  const id = useId();
  const [escribiendo, setEscribiendo] = useState(false);
  const lista = [...usados, ...TIPOS].filter((t, i, todos) => todos.findIndex((x) => igual(x, t)) === i).slice(0, 12);
  const otro = escribiendo || (!!valor && !lista.some((t) => igual(t, valor)));
  const clase = "flex h-10 cursor-pointer items-center gap-2 rounded-control border border-linea pr-3 text-sm font-semibold transition-[background-color,border-color,color] duration-150 select-none hover:border-control has-checked:border-marcado has-checked:bg-marcado has-checked:text-sobre-marcado has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco active:scale-[0.97] tactil:h-11";
  return (
    <fieldset role="radiogroup" tabIndex={-1} aria-invalid={error ? true : undefined} className="outline-none">
      <legend className="mb-1.5 text-sm font-semibold">Tipo de prenda</legend>
      <div className="flex flex-wrap gap-1.5">
        {lista.map((t) => (
          <label key={t} className={unir(clase, "pl-1.5")}>
            <input type="radio" name={id} checked={!otro && igual(t, valor)} onChange={() => { setEscribiendo(false); alCambiar(t); }} className="sr-only" />
            <Miniatura prenda={{ tipo: t, color: igual(t, valor) ? color : null, foto: null }} className="size-7" />{t}
          </label>
        ))}
        <label className={unir(clase, "pl-3")}>
          <input type="radio" name={id} checked={otro} onChange={() => { setEscribiendo(true); alCambiar(""); }} className="sr-only" />Otro
        </label>
      </div>
      {otro && <Entrada etiqueta="Qué tipo de prenda es" etiquetaOculta autoFocus={escribiendo} placeholder="Enterizo, gorra, corbata…" maxLength={40} value={valor} alCambiar={alCambiar} error={error} className="mt-2" />}
      {error && !otro && <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm text-peligro"><WarningCircleIcon size={17} weight="fill" aria-hidden />{error}</p>}
    </fieldset>
  );
}

/** Agregar o editar una prenda. El código se propone solo; se puede escanear el que ya trae la prenda. */
export function FormularioPrenda({ abierto, prenda, codigoInicial, alCerrar, alGuardar }: {
  abierto: boolean;
  /** null si es una prenda nueva. */
  prenda: Prenda | null;
  /** Código que se acaba de escanear y todavía no existe. */
  codigoInicial?: string;
  alCerrar: () => void;
  alGuardar: (p: Prenda) => void;
}) {
  const { esDueno, sucursales, sucursalId, tieneWeb } = usePanel();
  const id = useId();
  const talla = useRef<HTMLInputElement>(null);
  const { enviando, errores, marcar, corregir, enviar } = useEnvio();
  const { data: opciones } = useSWR<Opciones>(abierto ? "/panel/prendas/opciones" : null);
  const [tocado, setTocado] = useState(false);
  const [guardadas, setGuardadas] = useState(0);
  const [camara, setCamara] = useState(false);
  const [codigo, setCodigo] = useState<{ texto: string; tipo: TipoCodigo } | null>(
    prenda ? { texto: prenda.codigo, tipo: prenda.tipoCodigo } : codigoInicial ? { texto: codigoInicial, tipo: "BARRAS" } : null,
  );
  const [c, setC] = useState(() => ({
    tipo: prenda?.tipo ?? "", marca: prenda?.marca ?? "", talla: prenda?.talla ?? "", color: prenda?.color ?? "", para: prenda?.para ?? ("" as ParaQuien | ""), estado: prenda?.estado ?? ("NUEVO" as Condicion),
    precio: paraCampo(prenda?.precio), rebaja: paraCampo(prenda?.rebaja), detalles: prenda?.detalles ?? "",
    sucursalId: prenda?.sucursalId ?? (sucursalId || (sucursales.length === 1 ? sucursales[0].id : "")),
    publicadoWeb: prenda?.publicadoWeb ?? false, foto: prenda?.foto ?? null,
  }));
  const poner = <K extends keyof typeof c>(campo: K, valor: (typeof c)[K]) => {
    setC((a) => ({ ...a, [campo]: valor }));
    setTocado(true);
    corregir(campo, ...(campo === "tipo" ? ["codigo"] : campo === "precio" ? ["rebaja"] : []));
  };
  const ponerCodigo = (texto: string, tipo: TipoCodigo) => { setCodigo({ texto, tipo }); setTocado(true); corregir("codigo"); };

  // El código propuesto depende solo de las tres primeras letras del tipo
  const letras = c.tipo.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3);
  const { data: propuesto, mutate: proponerOtro } = useSWR<{ codigo: string }>(abierto && !codigo && letras.length === 3 ? `/panel/prendas/siguiente-codigo${consulta({ tipo: letras })}` : null, { keepPreviousData: false });
  const textoCodigo = (codigo?.texto ?? propuesto?.codigo ?? "").trim();

  const precio = aNumero(c.precio);
  const rebaja = c.rebaja.trim() ? aNumero(c.rebaja) : null;
  const pideSucursal = esDueno && sucursales.length > 1;
  const chicas = /pantal|short|jean|falda|calza/i.test(c.tipo) ? NUMEROS : LETRAS;

  async function guardar(seguir: boolean) {
    const faltan: Record<string, string> = {};
    if (c.tipo.trim().length < 2) faltan.tipo = "Elige qué tipo de prenda es";
    if (!textoCodigo) faltan.codigo = "Escribe o escanea un código";
    if (!(precio > 0)) faltan.precio = "Escribe el precio";
    if (rebaja !== null && !(rebaja > 0 && rebaja < precio)) faltan.rebaja = "Debe ser menor al precio normal";
    if (pideSucursal && !c.sucursalId) faltan.sucursalId = "Elige una sucursal";
    if (Object.keys(faltan).length) return marcar(faltan);

    const datos = {
      codigo: textoCodigo, tipoCodigo: codigo?.tipo ?? "BARRAS", tipo: c.tipo.trim(), marca: c.marca, talla: c.talla, color: c.color || null, para: c.para || null, detalles: c.detalles, estado: c.estado,
      precio, rebaja, publicadoWeb: c.publicadoWeb, foto: c.foto === (prenda?.foto ?? null) ? undefined : c.foto, sucursalId: esDueno && c.sucursalId ? c.sucursalId : undefined,
    };
    const r = await enviar(() => (prenda ? api<Prenda>(`/panel/prendas/${prenda.id}`, "PUT", datos) : api<Prenda>("/panel/prendas", "POST", datos)));
    if (!r.ok) return;
    refrescarPanel();
    alGuardar(r.valor);
    if (!seguir) {
      toast.success(prenda ? "Cambios guardados" : `${r.valor.codigo} guardada`);
      return alCerrar();
    }
    // La siguiente suele ser la misma prenda en otra talla: solo cambian el código y la talla
    setGuardadas(guardadas + 1);
    setCodigo(null);
    void proponerOtro();
    setC((a) => ({ ...a, talla: "" }));
    setTocado(false);
    talla.current?.focus();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={alCerrar} sinGuardar={tocado && !enviando} ancho="36rem" titulo={prenda ? "Editar prenda" : "Agregar prenda"}
      descripcion={guardadas > 0 && <span role="status">{cuantas(guardadas, "prenda guardada", "prendas guardadas")}. Elige la siguiente talla.</span>}
      pie={
        <>
          {!prenda && <Boton disabled={enviando} onClick={() => void guardar(true)}>Guardar y agregar otra talla</Boton>}
          <Boton type="submit" form={id} variante="primario" cargando={enviando}>{prenda ? "Guardar cambios" : "Guardar prenda"}</Boton>
        </>
      }
    >
      <form id={id} noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(false); }}>
        {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
        <ElegirTipo valor={c.tipo} color={c.color} alCambiar={(t) => poner("tipo", t)} usados={opciones?.tipos ?? []} error={errores.tipo} />

        <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-5">
          <CampoFoto etiqueta="Foto" valor={c.foto} alCambiar={(f) => poner("foto", f)} forma="aspect-[4/5]" />
          <div className="min-w-0 space-y-4">
            <Entrada
              etiqueta="Código" value={codigo?.texto ?? propuesto?.codigo ?? ""} maxLength={60} autoCapitalize="characters" spellCheck={false} error={errores.codigo}
              ayuda={prenda ? undefined : codigo === null ? "Se propone solo. Si la prenda ya trae etiqueta, escanéala." : undefined}
              alCambiar={(t) => ponerCodigo(t, "MANUAL")}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); talla.current?.focus(); } }} // el lector manda Enter al terminar
              despues={<BotonIcono etiqueta="Escanear con la cámara" tamano="chico" aria-pressed={camara} onClick={() => setCamara(!camara)}><CameraIcon size={20} aria-hidden /></BotonIcono>}
            />
            {codigo !== null && !codigo.texto && !prenda && <button type="button" className="enlace -mt-2 block text-sm" onClick={() => setCodigo(null)}>Usar uno generado</button>}
            <Entrada etiqueta="Marca" opcional maxLength={60} list={`${id}-marcas`} value={c.marca} alCambiar={(t) => poner("marca", t)} error={errores.marca} />
            <datalist id={`${id}-marcas`}>{opciones?.marcas.map((m) => <option key={m} value={m} />)}</datalist>
          </div>
        </div>
        {camara && <Camara alCerrar={() => setCamara(false)} alLeer={(t) => { ponerCodigo(t, "BARRAS"); setCamara(false); }} />}

        <div>
          <Entrada ref={talla} etiqueta="Talla" opcional maxLength={20} value={c.talla} alCambiar={(t) => poner("talla", t)} error={errores.talla} />
          <div className="mt-1.5"><Toques etiqueta="Tallas comunes" opciones={chicas.map((t) => ({ valor: t, texto: t }))} valor={c.talla} alElegir={(t) => poner("talla", t)} /></div>
        </div>

        <div role="group" aria-labelledby={`${id}-color`}>
          <p id={`${id}-color`} className="mb-2 text-sm font-semibold">Color <span className="font-normal text-tinta-2">{c.color || "(opcional)"}</span></p>
          <div className="grid w-fit grid-cols-6 gap-2 sm:grid-cols-9">
            {Object.keys(COLORES).map((color) => (
              <button
                key={color} type="button" aria-label={color} title={color} aria-pressed={c.color === color} onClick={() => poner("color", c.color === color ? "" : color)} style={{ background: muestraDe(color) }}
                className="size-8 rounded-full ring-1 ring-control ring-offset-superficie transition-transform duration-150 active:scale-90 aria-pressed:ring-3 aria-pressed:ring-marcado aria-pressed:ring-offset-2 tactil:size-10"
              />
            ))}
          </div>
          {errores.color && <p role="alert" className="mt-1.5 text-sm text-peligro">{errores.color}</p>}
        </div>

        <div>
          <p aria-hidden className="mb-1.5 text-sm font-semibold">Para quién <span className="font-normal text-tinta-2">(opcional)</span></p>
          <Toques etiqueta="Para quién" opciones={(Object.keys(NOMBRE_PARA) as ParaQuien[]).map((valor) => ({ valor, texto: NOMBRE_PARA[valor] }))} valor={c.para} alElegir={(para) => poner("para", para)} />
        </div>

        <Segmentado etiqueta="Condición" valor={c.estado} alCambiar={(e) => poner("estado", e)} opciones={(["NUEVO", "SEMI_NUEVO", "USADO"] as const).map((valor) => ({ valor, texto: NOMBRE_CONDICION[valor] }))} />

        <div className="grid grid-cols-2 gap-4">
          <Entrada etiqueta="Precio" antes="Bs" inputMode="decimal" value={c.precio} alCambiar={(t) => poner("precio", t)} error={errores.precio} />
          <Entrada
            etiqueta="Precio rebajado" opcional antes="Bs" inputMode="decimal" value={c.rebaja} alCambiar={(t) => poner("rebaja", t)} error={errores.rebaja}
            ayuda={rebaja && rebaja < precio ? `${Math.round((1 - rebaja / precio) * 100)} % menos` : undefined}
          />
        </div>
        {pideSucursal && (
          <Selector etiqueta="Sucursal" value={c.sucursalId} alCambiar={(s) => poner("sucursalId", s)} error={errores.sucursalId} opciones={[...(c.sucursalId ? [] : [{ valor: "", texto: "Elige una sucursal" }]), ...sucursales.map((s) => ({ valor: s.id, texto: s.nombre }))]} />
        )}
        <Area etiqueta="Detalles" opcional maxLength={500} placeholder="Tela, medidas, defectos…" value={c.detalles} alCambiar={(t) => poner("detalles", t)} error={errores.detalles} />
        <Interruptor etiqueta="Publicar en la tienda web" ayuda={tieneWeb ? "Cualquiera podrá verla en tu página y en el catálogo mientras esté disponible. El color y para quién es ayudan a encontrarla." : "Tu plan no incluye la tienda web."} disabled={!tieneWeb} activo={c.publicadoWeb} alCambiar={(v) => poner("publicadoWeb", v)} />
      </form>
    </Cajon>
  );
}
