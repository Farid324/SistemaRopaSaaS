// backend/src/services/tienda.service.ts
//
// Catálogo público. Solo salen prendas disponibles que la tienda publicó, de una empresa con
// el plan al día y que incluya la web, y solo con los datos que puede ver cualquiera.

import type { Cobro, EstadoPrenda, ParaQuien, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { clave, COLORES, conPalabras, palabrasDe, simple, tieneTodas } from '../shared/ropa';
import { empresaAlDia } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';

const empresaConWeb = async () => ({ ...empresaAlDia((await ajustesService.leer()).diasGracia), plan: { accesoWeb: true } }) satisfies Prisma.EmpresaWhereInput;
const publicada = async () => ({
  publicadoWeb: true, estadoVenta: 'DISPONIBLE', empresa: await empresaConWeb(), sucursal: { estado: 'ACTIVO' },
}) satisfies Prisma.PrendaWhereInput;

const TARJETA = {
  id: true, codigo: true, tipo: true, marca: true, talla: true, color: true, estado: true, precio: true, rebaja: true, foto: true,
  empresa: { select: { nombre: true, enlace: true } },
} satisfies Prisma.PrendaSelect;

const FICHA = {
  ...TARJETA, para: true, detalles: true, creadoEn: true,
  sucursal: { select: { nombre: true, ciudad: true, direccion: true, horarios: true, telefono: true } },
} satisfies Prisma.PrendaSelect;

export const ORDENES_TIENDA = {
  recientes: [{ creadoEn: 'desc' }, { id: 'desc' }],
  precioMenor: [{ precioFinal: 'asc' }, { id: 'asc' }],
  precioMayor: [{ precioFinal: 'desc' }, { id: 'desc' }],
} satisfies Record<string, Prisma.PrendaOrderByWithRelationInput[]>;

// ═══════════════════ Con qué se filtra ═══════════════════

/** De cada una se pueden elegir varias opciones a la vez. */
export interface FiltrosTienda {
  para: ParaQuien[];
  tipo: string[];
  talla: string[];
  color: string[];
  marca: string[];
  estado: EstadoPrenda[];
  ciudad: string[];
  tienda: string[];
  buscar?: string;
  rebajadas?: boolean;
  desde?: number;
  hasta?: number;
}
/** En qué columna se cuenta cada una. La ciudad sale de la sucursal. */
const COLUMNAS = { para: 'para', tipo: 'tipo', talla: 'talla', color: 'color', marca: 'marca', estado: 'estado', ciudad: 'sucursalId', tienda: 'empresaId' } as const;
type Filtro = keyof typeof COLUMNAS;
const FILTROS = Object.keys(COLUMNAS) as Filtro[];
/** Lo que cada tienda escribe a su manera: "Pantalón" y "pantalones" se juntan. */
const A_MANO = ['tipo', 'talla', 'marca'] as const;

interface Opcion { valor: string; nombre?: string; cantidad: number }
interface Lugar { id: string; ciudad: string | null; empresaId: string; empresa: { nombre: string; enlace: string | null } }

/** Las sucursales que pueden tener algo publicado, con su ciudad y su tienda. */
const lugares = async (): Promise<Lugar[]> =>
  prisma.sucursal.findMany({
    where: { estado: 'ACTIVO', empresa: await empresaConWeb() },
    select: { id: true, ciudad: true, empresaId: true, empresa: { select: { nombre: true, enlace: true } } },
  });

async function contar(columna: (typeof COLUMNAS)[Filtro], where: Prisma.PrendaWhereInput): Promise<{ valor: string | null; cantidad: number }[]> {
  const grupos = await prisma.prenda.groupBy({ by: [columna], where, _count: true });
  return grupos.map((g) => ({ valor: g[columna], cantidad: g._count }));
}

/** Suma lo que es lo mismo escrito distinto, o la misma ciudad en dos sucursales. Queda escrito como lo usa la mayoría. */
function juntar(grupos: { valor: string | null; cantidad: number }[], igualar = clave) {
  const juntos = new Map<string, Opcion>();
  for (const { valor, cantidad } of [...grupos].sort((a, b) => b.cantidad - a.cantidad)) {
    if (!valor) continue;
    const ya = juntos.get(igualar(valor));
    if (ya) ya.cantidad += cantidad;
    else juntos.set(igualar(valor), { valor, cantidad });
  }
  return [...juntos.values()].sort((a, b) => b.cantidad - a.cantidad || a.valor.localeCompare(b.valor, 'es'));
}

/** XS, S, M, L, XL; después 28, 30, 32; después lo demás. */
const LETRAS = /^(\d?)(X*)(S|M|L)$/i;
function lugarDeTalla(t: string) {
  const [, n, x, letra] = LETRAS.exec(t) ?? [];
  if (letra) return { S: -10, M: 0, L: 10 }[letra.toUpperCase()]! + (letra.toUpperCase() === 'S' ? -1 : 1) * (Number(n) || x.length);
  return /^\d/.test(t) ? 1000 + parseFloat(t.replace(',', '.')) : 100000;
}

const ORDEN_FIJO: Partial<Record<Filtro, string[]>> = {
  para: ['MUJER', 'HOMBRE', 'NINA', 'NINO', 'BEBE'], color: Object.keys(COLORES), estado: ['NUEVO', 'SEMI_NUEVO', 'USADO'],
};

function opcionesDe(filtro: Filtro, grupos: { valor: string | null; cantidad: number }[], sitios: Lugar[]): Opcion[] {
  if (filtro === 'ciudad') {
    const ciudad = new Map(sitios.map((s) => [s.id, s.ciudad]));
    return juntar(grupos.map((g) => ({ ...g, valor: ciudad.get(g.valor!) ?? null })), simple);
  }
  if (filtro === 'tienda') {
    const tienda = new Map(sitios.map((s) => [s.empresaId, s.empresa]));
    return grupos.flatMap(({ valor, cantidad }) => {
      const t = tienda.get(valor!);
      return t?.enlace ? [{ valor: t.enlace, nombre: t.nombre, cantidad }] : [];
    }).sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, 'es'));
  }
  if (filtro === 'para') {
    const de = (v: string) => grupos.find((g) => g.valor === v)?.cantidad ?? 0;
    return ORDEN_FIJO.para!.map((v) => ({ valor: v, cantidad: de(v) + (v === 'MUJER' || v === 'HOMBRE' ? de('UNISEX') : 0) })).filter((o) => o.cantidad);
  }
  const opciones = juntar(grupos);
  const orden = ORDEN_FIJO[filtro];
  if (orden) return opciones.sort((a, b) => orden.indexOf(a.valor) - orden.indexOf(b.valor));
  return filtro === 'talla' ? opciones.sort((a, b) => lugarDeTalla(a.valor) - lugarDeTalla(b.valor) || a.valor.localeCompare(b.valor, 'es')) : opciones;
}

