// backend/src/services/prendas.service.ts

import type { EstadoPrenda, EstadoVenta, ParaQuien, Prenda, Prisma, TipoCodigo } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { precioFinal } from '../shared/helpers';
import { conPalabras, palabrasDe, textoDeBusqueda } from '../shared/ropa';
import { fotosService } from './fotos.service';
import { planesService } from './planes.service';

export interface FiltrosPrenda {
  empresaId: string;
  sucursalId?: string;
  estadoVenta?: EstadoVenta;
  estado?: EstadoPrenda;
  tipo?: string;
  para?: ParaQuien;
  color?: string;
  talla?: string;
  marca?: string;
  publicada?: boolean;
  buscar?: string;
}

export interface DatosPrenda {
  codigo: string;
  tipoCodigo: TipoCodigo;
  marca?: string | null;
  tipo: string;
  para?: ParaQuien | null;
  color?: string | null;
  talla?: string | null;
  detalles?: string | null;
  estado: EstadoPrenda;
  precio: number;
  rebaja?: number | null;
  publicadoWeb?: boolean;
  foto?: string | null;
}

const CON_SUCURSAL = { sucursal: { select: { nombre: true } } } satisfies Prisma.PrendaInclude;

export const ORDENES = {
  recientes: [{ creadoEn: 'desc' }, { id: 'desc' }],
  antiguas: [{ creadoEn: 'asc' }, { id: 'asc' }],
  precioMayor: [{ precioFinal: 'desc' }, { id: 'desc' }],
  precioMenor: [{ precioFinal: 'asc' }, { id: 'asc' }],
  codigo: [{ codigo: 'asc' }],
} satisfies Record<string, Prisma.PrendaOrderByWithRelationInput[]>;

function donde(f: FiltrosPrenda): Prisma.PrendaWhereInput {
  const igual = (texto?: string) => (texto ? { equals: texto, mode: 'insensitive' as const } : undefined);
  return {
    empresaId: f.empresaId,
    sucursalId: f.sucursalId,
    estadoVenta: f.estadoVenta,
    estado: f.estado,
    tipo: igual(f.tipo),
    para: f.para,
    color: f.color,
    talla: igual(f.talla),
    marca: igual(f.marca),
    publicadoWeb: f.publicada,
    // Un pedazo del código, o las palabras que la describen
    OR: f.buscar ? [{ codigo: { contains: f.buscar, mode: 'insensitive' } }, { AND: conPalabras(palabrasDe(f.buscar)) }] : undefined,
  };
}

/** "Blusa" → "BLU": prefijo de los códigos que genera el sistema. */
function prefijoDe(tipo: string): string {
  const letras = tipo.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase();
  return (letras + 'PRE').slice(0, 3);
}

