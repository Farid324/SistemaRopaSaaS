"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { DownloadSimpleIcon, FileCsvIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { usePanel } from "@/components/panel/contexto";
import { Boton } from "@/components/ui/boton";
import { Cajon } from "@/components/ui/cajon";
import { Interruptor, Selector } from "@/components/ui/campos";
import { Nota } from "@/components/ui/estados";
import { api, consulta, mensajeDe } from "@/lib/api";
import { descargarCsv } from "@/lib/archivos";
import { bs, cuantas, nombrePrenda, numero, unir } from "@/lib/formato";
import { refrescarPanel, useEnvio } from "@/lib/ganchos";
import { type FilaPrenda, interpretar, leerArchivo } from "@/lib/importar";

const COLUMNAS: [string, string][] = [
  ["tipo", "Blusa, Pantalón… Obligatorio."], ["precio", "En bolivianos. Obligatorio."], ["codigo", "Si falta, se puede generar."], ["marca", ""], ["talla", ""],
  ["color", "Rojo, azul marino, estampado…"], ["para", "mujer, hombre, unisex, niña, niño o bebé"],
  ["condicion", "nueva, seminueva o usada"], ["rebaja", "El precio ya rebajado"], ["detalles", ""], ["sucursal", "El nombre, si tienes varias"],
];
interface Resultado { creadas: number; errores: { codigo: string; motivo: string }[] }

/** Pide al sistema el siguiente código de cada tipo y sigue contando desde ahí. */
async function completarCodigos(filas: FilaPrenda[]): Promise<FilaPrenda[]> {
  const usados = new Set(filas.map((f) => f.codigo));
  const siguiente = new Map<string, { prefijo: string; n: number }>();
  const listas: FilaPrenda[] = [];
  for (const f of filas) {
    if (f.codigo) { listas.push(f); continue; }
    const letras = f.tipo.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    if (!siguiente.has(letras)) {
      const { codigo } = await api<{ codigo: string }>(`/panel/prendas/siguiente-codigo${consulta({ tipo: f.tipo })}`);
      siguiente.set(letras, { prefijo: codigo.slice(0, -4), n: Number(codigo.slice(-4)) });
    }
    const s = siguiente.get(letras)!;
    let codigo: string;
    do codigo = `${s.prefijo}${String(s.n++).padStart(4, "0")}`; while (usados.has(codigo));
    usados.add(codigo);
    listas.push({ ...f, codigo });
  }
  return listas;
}