/** La condición de cada filtro por separado: para contar las opciones de uno se aplican todos los demás. */
async function condicionesDe(f: FiltrosTienda, enLaWeb: Prisma.PrendaWhereInput, sitios: Lugar[]) {
  const c: Partial<Record<Filtro, Prisma.PrendaWhereInput>> = {};
  if (f.para.length) c.para = { para: { in: f.para.some((p) => p === 'MUJER' || p === 'HOMBRE') ? [...f.para, 'UNISEX'] : f.para } };
  if (f.color.length) c.color = { color: { in: f.color } };
  if (f.estado.length) c.estado = { estado: { in: f.estado } };
  if (f.ciudad.length) {
    const elegidas = f.ciudad.map(simple);
    c.ciudad = { sucursalId: { in: sitios.filter((s) => s.ciudad && elegidas.includes(simple(s.ciudad))).map((s) => s.id) } };
  }
  if (f.tienda.length) c.tienda = { empresaId: { in: [...new Set(sitios.filter((s) => s.empresa.enlace && f.tienda.includes(s.empresa.enlace)).map((s) => s.empresaId))] } };
  await Promise.all(A_MANO.filter((k) => f[k].length).map(async (k) => {
    const elegidas = f[k].map(clave);
    c[k] = { [k]: { in: (await contar(k, enLaWeb)).flatMap(({ valor }) => (valor && elegidas.includes(clave(valor)) ? [valor] : [])) } };
  }));
  return c;
}

// ═══════════════════ Precios ═══════════════════

const PASOS = [5, 10, 20, 50, 100, 200, 500];