export const prendasService = {
  async listar(f: FiltrosPrenda, orden: keyof typeof ORDENES, pagina: number, porPagina: number) {
    const { estadoVenta: _, ...sinEstado } = f;
    const [items, total, grupos] = await Promise.all([
      prisma.prenda.findMany({ where: donde(f), include: CON_SUCURSAL, orderBy: ORDENES[orden], skip: (pagina - 1) * porPagina, take: porPagina }),
      prisma.prenda.count({ where: donde(f) }),
      prisma.prenda.groupBy({ by: ['estadoVenta'], where: donde(sinEstado), _count: true }),
    ]);
    const conteos: Record<EstadoVenta, number> = { DISPONIBLE: 0, RESERVADO: 0, VENDIDO: 0 };
    for (const g of grupos) conteos[g.estadoVenta] = g._count;
    return { items, total, pagina, porPagina, conteos };
  },

  /** Tipos, marcas y tallas ya usados en la empresa: alimentan los filtros y las sugerencias. */
  async opciones(empresaId: string) {
    const [tipos, marcas, tallas] = await Promise.all([
      prisma.prenda.groupBy({ by: ['tipo'], where: { empresaId }, orderBy: { _count: { tipo: 'desc' } }, take: 60 }),
      prisma.prenda.groupBy({ by: ['marca'], where: { empresaId, marca: { not: null } }, orderBy: { _count: { marca: 'desc' } }, take: 100 }),
      prisma.prenda.groupBy({ by: ['talla'], where: { empresaId, talla: { not: null } }, orderBy: { _count: { talla: 'desc' } }, take: 40 }),
    ]);
    return { tipos: tipos.map((t) => t.tipo), marcas: marcas.map((m) => m.marca!), tallas: tallas.map((t) => t.talla!) };
  },

  /** Primero busca el código exacto (lo que lee el escáner) y luego sin distinguir mayúsculas (lo que se teclea). */
  async porCodigo(codigo: string, empresaId: string) {
    return (
      (await prisma.prenda.findUnique({ where: { codigo_empresaId: { codigo, empresaId } }, include: CON_SUCURSAL })) ??
      (await prisma.prenda.findFirst({ where: { empresaId, codigo: { equals: codigo, mode: 'insensitive' } }, include: CON_SUCURSAL }))
    );
  },

  async siguienteCodigo(tipo: string, empresaId: string): Promise<string> {
    const prefijo = prefijoDe(tipo);
    const usados = await prisma.prenda.findMany({ where: { empresaId, codigo: { startsWith: `${prefijo}-` } }, select: { codigo: true } });
    const mayor = usados.reduce((max, { codigo }) => {
      const n = /^[A-Z]{3}-(\d{1,6})$/.exec(codigo);
      return n ? Math.max(max, Number(n[1])) : max;
    }, 0);
    return `${prefijo}-${String(mayor + 1).padStart(4, '0')}`;
  },

  /** Busca una prenda asegurando que sea de la empresa (y de la sucursal, si quien pide está limitado a una). */
  async exigir(id: string, empresaId: string, sucursalId?: string) {
    const prenda = await prisma.prenda.findFirst({ where: { id, empresaId, sucursalId } });
    if (!prenda) throw new ApiError(404, 'No encontramos esa prenda');
    return prenda;
  },

  async crear(datos: DatosPrenda, empresaId: string, sucursalId: string) {
    await planesService.exigirCupo(empresaId, 'prendas');
    if (datos.publicadoWeb) await planesService.exigirAccesoWeb(empresaId);
    if (await this.porCodigo(datos.codigo, empresaId)) {
      throw new ApiError(409, `El código ${datos.codigo} ya está en uso`, { campo: 'codigo' });
    }
    const foto = datos.foto ? await fotosService.guardar(datos.foto) : null;
    return prisma.prenda.create({ data: { ...datos, precioFinal: precioFinal(datos), busqueda: textoDeBusqueda(datos), foto, empresaId, sucursalId }, include: CON_SUCURSAL });
  },

  async actualizar(
    actual: Omit<Prenda, 'busqueda'>,
    cambios: Partial<DatosPrenda> & { sucursalId?: string; estadoVenta?: 'DISPONIBLE' | 'RESERVADO' },
  ) {
    const { foto: entradaFoto, ...resto } = cambios;

    if (resto.estadoVenta && actual.estadoVenta === 'VENDIDO') throw new ApiError(409, 'Esta prenda ya se vendió: no se puede reservar ni liberar');
    if (resto.publicadoWeb && !actual.publicadoWeb) await planesService.exigirAccesoWeb(actual.empresaId);

    const precio = resto.precio ?? actual.precio;
    const rebaja = resto.rebaja === undefined ? actual.rebaja : resto.rebaja;
    if (rebaja && rebaja >= precio) throw new ApiError(400, 'El precio rebajado debe ser menor al precio normal', { campo: 'rebaja' });

    if (resto.codigo && resto.codigo !== actual.codigo) {
      const otra = await this.porCodigo(resto.codigo, actual.empresaId);
      if (otra && otra.id !== actual.id) throw new ApiError(409, `El código ${resto.codigo} ya está en uso`, { campo: 'codigo' });
    }

    const foto = await fotosService.resolver(entradaFoto, actual.foto);
    const queda = { ...actual, ...Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined)) };
    const prenda = await prisma.prenda.update({
      where: { id: actual.id }, data: { ...resto, precioFinal: precioFinal({ precio, rebaja }), busqueda: textoDeBusqueda(queda), foto }, include: CON_SUCURSAL,
    });
    if (foto !== undefined) await fotosService.borrar(actual.foto);
    return prenda;
  },

  async eliminar(prenda: { id: string; foto: string | null }) {
    if (await prisma.detalleVenta.count({ where: { prendaId: prenda.id } })) {
      throw new ApiError(409, 'Esta prenda ya se vendió. Se conserva para que el historial de ventas siga completo.');
    }
    await prisma.prenda.delete({ where: { id: prenda.id } });
    await fotosService.borrar(prenda.foto);
  },

  /** Carga masiva: guarda las filas correctas y devuelve, fila por fila, por qué no entraron las demás. */
  async importar(filas: { fila: number; datos: DatosPrenda; sucursalId: string }[], empresaId: string) {
    const errores: { fila: number; codigo: string; motivo: string }[] = [];
    const existentes = new Set(
      (await prisma.prenda.findMany({ where: { empresaId, codigo: { in: filas.map((f) => f.datos.codigo) } }, select: { codigo: true } })).map((p) => p.codigo),
    );
    const nuevas = filas.filter(({ fila, datos }) => {
      if (!existentes.has(datos.codigo)) {
        existentes.add(datos.codigo);
        return true;
      }
      errores.push({ fila, codigo: datos.codigo, motivo: 'El código ya existe o está repetido en el archivo' });
      return false;
    });
    if (nuevas.length) {
      await planesService.exigirCupo(empresaId, 'prendas', nuevas.length);
      await prisma.prenda.createMany({ data: nuevas.map(({ datos: { foto: _, ...d }, sucursalId }) => ({ ...d, precioFinal: precioFinal(d), busqueda: textoDeBusqueda(d), empresaId, sucursalId })) });
    }
    return { creadas: nuevas.length, errores };
  },
};
