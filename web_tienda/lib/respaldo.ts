// Respaldo de una sucursal en XML. Es el formato que ya usaba el sistema, así que los archivos
// viejos y los nuevos se pueden volver a importar desde Inventario.

import type { Condicion, EstadoVenta, Metodo, TipoCodigo } from "./tipos";

export interface DatosRespaldo {
  nombre: string;
  prendas: { codigo: string; tipoCodigo: TipoCodigo; marca: string | null; tipo: string; talla: string | null; detalles: string | null; estado: Condicion; precio: number; rebaja: number | null; estadoVenta: EstadoVenta }[];
  ventas: {
    id: string; fecha: string; totalCobrado: number; vendedor: { nombreCompleto: string };
    detallesPrendas: { precioVendido: number; prenda: { codigo: string; tipo: string; marca: string | null } }[];
    metodosDePago: { metodo: Metodo; monto: number }[];
  }[];
}

const limpiar = (v: string | number | null) =>
  String(v === null || v === "" ? "-" : v)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "") // XML no admite estos caracteres
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const etiqueta = (nombre: string, valor: string | number | null) => `<${nombre}>${limpiar(valor)}</${nombre}>`;

export function respaldoXml(d: DatosRespaldo): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<SucursalExport nombre="${limpiar(d.nombre)}" fecha="${new Date().toISOString()}">`,
    "  <Prendas>",
    ...d.prendas.map((p) => `    <Prenda>${etiqueta("Codigo", p.codigo)}${etiqueta("TipoCodigo", p.tipoCodigo)}${etiqueta("Marca", p.marca)}${etiqueta("Tipo", p.tipo)}${etiqueta("Talla", p.talla)}${etiqueta("Detalles", p.detalles)}${etiqueta("Estado", p.estado)}${etiqueta("Precio", p.precio)}${etiqueta("Rebaja", p.rebaja ?? 0)}${etiqueta("EstadoVenta", p.estadoVenta)}</Prenda>`),
    "  </Prendas>",
    "  <Ventas>",
    ...d.ventas.map((v) => [
      `    <Venta>${etiqueta("Fecha", v.fecha)}${etiqueta("TotalCobrado", v.totalCobrado)}${etiqueta("Vendedor", v.vendedor.nombreCompleto)}`,
      `<Prendas>${v.detallesPrendas.map((x) => `<PrendaVendida codigo="${limpiar(x.prenda.codigo)}" tipo="${limpiar(x.prenda.tipo)}" precioVendido="${x.precioVendido}"/>`).join("")}</Prendas>`,
      `<MetodosPago>${v.metodosDePago.map((m) => `<Pago metodo="${m.metodo}" monto="${m.monto}"/>`).join("")}</MetodosPago></Venta>`,
    ].join("")),
    "  </Ventas>",
    "</SucursalExport>",
  ].join("\n");
}