/** Cuántas prendas hay en cada tramo de precio. El último junta también las pocas que cuestan mucho más que el resto. */
async function repartirPrecios(enLaWeb: Prisma.PrendaWhereInput, where: Prisma.PrendaWhereInput) {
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

// ═══════════════════ Tiendas ═══════════════════

/** Cada tienda una sola vez, con las ciudades donde está. */
function tiendasDe(sitios: Lugar[]) {
  const tiendas = new Map<string, { id: string; nombre: string; enlace: string; ciudades: string[]; sucursales: number }>();
  for (const { empresaId: id, empresa, ciudad } of sitios) {
    if (!empresa.enlace) continue;
    const t = tiendas.get(id) ?? { id, nombre: empresa.nombre, enlace: empresa.enlace, ciudades: [], sucursales: 0 };
    t.sucursales++;
    if (ciudad && !t.ciudades.includes(ciudad)) t.ciudades.push(ciudad);
    tiendas.set(id, t);
  }
  return [...tiendas.values()];
}

export const tiendaService = {
  async prendas(f: FiltrosTienda, orden: keyof typeof ORDENES_TIENDA, pagina: number, porPagina: number) {
    const [enLaWeb, sitios] = await Promise.all([publicada(), lugares()]);
    const palabras = palabrasDe(f.buscar);
    const condiciones = await condicionesDe(f, enLaWeb, sitios);
    const comunes: Prisma.PrendaWhereInput[] = [
      enLaWeb,
      // Cada palabra puede estar en la prenda, en el nombre de la tienda o en la ciudad: "blusa alameda"
      ...conPalabras(palabras, (p) => [{ sucursalId: { in: sitios.filter((s) => tieneTodas(`${s.empresa.nombre} ${s.ciudad ?? ''}`, [p])).map((s) => s.id) } }]),
      ...(f.rebajadas ? [{ rebaja: { gt: 0 } }] : []),
    ];
    const precio = f.desde || f.hasta ? [{ precioFinal: { gte: f.desde, lte: f.hasta } }] : [];
    const menos = (fuera?: Filtro) => FILTROS.flatMap((k) => (k !== fuera && condiciones[k] ? [condiciones[k]] : []));
    const where: Prisma.PrendaWhereInput = { AND: [...comunes, ...precio, ...menos()] };

    const [items, total, precios, ...grupos] = await Promise.all([
      prisma.prenda.findMany({ where, select: TARJETA, orderBy: ORDENES_TIENDA[orden], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.prenda.count({ where }),
      repartirPrecios(enLaWeb, { AND: [...comunes, ...menos()] }),
      ...FILTROS.map((k) => contar(COLUMNAS[k], { AND: [...comunes, ...precio, ...menos(k)] })),
    ]);
    const opciones = Object.fromEntries(FILTROS.map((k, i) => {
      const lista = opcionesDe(k, grupos[i], sitios);
      // Lo elegido se ve siempre, aunque con los demás filtros no quede nada: si no, no habría cómo quitarlo
      const faltan = (f[k] as string[]).filter((v) => !lista.some((o) => clave(o.valor) === clave(v)));
      return [k, [...lista.slice(0, 60), ...faltan.map((valor) => ({ valor, nombre: sitios.find((s) => s.empresa.enlace === valor)?.empresa.nombre, cantidad: 0 }))]];
    })) as Record<Filtro, Opcion[]>;

    // Si lo que se busca es el nombre de una tienda, la tienda sale primero
    const nombradas = palabras.length ? tiendasDe(sitios).filter((t) => tieneTodas(t.nombre, palabras)).slice(0, 3) : [];
    const cuantas = nombradas.length ? await contar('empresaId', enLaWeb) : [];
    const tiendas = nombradas.map(({ id, ...t }) => ({ ...t, prendas: cuantas.find((c) => c.valor === id)?.cantidad ?? 0 }));

    return { items, total, pagina, porPagina, precios, opciones, tiendas };
  },

  async prenda(id: string) {
    const enLaWeb = await publicada();
    const prenda = await prisma.prenda.findFirst({ where: { ...enLaWeb, id }, select: FICHA });
    if (!prenda) throw new ApiError(404, 'Esta prenda ya no está publicada');
    const { para, empresa } = prenda;
    // Una camisa de hombre no se parece a una de niña: si se sabe para quién es, las parecidas son para lo mismo
    const mismo: Prisma.PrendaWhereInput = para ? { OR: [{ para: null }, { para: { in: para === 'MUJER' || para === 'HOMBRE' ? [para, 'UNISEX'] : [para] } }] } : {};
    const parecidas = await prisma.prenda.findMany({
      where: { AND: [enLaWeb, mismo, { id: { not: id }, OR: [{ tipo: prenda.tipo }, { empresa: { enlace: empresa.enlace } }] }] },
      select: TARJETA, orderBy: { creadoEn: 'desc' }, take: 4,
    });
    return { ...prenda, parecidas };
  },

  /** Las tiendas que tienen algo publicado. Primero, las que publicaron hace menos. */
  async tiendas(f: { buscar?: string; ciudad: string[] }, pagina: number, porPagina: number) {
    const [enLaWeb, sitios] = await Promise.all([publicada(), lugares()]);
    const publicado = new Map(
      (await prisma.prenda.groupBy({ by: ['empresaId'], where: enLaWeb, _count: true, _max: { creadoEn: true } })).map((g) => [g.empresaId, { cantidad: g._count, ultima: +g._max.creadoEn! }]),
    );
    const palabras = palabrasDe(f.buscar);
    const elegidas = f.ciudad.map(simple);
    const encontradas = tiendasDe(sitios).filter((t) => publicado.has(t.id) && tieneTodas(`${t.nombre} ${t.ciudades.join(' ')}`, palabras));
    const todas = encontradas
      .filter((t) => !elegidas.length || t.ciudades.some((c) => elegidas.includes(simple(c))))
      .sort((a, b) => publicado.get(b.id)!.ultima - publicado.get(a.id)!.ultima);
    const items = await Promise.all(todas.slice((pagina - 1) * porPagina, pagina * porPagina).map(async ({ id, ...t }) => ({
      ...t, prendas: publicado.get(id)!.cantidad,
      muestras: await prisma.prenda.findMany({ where: { ...enLaWeb, empresaId: id }, select: { id: true, codigo: true, tipo: true, color: true, foto: true }, orderBy: ORDENES_TIENDA.recientes, take: 3 }),
    })));
    return { items, total: todas.length, pagina, porPagina, ciudades: juntar(encontradas.flatMap((t) => t.ciudades.map((valor) => ({ valor, cantidad: 1 }))), simple) };
  },

  /** La página de una tienda: dónde está y cómo escribirle. Existe desde que su plan incluye la web, aunque todavía no publique nada. */
  async tienda(enlace: string) {
    const [empresa, enLaWeb] = await Promise.all([
      prisma.empresa.findFirst({
        where: { ...(await empresaConWeb()), enlace },
        select: {
          id: true, nombre: true, enlace: true,
          sucursales: { where: { estado: 'ACTIVO' }, select: { nombre: true, ciudad: true, direccion: true, horarios: true, telefono: true }, orderBy: { nombre: 'asc' } },
        },
        orderBy: { fechaRegistro: 'asc' },
      }),
      publicada(),
    ]);
    if (!empresa) throw new ApiError(404, 'Esta tienda no está en Wearti');
    const { id, ...tienda } = empresa;
    return { ...tienda, prendas: await prisma.prenda.count({ where: { ...enLaWeb, empresaId: id } }) };
  },
};

/** "Boutique Alameda" → "boutique-alameda", y si otra tienda ya lo usa, "boutique-alameda-2". */
export async function enlaceLibre(nombre: string, db: Pick<typeof prisma, 'empresa'>) {
  const base = simple(nombre).slice(0, 50).trim().replace(/ /g, '-') || 'tienda';
  const usados = new Set((await db.empresa.findMany({ where: { enlace: { startsWith: base } }, select: { enlace: true } })).map((e) => e.enlace));
  let enlace = base;
  for (let n = 2; usados.has(enlace); n++) enlace = `${base}-${n}`;
  return enlace;
}

/** Crea una tienda con su primera sucursal. La usan quien abre la suya y el Super Admin cuando regala una. */
export async function abrirTienda(
  tx: Prisma.TransactionClient,
  d: { nombre: string; telefono: string; ciudad?: string | null; planId: string },
  cobro: { cobro: Cobro; venceEl?: Date },
) {
  // De a una: dos tiendas con el mismo nombre no pueden quedarse con la misma dirección
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('enlace'))`;
  const empresa = await tx.empresa.create({ data: { nombre: d.nombre, enlace: await enlaceLibre(d.nombre, tx), planId: d.planId, ...cobro } });
  const sucursal = await tx.sucursal.create({ data: { nombre: 'Casa matriz', empresaId: empresa.id, telefono: d.telefono, ciudad: d.ciudad } });
  return { id: empresa.id, sucursalId: sucursal.id };
}
