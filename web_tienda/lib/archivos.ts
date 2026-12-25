// Archivos que se descargan: CSV, XML y PDF.

export function descargar(nombre: string, contenido: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Boutique Alameda" → "boutique-alameda" */
export const paraArchivo = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const celda = (v: string | number | null | undefined) => {
  if (typeof v === "number") return String(v).replace(".", ",");
  let t = v ?? "";
  if (/^[=+\-@\t]/.test(t)) t = `'${t}`; // Excel ejecutaría como fórmula un texto que empieza así
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** CSV que Excel en español abre bien: separado por punto y coma, con coma decimal y tildes. */
export function descargarCsv(nombre: string, columnas: string[], filas: (string | number | null | undefined)[][]) {
  descargar(`${nombre}.csv`, "\ufeff" + [columnas, ...filas].map((f) => f.map(celda).join(";")).join("\r\n"), "text/csv;charset=utf-8");
}
