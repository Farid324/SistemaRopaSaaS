// Documentos PDF. Se importa solo al descargar: jsPDF pesa y casi nunca hace falta.

import type { jsPDF } from "jspdf";
import { paraArchivo } from "./archivos";
import { code128 } from "./code128";
import { bs as conMoneda, cuantas, enMinuscula, fechaCorta, fechaHora, fechaLarga, mediodia, NOMBRE_CONDICION, NOMBRE_ESTADO, NOMBRE_METODO, nombrePrenda, numero, numeroVenta, precioFinal, rebajadoEn, sumaDe } from "./formato";
import type { Prenda, Reporte, Venta } from "./tipos";

const NEGRO = "#000000"; // puro: las impresoras de tinta lo hacen solo con el cartucho negro
const GRIS = "#5c554b";
const CINTA = "#cdbbff";
/** jsPDF mide mal el espacio que no se parte, y los montos quedarían corridos. */
const bs = (n: number) => conMoneda(n).replace("\u00a0", " ");
const TABLA = {
  theme: "plain" as const,
  rowPageBreak: "avoid" as const, // una venta no se parte entre dos páginas
  styles: { fontSize: 9, cellPadding: { vertical: 1.7, horizontal: 1.5 }, textColor: NEGRO, lineColor: "#e0d6c3", lineWidth: { bottom: 0.15 } },
  headStyles: { fontStyle: "bold" as const, textColor: GRIS },
  margin: { left: 14, right: 14, bottom: 18 },
};

/** Encabezado con la cinta impresa a todo el ancho. */
function encabezar(doc: jsPDF, titulo: string, detalle: string) {
  const ancho = doc.internal.pageSize.getWidth();
  doc.setLanguage("es-BO").setProperties({ title: titulo });
  doc.setFillColor(CINTA).rect(0, 0, ancho, 9, "F");
  doc.setDrawColor(NEGRO).setLineWidth(0.25);
  for (let mm = 0; mm <= ancho; mm++) doc.line(mm, 9, mm, 9 - (mm % 10 === 0 ? 5 : mm % 5 === 0 ? 3.4 : 2));
  doc.setTextColor(NEGRO).setFont("helvetica", "bold").setFontSize(18).text(titulo, 14, 23);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(GRIS).text(detalle, 14, 29.5);
}

function numerar(doc: jsPDF) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i).setFont("helvetica", "normal").setFontSize(8).setTextColor(GRIS);
    doc.text(`Página ${i} de ${total}`, doc.internal.pageSize.getWidth() - 14, doc.internal.pageSize.getHeight() - 8, { align: "right" });
  }
}

/** Con rebaja, cada prenda va en su renglón y debajo lo que se le bajó. */
const prendasDe = (v: Venta) =>
  v.detallesPrendas
    .map((d) => `${nombrePrenda(d.prenda)} (${d.prenda.codigo})${d.rebaja > 0 ? `\n   -${bs(d.rebaja)}${d.motivoRebaja ? `, ${enMinuscula(d.motivoRebaja)}` : ""}` : ""}`)
    .join(rebajadoEn(v) ? "\n" : ", ");
const pagosDe = (v: Venta) => (v.metodosDePago.length === 1 ? NOMBRE_METODO[v.metodosDePago[0].metodo] : v.metodosDePago.map((m) => `${NOMBRE_METODO[m.metodo]} ${bs(m.monto)}`).join("\n"));

/** "Del 1 al 25 dic 2026", "Todo el historial"… */
export function nombrePeriodo(desde: string | null, hasta: string | null): string {
  const dia = (d: string) => fechaCorta(`${d}T12:00:00-04:00`);
  if (!desde && !hasta) return "Todo el historial";
  if (desde === hasta) return fechaLarga(`${desde}T12:00:00-04:00`);
  if (!desde) return `Hasta el ${dia(hasta!)}`;
  return hasta ? `Del ${dia(desde)} al ${dia(hasta)}` : `Desde el ${dia(desde)}`;
}

