// backend/src/controllers/panel/prendas.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { DatosPrenda, ORDENES, prendasService } from '../../services/prendas.service';
import { sucursalesService } from '../../services/sucursales.service';
import { ApiError } from '../../shared/errores';
import { dinero, texto, textoOpcional } from '../../shared/esquemas';
import { isOwnerRole, puedeEditarPrendas, sucursalVisible } from '../../shared/helpers';
import { type Color, COLORES, nombreTalla, reconocerColor, reconocerPara } from '../../shared/ropa';

const estado = z.enum(['NUEVO', 'SEMI_NUEVO', 'USADO'], { error: 'La condición debe ser nueva, seminueva o usada' });
/** Vacío o cero significa "sin rebaja" (en los archivos importados llega como texto). */
const rebaja = z.preprocess((v) => (v === '' || (v !== undefined && Number(v) === 0) ? null : v), dinero('El precio rebajado').nullish());

const vacioANulo = (v: unknown) => (v === '' ? null : v);
const para = z.enum(['MUJER', 'HOMBRE', 'UNISEX', 'NINA', 'NINO', 'BEBE'], { error: 'Elige para quién es de la lista' });
const color = z.enum(Object.keys(COLORES) as [Color], { error: 'Elige un color de la lista' });

const campos = z.object({
  codigo: texto('El código', 1, 60),
  tipoCodigo: z.enum(['BARRAS', 'QR', 'MANUAL']).default('MANUAL'),
  marca: textoOpcional('La marca', 60),
  tipo: texto('El tipo de prenda', 2, 40),
  para: z.preprocess(vacioANulo, para.nullish()),
  color: z.preprocess(vacioANulo, color.nullish()),
  talla: textoOpcional('La talla', 20).transform((t) => t && nombreTalla(t)),
  detalles: textoOpcional('Los detalles', 500),
  estado: estado.default('NUEVO'),
  precio: dinero('El precio'),
  rebaja,
  publicadoWeb: z.boolean().default(false),
  foto: z.string().max(3_000_000, 'La foto pesa demasiado').nullish(),
});

const rebajaMenor = { error: 'El precio rebajado debe ser menor al precio normal', path: ['rebaja'] };
const nueva = campos.extend({ sucursalId: z.uuid().optional() }).refine((p) => !p.rebaja || p.rebaja < p.precio, rebajaMenor);

const cambios = z.object({
  codigo: campos.shape.codigo.optional(),
  tipoCodigo: z.enum(['BARRAS', 'QR', 'MANUAL']).optional(),
  marca: campos.shape.marca,
  tipo: campos.shape.tipo.optional(),
  para: campos.shape.para,
  color: campos.shape.color,
  talla: campos.shape.talla,
  detalles: campos.shape.detalles,
  estado: estado.optional(),
  precio: campos.shape.precio.optional(),
  rebaja,
  publicadoWeb: z.boolean().optional(),
  foto: campos.shape.foto,
  sucursalId: z.uuid().optional(),
  estadoVenta: z.enum(['DISPONIBLE', 'RESERVADO']).optional(),
});

const filtros = z.object({
  buscar: z.string().trim().max(80).optional(),
  estadoVenta: z.enum(['DISPONIBLE', 'VENDIDO', 'RESERVADO']).optional(),
  estado: estado.optional(),
  tipo: z.string().max(40).optional(),
  para: para.optional(),
  color: color.optional(),
  talla: z.string().max(20).optional(),
  marca: z.string().max(60).optional(),
  publicada: z.enum(['si', 'no']).optional(),
  sucursalId: z.string().optional(),
  orden: z.enum(Object.keys(ORDENES) as [keyof typeof ORDENES]).default('recientes'),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(200).default(50),
});

/** Los encabezados del CSV/XML llegan escritos de muchas formas; aquí se aceptan las habituales. */
const ESTADOS_IMPORTADOS: Record<string, 'NUEVO' | 'SEMI_NUEVO' | 'USADO'> = {
  '': 'NUEVO', nuevo: 'NUEVO', nueva: 'NUEVO', semi_nuevo: 'SEMI_NUEVO', seminuevo: 'SEMI_NUEVO', seminueva: 'SEMI_NUEVO', usado: 'USADO', usada: 'USADO',
};

/** Para quién y el color también llegan escritos a mano. Lo que no está en las listas no se pierde: queda en los detalles. */
function describir(p: Record<string, unknown>) {
  const [paraQuien, tono] = [String(p.para ?? '').trim(), String(p.color ?? '').trim()];
  const [paraEs, colorEs] = [reconocerPara(paraQuien), reconocerColor(tono)];
  const sueltos = [paraQuien && !paraEs && `Para: ${paraQuien}`, tono && !colorEs && `Color: ${tono}`].filter(Boolean);
  return { para: paraEs, color: colorEs, detalles: sueltos.length ? [p.detalles, ...sueltos].filter(Boolean).join('. ') : p.detalles };
}