export function ImportarPrendas({ abierto, alCerrar }: { abierto: boolean; alCerrar: () => void }) {
  const { esDueno, sucursales, sucursalId } = usePanel();
  const { enviando, errores, enviar } = useEnvio();
  const [filas, setFilas] = useState<FilaPrenda[] | null>(null);
  const [fallo, setFallo] = useState("");
  const [encima, setEncima] = useState(false);
  const [generar, setGenerar] = useState(true);
  const [destino, setDestino] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const elegida = destino || sucursalId || (sucursales.length === 1 ? sucursales[0].id : "");
  const sinCodigo = filas?.filter((f) => !f.vendida && !f.problema && !f.codigo).length ?? 0;
  const vendidas = filas?.filter((f) => f.vendida).length ?? 0;
  const listas = filas?.filter((f) => !f.vendida && !f.problema && (f.codigo || generar)) ?? [];
  const malas = filas?.map((f, i) => ({ ...f, fila: i + 1 })).filter((f) => !f.vendida && f.problema) ?? [];
  const fuera = [...malas.map((f) => ({ codigo: f.codigo || `Fila ${f.fila}`, motivo: f.problema! })), ...(resultado?.errores ?? [])];
  const avisoVendidas = vendidas > 0 && `${cuantas(vendidas, "prenda ya estaba vendida y no se importa", "prendas ya estaban vendidas y no se importan")}.`;
  const faltaSucursal = esDueno && sucursales.length > 1 && !elegida && listas.some((f) => !f.sucursalId);

  function cargar(texto: string) {
    setFallo("");
    try { setFilas(interpretar(texto, sucursales)); } catch (e) { setFallo(mensajeDe(e)); }
  }
  const deArchivo = (archivo: File | undefined) => archivo && leerArchivo(archivo).then(cargar, (e) => setFallo(mensajeDe(e)));
  const empezar = () => { setFilas(null); setResultado(null); setFallo(""); };
  const cerrar = () => { alCerrar(); setTimeout(empezar, 300); };

  // Ctrl+V con celdas de Excel copiadas
  const alPegar = useEffectEvent((e: ClipboardEvent) => {
    const texto = e.clipboardData?.getData("text") ?? "";
    if (filas || !texto.trim()) return;
    e.preventDefault();
    cargar(texto);
  });
  useEffect(() => {
    if (!abierto) return;
    window.addEventListener("paste", alPegar);
    return () => window.removeEventListener("paste", alPegar);
  }, [abierto]);

  async function importar() {
    const r = await enviar(async () => {
      const prendas = (await completarCodigos(listas)).map((f) => ({ ...f, sucursalId: f.sucursalId ?? (elegida || undefined) }));
      return api<Resultado>("/panel/prendas/importar", "POST", { prendas, sucursalId: elegida || undefined });
    });
    if (!r.ok) return;
    setResultado(r.valor);
    refrescarPanel();
  }

  return (
    <Cajon
      abierto={abierto} alCerrar={cerrar} ancho="44rem" sinGuardar={!!filas && !resultado && !enviando} titulo="Importar prendas"
      pie={
        resultado ? <><Boton onClick={empezar}>Importar otro archivo</Boton><Boton variante="primario" onClick={cerrar}>Listo</Boton></>
        : filas ? <><Boton disabled={enviando} onClick={empezar}>Elegir otro archivo</Boton><Boton variante="primario" cargando={enviando} disabled={!listas.length || faltaSucursal} onClick={() => void importar()}>Importar {cuantas(listas.length, "prenda")}</Boton></>
        : undefined
      }
    >
      {resultado ? (
        <div>
          <p className="text-2xl font-extrabold [font-stretch:112%]">{resultado.creadas === 1 ? "Se importó 1 prenda" : `Se importaron ${numero(resultado.creadas)} prendas`}</p>
          {fuera.length === 0 ? <p className="mt-2 text-tinta-2">Ya aparecen en tu inventario. {avisoVendidas}</p> : (
            <>
              {avisoVendidas && <p className="mt-2 text-tinta-2">{avisoVendidas}</p>}
              <p className="mt-2 mb-4 text-tinta-2">{cuantas(fuera.length, "prenda no entró", "prendas no entraron")}. Corrige estas filas en tu archivo y vuelve a importarlas.</p>
              <table className="tabla">
                <thead><tr><th scope="col">Código</th><th scope="col">Qué pasó</th></tr></thead>
                <tbody>{fuera.map((e, i) => <tr key={i}><td className="font-semibold">{e.codigo}</td><td>{e.motivo}</td></tr>)}</tbody>
              </table>
            </>
          )}
        </div>
      ) : !filas ? (
        <div className="space-y-6">
          <label
            className={unir("relative flex flex-col items-center gap-1.5 rounded-panel border-2 border-dashed px-6 py-12 text-center transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco", encima ? "border-foco bg-info-suave" : "border-control hover:bg-superficie-2")}
            onDragEnter={() => setEncima(true)} onDragLeave={() => setEncima(false)} onDrop={() => setEncima(false)}
          >
            <FileCsvIcon size={36} aria-hidden className="text-tinta-2" />
            <span className="text-lg font-bold">Elige un archivo CSV o XML</span>
            <span className="max-w-[44ch] text-tinta-2">O suéltalo aquí. También puedes copiar las celdas en Excel y pegarlas con Ctrl + V.</span>
            <input type="file" accept=".csv,.txt,.xml,text/csv,text/xml,application/xml" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { void deArchivo(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {fallo && <Nota tono="peligro" icono={<WarningCircleIcon size={18} weight="fill" aria-hidden />}>{fallo}</Nota>}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Columnas que se reconocen</h3>
              <Boton
                tamano="chico" variante="simple" icono={<DownloadSimpleIcon size={16} aria-hidden />}
                onClick={() => descargarCsv("plantilla-prendas", COLUMNAS.map(([c]) => c), [["Blusa", 120, "", "Mi marca", "M", "azul", "mujer", "nueva", "", "Manga corta", ""], ["Pantalón", 180, "PAN-0001", "", "32", "negro", "hombre", "seminueva", 150, "", ""]])}
              >
                Descargar plantilla
              </Boton>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
              {COLUMNAS.map(([c, nota]) => <div key={c} className="contents"><dt className="font-semibold">{c}</dt><dd className="text-tinta-2">{nota}</dd></div>)}
            </dl>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
          {esDueno && sucursales.length > 1 && (
            <Selector
              etiqueta="Sucursal" ayuda="Para las prendas que no digan su sucursal en el archivo." value={elegida} alCambiar={setDestino}
              opciones={[...(elegida ? [] : [{ valor: "", texto: "Elige una sucursal" }]), ...sucursales.map((s) => ({ valor: s.id, texto: s.nombre }))]}
            />
          )}
          {sinCodigo > 0 && <Interruptor etiqueta={`Generar ${cuantas(sinCodigo, "código que falta", "códigos que faltan")}`} ayuda="Si no, esas prendas no se importan." activo={generar} alCambiar={setGenerar} />}
          {avisoVendidas && <Nota>{avisoVendidas}</Nota>}
          {malas.length > 0 && (
            <div>
              <h3 className="mb-1 font-semibold text-peligro">{cuantas(malas.length, "fila no se puede importar", "filas no se pueden importar")}</h3>
              <ul className="max-h-48 overflow-y-auto rounded-control bg-peligro-suave px-3 py-2 text-sm">
                {malas.map((f) => <li key={f.fila} className="flex gap-3 py-0.5"><span className="w-14 shrink-0 tabular-nums">Fila {f.fila}</span><span className="min-w-0"><b>{[f.tipo, f.marca, f.codigo].filter(Boolean).join(" ") || "Vacía"}:</b> {f.problema![0].toLowerCase() + f.problema!.slice(1)}</span></li>)}
              </ul>
            </div>
          )}
          <div className="-mx-5 border-t border-linea sm:-ml-9">
            <table className="tabla sm:[&_:is(th,td):first-child]:pl-9">
              <thead><tr><th scope="col">Prenda</th><th scope="col">Código</th><th scope="col" className="max-sm:hidden">Talla</th><th scope="col" className="num">Precio</th></tr></thead>
              <tbody>
                {listas.slice(0, 100).map((f, i) => (
                  <tr key={i}><td className="font-medium">{nombrePrenda(f)}</td><td className={f.codigo ? "" : "text-tinta-2"}>{f.codigo || "Se genera"}</td><td className="max-sm:hidden">{f.talla}</td><td className="num">{bs(f.rebaja ?? f.precio)}</td></tr>
                ))}
              </tbody>
            </table>
            {listas.length > 100 && <p className="px-5 py-3 text-sm text-tinta-2 sm:pl-9">Y {numero(listas.length - 100)} más.</p>}
          </div>
        </div>
      )}
    </Cajon>
  );
}