export async function pdfReporte(r: Reporte) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF();
  const periodo = nombrePeriodo(r.desde, r.hasta);
  encabezar(doc, `Ventas de ${r.persona ?? r.empresa}`, [r.persona && r.empresa, r.persona ? periodo.charAt(0).toLowerCase() + periodo.slice(1) : periodo, r.sucursal ?? "todas las sucursales"].filter(Boolean).join(", "));

  const siguiente = (separa = 8) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + separa;
  /** Unas pocas cifras en grande, con su nombre encima. */
  const cifras = (pares: [string, string][], startY: number) =>
    autoTable(doc, {
      ...TABLA, startY, head: [pares.map(([nombre]) => nombre)], body: [pares.map(([, valor]) => valor)],
      styles: { ...TABLA.styles, fontSize: 11, fontStyle: "bold" }, headStyles: { fontSize: 9, fontStyle: "normal", textColor: GRIS },
    });
  cifras([["Ingresos", bs(r.resumen.ingresos)], ["Ventas", numero(r.resumen.transacciones)], ["Prendas", numero(r.resumen.prendas)], ...(["EFECTIVO", "QR", "TARJETA"] as const).map((m): [string, string] => [NOMBRE_METODO[m], bs(r.resumen.porMetodo[m])])], 36);

  const gastado = sumaDe((r.gastos ?? []).map((g) => g.monto));
  const otras: [string, string][] = [
    ...r.resumen.porSucursal.filter((_, i, todas) => todas.length > 1 && i < 4).map((s): [string, string] => [s.sucursal, bs(s.ingresos)]),
    ...(r.resumen.rebajado ? [["Rebajado al vender", bs(r.resumen.rebajado)] as [string, string]] : []),
    ...(gastado ? [["Gastos", bs(gastado)], ["Efectivo menos gastos", bs(sumaDe([r.resumen.porMetodo.EFECTIVO, -gastado]))]] as [string, string][] : []),
  ];
  if (otras.length) cifras(otras, siguiente(3));

  if (r.ventas.length) {
    autoTable(doc, {
      ...TABLA, startY: siguiente(),
      head: [["N.º", "Fecha", "Prendas", "Atendió", ...(r.sucursal ? [] : ["Sucursal"]), "Pago", "Total"]],
      body: r.ventas.map((v) => [numeroVenta(v.id), fechaHora(v.fecha), prendasDe(v), v.vendedor.nombreCompleto, ...(r.sucursal ? [] : [v.sucursal.nombre]), pagosDe(v), bs(v.totalCobrado)]),
      columnStyles: { 1: { cellWidth: 24 }, [r.sucursal ? 4 : 5]: { cellWidth: 29 }, [r.sucursal ? 5 : 6]: { halign: "right", cellWidth: 20 } },
      didParseCell: (c) => { if (c.section === "head" && c.column.index === (r.sucursal ? 5 : 6)) c.cell.styles.halign = "right"; },
    });
  } else {
    doc.setTextColor(NEGRO).text("No hubo ventas en este periodo.", 14, siguiente() + 4);
  }
  let y = r.ventas.length ? siguiente() : siguiente() + 10;
  if (r.gastos?.length) {
    autoTable(doc, {
      ...TABLA, startY: y,
      head: [["Gasto", "Fecha", "Anotó", ...(r.sucursal ? [] : ["Sucursal"]), "Factura o recibo", "Monto"]],
      body: r.gastos.map((g) => [g.motivo, fechaCorta(mediodia(g.dia)), g.usuario.nombreCompleto, ...(r.sucursal ? [] : [g.sucursal.nombre]), g.factura ?? "", bs(g.monto)]),
      columnStyles: { 1: { cellWidth: 24 }, [r.sucursal ? 4 : 5]: { halign: "right", cellWidth: 20 } },
      didParseCell: (c) => { if (c.section === "head" && c.column.index === (r.sucursal ? 4 : 5)) c.cell.styles.halign = "right"; },
    });
    y = siguiente();
  }
  const inv = r.inventario;
  autoTable(doc, {
    ...TABLA, startY: y,
    head: [["Inventario hoy", ...(["DISPONIBLE", "RESERVADO", "VENDIDO"] as const).map((e) => `${NOMBRE_ESTADO[e]}s`)]],
    body: [["Prendas", numero(inv.DISPONIBLE), numero(inv.RESERVADO), numero(inv.VENDIDO)]],
  });
  numerar(doc);
  doc.save(`ventas-${paraArchivo(r.persona ?? r.empresa)}-${r.desde ?? "inicio"}-a-${r.hasta ?? "hoy"}.pdf`);
}

