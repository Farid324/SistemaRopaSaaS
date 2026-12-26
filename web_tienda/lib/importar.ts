// Lee prendas de un CSV, de celdas copiadas de Excel o de un XML (también el que exporta una sucursal).

import { aNumero } from "./formato";

export interface FilaPrenda {
  codigo: string;
  tipo: string;
  marca: string;
  talla: string;
  /** Como venga escrito: el servidor lo reconoce y, si no puede, lo deja en los detalles. */
  color: string;
  para: string;
  detalles: string;
  precio: number;
  rebaja: number | null;
  estado: string;
  tipoCodigo: string;
  sucursalId?: string;
  /** Un respaldo trae también lo que ya se vendió. No es un error, pero no vuelve al inventario. */
  vendida: boolean;
  /** Por qué no puede entrar tal como está. */
  problema?: string;
}

/** Nombres de columna que se aceptan para cada dato, sin tildes, espacios ni mayúsculas. */
const NOMBRES = {
  codigo: "codigo code cod sku codigodebarras",
  tipo: "tipo type prenda producto categoria",
  marca: "marca brand",
  talla: "talla talle size",
  color: "color colores tono",
  para: "para paraquien genero sexo publico",
  detalles: "detalles detalle details descripcion description",
  precio: "precio price precionormal preciobs",
  rebaja: "rebaja rebajado preciorebajado oferta preciooferta",
  estado: "condicion estado condition",
  tipoCodigo: "tipocodigo tipodecodigo",
  sucursal: "sucursal sucursalid",
  situacion: "estadoventa situacion",
};
type Dato = keyof typeof NOMBRES;
const DATO_DE = new Map(Object.entries(NOMBRES).flatMap(([dato, nombres]) => nombres.split(" ").map((n) => [n, dato as Dato] as const)));
const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Separa un texto en filas y celdas. Respeta las comillas y lo que haya dentro de ellas. */
function celdas(texto: string): string[][] {
  const primera = texto.split("\n", 1)[0];
  const separador = ["\t", ";", ","].reduce((a, b) => (primera.split(b).length > primera.split(a).length ? b : a));
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let dentro = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (dentro) {
      if (c !== '"') celda += c;
      else if (texto[i + 1] === '"') { celda += '"'; i++; }
      else dentro = false;
    } else if (c === '"' && !celda) dentro = true;
    else if (c === separador || c === "\n") {
      fila.push(celda.trim());
      celda = "";
      if (c === "\n") { filas.push(fila); fila = []; }
    } else celda += c;
  }
  fila.push(celda.trim());
  return [...filas, fila].filter((f) => f.some(Boolean));
}

function deTabla(texto: string): Record<string, string>[] {
  const [titulos, ...filas] = celdas(texto);
  const datos = titulos.map((t) => DATO_DE.get(llano(t)));
  if (!datos.includes("tipo") || !datos.includes("precio")) throw new Error("La primera fila debe tener los nombres de las columnas. Hacen falta al menos tipo y precio.");
  return filas.map((f) => Object.fromEntries(titulos.map((t, i) => [t, f[i] ?? ""])));
}

function deXml(texto: string): Record<string, string>[] {
  const doc = new DOMParser().parseFromString(texto, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("El archivo XML está dañado o incompleto.");
  return [...doc.getElementsByTagName("*")]
    .filter((e) => e.localName.toLowerCase() === "prenda" && e.children.length > 0)
    .map((e) => Object.fromEntries([...e.children].map((c) => [c.localName, c.textContent ?? ""])));
}

/** Convierte el texto en filas listas para revisar. Lanza un error con la explicación si no se entiende. */
export function interpretar(texto: string, sucursales: { id: string; nombre: string }[] = []): FilaPrenda[] {
  const t = texto.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").trim();
  if (!t) throw new Error("El archivo está vacío.");
  const registros = t.startsWith("<") ? deXml(t) : deTabla(t);
  if (!registros.length) throw new Error("No hay prendas en el archivo.");
  if (registros.length > 2000) throw new Error(`El archivo tiene ${registros.length} prendas. Divídelo en partes de hasta 2000.`);

  const vistos = new Set<string>();
  return registros.map((registro) => {
    const v: Partial<Record<Dato, string>> = {};
    for (const [titulo, valor] of Object.entries(registro)) {
      const dato = DATO_DE.get(llano(titulo));
      const limpio = valor.trim();
      if (dato && limpio && limpio !== "-") v[dato] ??= limpio; // el XML del sistema escribe "-" en lo que está vacío
    }
    const precio = aNumero(v.precio ?? "");
    const rebaja = aNumero(v.rebaja ?? "") || null;
    const lugar = v.sucursal ? sucursales.find((s) => s.id === v.sucursal || llano(s.nombre) === llano(v.sucursal!)) : undefined;
    const codigo = v.codigo ?? "";
    const problema = !v.tipo || v.tipo.length < 2 ? "Falta el tipo de prenda"
      : !(precio > 0) ? "Falta el precio"
      : rebaja && rebaja >= precio ? "El precio rebajado no es menor al normal"
      : v.sucursal && !lugar && sucursales.length > 1 ? `No tienes una sucursal llamada ${v.sucursal}`
      : codigo && vistos.has(codigo) ? "El código se repite en el archivo"
      : undefined;
    if (codigo) vistos.add(codigo);
    return {
      codigo, precio, rebaja, problema, vendida: /^vendid/i.test(v.situacion ?? ""), tipo: v.tipo ?? "", marca: v.marca ?? "", talla: v.talla ?? "", color: v.color ?? "", para: v.para ?? "", detalles: v.detalles ?? "",
      estado: v.estado ?? "NUEVO", tipoCodigo: v.tipoCodigo ?? "MANUAL", sucursalId: lugar?.id,
    };
  });
}

export async function leerArchivo(archivo: File): Promise<string> {
  const datos = await archivo.arrayBuffer();
  const inicio = new Uint8Array(datos.slice(0, 2));
  if (/\.xlsx?$/i.test(archivo.name) || (inicio[0] === 0x50 && inicio[1] === 0x4b)) {
    throw new Error("Eso es un libro de Excel. Guárdalo como CSV, o copia las celdas y pégalas aquí.");
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(datos);
  } catch {
    return new TextDecoder("windows-1252").decode(datos); // así guarda los CSV el Excel de Windows
  }
}