function exigirEdicion(req: Request) {
  if (!puedeEditarPrendas(req.user!)) throw new ApiError(403, 'No tienes permiso para cambiar prendas. Pídeselo a quien administra la tienda.');
}

export const prendasController = {
  async listar(req: Request, res: Response) {
    const { orden, pagina, porPagina, publicada, sucursalId, ...f } = filtros.parse(req.query);
    res.json(
      await prendasService.listar(
        { ...f, publicada: publicada && publicada === 'si', empresaId: req.user!.empresaId!, sucursalId: sucursalVisible(req.user!, sucursalId) },
        orden, pagina, porPagina,
      ),
    );
  },

  async opciones(req: Request, res: Response) {
    res.json(await prendasService.opciones(req.user!.empresaId!));
  },

  async siguienteCodigo(req: Request, res: Response) {
    const tipo = texto('El tipo de prenda', 2, 40).parse(req.query.tipo);
    res.json({ codigo: await prendasService.siguienteCodigo(tipo, req.user!.empresaId!) });
  },

  // La búsqueda por código mira toda la empresa: una prenda puede venderse en otra sucursal.
  async porCodigo(req: Request, res: Response) {
    const prenda = await prendasService.porCodigo(texto('El código', 1, 60).parse(req.params.codigo), req.user!.empresaId!);
    if (!prenda) throw new ApiError(404, 'No hay ninguna prenda con ese código', { codigo: 'SIN_PRENDA' });
    res.json(prenda);
  },

  async crear(req: Request, res: Response) {
    exigirEdicion(req);
    const user = req.user!;
    const { sucursalId, ...datos } = nueva.parse(req.body);
    const destino = await sucursalesService.destino(user, sucursalId);
    res.status(201).json(await prendasService.crear(datos, user.empresaId!, destino));
  },

  async actualizar(req: Request, res: Response) {
    exigirEdicion(req);
    const user = req.user!;
    const { sucursalId, ...datos } = cambios.parse(req.body);
    const actual = await prendasService.exigir(String(req.params.id), user.empresaId!, sucursalVisible(user));
    const mudanza = sucursalId && sucursalId !== actual.sucursalId && isOwnerRole(user.rol) ? { sucursalId: await sucursalesService.destino(user, sucursalId) } : {};
    res.json(await prendasService.actualizar(actual, { ...datos, ...mudanza }));
  },

  async eliminar(req: Request, res: Response) {
    const user = req.user!;
    await prendasService.eliminar(await prendasService.exigir(String(req.params.id), user.empresaId!, sucursalVisible(user)));
    res.json({ message: 'Prenda eliminada' });
  },

  async importar(req: Request, res: Response) {
    const user = req.user!;
    const { prendas, sucursalId } = z
      .object({ prendas: z.array(z.record(z.string(), z.unknown()), { error: 'El archivo no tiene prendas' }).min(1, 'El archivo no tiene prendas').max(2000, 'Sube como máximo 2000 prendas por archivo'), sucursalId: z.uuid().optional() })
      .parse(req.body);

    const deLaEmpresa = new Set((await sucursalesService.listar(user.empresaId!)).map((s) => s.id));
    const porDefecto = await sucursalesService.destino(user, sucursalId);
    const errores: { fila: number; codigo: string; motivo: string }[] = [];
    const filas: { fila: number; datos: DatosPrenda; sucursalId: string }[] = [];

    prendas.forEach((p, i) => {
      const fila = i + 1;
      const condicion = ESTADOS_IMPORTADOS[String(p.estado ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')];
      const r = nueva.safeParse({
        ...p, ...describir(p),
        estado: condicion ?? p.estado,
        tipoCodigo: ['BARRAS', 'QR'].includes(String(p.tipoCodigo).toUpperCase()) ? String(p.tipoCodigo).toUpperCase() : 'MANUAL',
        sucursalId: undefined, foto: undefined, publicadoWeb: false,
      });
      if (!r.success) {
        errores.push({ fila, codigo: String(p.codigo ?? ''), motivo: r.error.issues[0].message });
        return;
      }
      const { sucursalId: _, ...datos } = r.data;
      const propia = typeof p.sucursalId === 'string' && isOwnerRole(user.rol) && deLaEmpresa.has(p.sucursalId) ? p.sucursalId : porDefecto;
      filas.push({ fila, datos, sucursalId: propia });
    });

    const r = await prendasService.importar(filas, user.empresaId!);
    res.status(201).json({ total: prendas.length, creadas: r.creadas, errores: [...errores, ...r.errores].sort((a, b) => a.fila - b.fila) });
  },
};