export async function pdfInventario(prendas: Prenda[], tienda: string, detalle: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF();
  encabezar(doc, `Inventario de ${tienda}`, `${cuantas(prendas.length, "prenda")}, ${detalle}, ${fechaCorta(new Date().toISOString())}`);
  autoTable(doc, {
    ...TABLA, startY: 36,
    head: [["Código", "Prenda", "Talla", "Condición", "Estado", "Sucursal", "Precio"]],
    body: prendas.map((p) => [p.codigo, nombrePrenda(p), p.talla ?? "", NOMBRE_CONDICION[p.estado], NOMBRE_ESTADO[p.estadoVenta], p.sucursal.nombre, bs(precioFinal(p))]),
    columnStyles: { 6: { halign: "right" } },
    didParseCell: (c) => { if (c.section === "head" && c.column.index === 6) c.cell.styles.halign = "right"; },
  });
  numerar(doc);
  doc.save(`inventario-${paraArchivo(tienda)}.pdf`);
}

/** Nota de venta en papel de 80 mm, tan larga como haga falta. */
export async function pdfVenta(v: Venta, tienda: string) {
  const { jsPDF } = await import("jspdf");
  const alto = 92 + v.detallesPrendas.length * 10 + v.metodosDePago.length * 5;
  const doc = new jsPDF({ unit: "mm", format: [80, alto] });
  const [izq, der, medio] = [6, 74, 40];
  let y = 12;
  const texto = (t: string, x: number, align: "left" | "center" | "right" = "left", tamano = 9, estilo = "normal") => doc.setFont("helvetica", estilo).setFontSize(tamano).text(t, x, y, { align, maxWidth: 66 });
  const fila = (a: string, b: string, estilo = "normal", tamano = 9) => { texto(a, izq, "left", tamano, estilo); texto(b, der, "right", tamano, estilo); y += tamano * 0.5; };
  const raya = () => { doc.setLineDashPattern([1, 1], 0).setLineWidth(0.2).line(izq, y - 2, der, y - 2); y += 3; };

  doc.setLanguage("es-BO").setProperties({ title: `Nota de venta ${numeroVenta(v.id)}` });
  doc.setTextColor(NEGRO).setDrawColor(NEGRO);
  texto(tienda, medio, "center", 13, "bold"); y += 5.5;
  texto(v.sucursal.nombre, medio, "center"); y += 4;
  if (v.sucursal.direccion) { texto(v.sucursal.direccion, medio, "center", 8); y += 4; }
  y += 3; raya();
  fila("Nota de venta", numeroVenta(v.id), "bold");
  fila("Fecha", fechaHora(v.fecha));
  fila("Atendió", v.vendedor.nombreCompleto.slice(0, 26));
  y += 1; raya();
  for (const d of v.detallesPrendas) {
    fila(nombrePrenda(d.prenda).slice(0, 28), bs(d.precioVendido), "bold");
    texto([d.prenda.codigo, d.prenda.talla && `talla ${d.prenda.talla}`].filter(Boolean).join(", "), izq, "left", 8); y += 5.5;
  }
  raya();
  fila("Total", bs(v.totalCobrado), "bold", 13);
  for (const m of v.metodosDePago) fila(NOMBRE_METODO[m.metodo], bs(m.monto));
  y += 3;
  const anchos = code128(numeroVenta(v.id))!;
  const modulo = 44 / anchos.reduce((s, a) => s + a, 0);
  let x = medio - 22;
  doc.setFillColor(NEGRO);
  anchos.forEach((a, i) => { if (i % 2 === 0) doc.rect(x, y, a * modulo, 10, "F"); x += a * modulo; });
  y += 15;
  texto("Gracias por tu compra", medio, "center"); y += 4;
  texto("Este documento no es una factura", medio, "center", 7);
  doc.save(`nota-de-venta-${numeroVenta(v.id)}.pdf`);
}
