// backend/src/services/tienda.service.ts
//
// Catálogo público. Solo salen prendas disponibles que la tienda publicó, de una empresa con
// el plan al día y que incluya la web, y solo con los datos que puede ver cualquiera.

import { EstadoPrenda, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { empresaAlDia } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';

const empresaConWeb = async () => ({ ...empresaAlDia((await ajustesService.leer()).diasGracia), plan: { accesoWeb: true } }) satisfies Prisma.EmpresaWhereInput;
const publicada = async () => ({
  publicadoWeb: true, estadoVenta: 'DISPONIBLE', empresa: await empresaConWeb(), sucursal: { estado: 'ACTIVO' },
}) satisfies Prisma.PrendaWhereInput;

const TARJETA = {
  id: true, codigo: true, tipo: true, marca: true, talla: true, estado: true, precio: true, rebaja: true, foto: true,
  empresa: { select: { id: true, nombre: true } },
} satisfies Prisma.PrendaSelect;

const FICHA = {
  ...TARJETA, detalles: true, creadoEn: true,
  sucursal: { select: { nombre: true, direccion: true, horarios: true, telefono: true } },
} satisfies Prisma.PrendaSelect;

export const ORDENES_TIENDA = {
  recientes: [{ creadoEn: 'desc' }, { id: 'desc' }],
  precioMenor: [{ precioFinal: 'asc' }, { id: 'asc' }],
  precioMayor: [{ precioFinal: 'desc' }, { id: 'desc' }],
} satisfies Record<string, Prisma.PrendaOrderByWithRelationInput[]>;

const PASOS = [5, 10, 20, 50, 100, 200, 500];

/** Cuántas prendas hay en cada tramo de precio. El último junta también las pocas que cuestan mucho más que el resto. */
async function repartirPrecios(where: Prisma.PrendaWhereInput) {
  const enLaWeb = await publicada();
  const porPrecio = (w: Prisma.PrendaWhereInput) => prisma.prenda.groupBy({ by: ['precioFinal'], where: w, _count: true, orderBy: { precioFinal: 'asc' } });
  const [todas, estas] = await Promise.all([porPrecio(enLaWeb), porPrecio(where)]);
  if (!todas.length) return { paso: PASOS[0], tramos: [] };

  let faltan = todas.reduce((n, g) => n + g._count, 0) * 0.97;
  const comun = todas.find((g) => (faltan -= g._count) <= 0)!.precioFinal;
  const mayor = todas[todas.length - 1].precioFinal;
  const tope = mayor > comun * 1.5 ? comun : mayor;
  const paso = PASOS.find((p) => tope / p <= 60) ?? Math.ceil(tope / 60);
  const tramos = Array<number>(Math.max(Math.ceil(tope / paso), 1)).fill(0);
  for (const g of estas) tramos[Math.min(Math.max(Math.ceil(g.precioFinal / paso), 1), tramos.length) - 1] += g._count;
  return { paso, tramos };
}

export const tiendaService = {
  async prendas(
    f: { buscar?: string; tipo?: string; estado?: EstadoPrenda; empresaId?: string; rebajadas?: boolean; hasta?: number },
    orden: keyof typeof ORDENES_TIENDA, pagina: number, porPagina: number,
  ) {
    const contiene = f.buscar ? { contains: f.buscar, mode: 'insensitive' as const } : undefined;
    const sinPrecio: Prisma.PrendaWhereInput = {
      ...(await publicada()),
      empresaId: f.empresaId,
      tipo: f.tipo ? { equals: f.tipo, mode: 'insensitive' } : undefined,
      estado: f.estado,
      rebaja: f.rebajadas ? { gt: 0 } : undefined,
      OR: contiene ? [{ tipo: contiene }, { marca: contiene }, { detalles: contiene }, { talla: contiene }, { empresa: { nombre: contiene } }] : undefined,
    };
    const where = { ...sinPrecio, precioFinal: f.hasta ? { lte: f.hasta } : undefined };
    const [items, total, precios] = await Promise.all([
      prisma.prenda.findMany({ where, select: TARJETA, orderBy: ORDENES_TIENDA[orden], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.prenda.count({ where }),
      repartirPrecios(sinPrecio),
    ]);
    return { items, total, pagina, porPagina, precios };
  },

  /** Con qué se puede filtrar: los tipos y las tiendas que hoy tienen algo publicado. */
  async filtros() {
    const [enLaWeb, conWeb] = await Promise.all([publicada(), empresaConWeb()]);
    const [tipos, tiendas] = await Promise.all([
      prisma.prenda.groupBy({ by: ['tipo'], where: enLaWeb, _count: true, orderBy: { _count: { tipo: 'desc' } }, take: 20 }),
      prisma.empresa.findMany({ where: { ...conWeb, prendas: { some: enLaWeb } }, select: { id: true, nombre: true }, orderBy: { nombre: 'asc' } }),
    ]);
    return { tipos: tipos.map((t) => ({ nombre: t.tipo, cantidad: t._count })), tiendas };
  },

  async prenda(id: string) {
    const enLaWeb = await publicada();
    const prenda = await prisma.prenda.findFirst({ where: { ...enLaWeb, id }, select: FICHA });
    if (!prenda) throw new ApiError(404, 'Esta prenda ya no está publicada');
    const parecidas = await prisma.prenda.findMany({
      where: { ...enLaWeb, id: { not: id }, OR: [{ tipo: prenda.tipo }, { empresaId: prenda.empresa.id }] },
      select: TARJETA, orderBy: { creadoEn: 'desc' }, take: 4,
    });
    return { ...prenda, parecidas };
  },
};
