// backend/src/controllers/superadmin.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { ajustesService } from '../services/ajustes.service';
import { regalosService } from '../services/regalos.service';
import { superAdminService, TIPOS } from '../services/superadmin.service';
import { suscripcionesService } from '../services/suscripciones.service';
import { celular, correo, dia, texto, textoOpcional } from '../shared/esquemas';
import { hoyReloj } from '../shared/fechas';
import { sumarDias, textoDia } from '../shared/suscripcion';

const id = (req: Request) => String(req.params.id);
const estado = z.object({ estado: z.enum(['ACTIVO', 'BLOQUEADO'], { error: 'Estado no válido' }) });

const entero = (campo: string) => z.coerce.number({ error: `${campo} debe ser un número` }).int(`${campo} debe ser un número entero`).min(1, `${campo} debe ser al menos 1`).max(1_000_000);
const precio = (campo: string) => z.coerce.number({ error: `${campo} debe ser un número` }).min(0, `${campo} no puede ser negativo`).max(1_000_000);
const precioOpcional = (campo: string) => z.preprocess((v) => (v === '' || v === undefined || v === 0 ? null : v), precio(campo).nullable());

const fecha = (mensaje: string) => z.preprocess((v) => (v === '' ? null : v), z.iso.date(mensaje).nullable());

const plan = z.object({
  nombre: texto('El nombre del plan', 3, 40),
  precioBsMensual: precio('El precio mensual'),
  precioBsTrimestral: precioOpcional('El precio trimestral'),
  precioBsAnual: precioOpcional('El precio anual'),
  rebajaPct: z.coerce.number({ error: 'La rebaja debe ser un número' }).int('La rebaja debe ser un número entero').min(0, 'La rebaja no puede ser negativa').max(90, 'La rebaja puede ser de hasta 90 %').default(0),
  rebajaHasta: fecha('Elige hasta qué día dura la rebaja').default(null),
  limitePrendas: entero('El límite de prendas'),
  limiteSucursal: entero('El límite de sucursales'),
  limiteEmpleados: entero('El límite de personal'),
  accesoWeb: z.boolean(),
  novedad: textoOpcional('La novedad', 60).transform((t) => t ?? null),
  visible: z.boolean().default(true),
}).refine((p) => !p.visible || p.precioBsMensual > 0, { path: ['precioBsMensual'], message: 'Un plan que se ofrece necesita precio. Para que una tienda no pague, ábrela y toca “Dar gratis”.' });

const pago = z.object({
  planId: texto('El plan').optional(),
  meses: z.coerce.number({ error: 'Elige cuánto tiempo pagó' }).int('Elige cuánto tiempo pagó').min(1, 'Elige cuánto tiempo pagó').max(24, 'Registra 24 meses como máximo'),
  monto: z.coerce.number({ error: 'Escribe cuánto pagó' }).min(0, 'El monto no puede ser negativo').max(1_000_000, 'Ese monto es demasiado alto').transform((n) => Math.round(n * 100) / 100),
  nota: textoOpcional('La nota', 200),
});

// Un año atrás y cinco adelante: fuera de eso es un error al escribir el año
const enDias = (dias: number) => textoDia(sumarDias(hoyReloj(), dias));
const vence = z.object({ venceEl: z.iso.date('Elige una fecha').refine((d) => d >= enDias(-366) && d <= enDias(1830), 'Revisa el año de esa fecha') });

const gratis = z.object({
  planId: texto('El plan'),
  /** null = para siempre. */
  hasta: z.iso.date('Elige hasta qué día').refine((d) => d > enDias(0), 'Elige una fecha que todavía no llegó').refine((d) => d <= enDias(1830), 'Revisa el año de esa fecha').nullable(),
});

const regalo = gratis.extend({
  correo,
  nombreCompleto: textoOpcional('El nombre', 120),
  nombre: texto('El nombre de la tienda', 2, 80),
  telefono: celular,
});

const consultaUsuarios = z.object({
  buscar: z.string().trim().max(80).optional(),
  tipo: z.enum(TIPOS).optional(),
  desde: dia,
  hasta: dia,
  rol: z.enum(['OWNER_PRINCIPAL', 'CO_OWNER', 'ADMINISTRADOR', 'EMPLEADO', 'CLIENTE']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(30),
});

const dias = (campo: string, max: number) => z.coerce.number({ error: `${campo} deben ser un número` }).int(`${campo} deben ser un número entero`).min(0, `${campo} no pueden ser negativos`).max(max, `${campo} pueden ser ${max} como máximo`);

const ajustes = z.object({
  qr: z.string().max(3_000_000, 'La imagen pesa demasiado').regex(/^(data:image\/|https:\/\/|\/api\/fotos\/)/, 'Sube una imagen o pega una dirección que empiece con https://').nullable(),
  whatsapp: z.string().trim().max(25, 'Es demasiado largo').regex(/^(\+?[\d\s()-]{8,})?$/, 'Escribe un número de celular').transform((t) => t || null).nullable(),
  diasPrueba: dias('Los días gratis', 365),
  diasGracia: dias('Los días de espera', 30),
}).partial();

export const superAdminController = {
  async resumen(_req: Request, res: Response) {
    res.json(await superAdminService.resumen());
  },

  async empresas(_req: Request, res: Response) {
    res.json(await superAdminService.empresas());
  },

  async darDeBaja(req: Request, res: Response) {
    const { motivo } = z.object({ motivo: textoOpcional('El motivo', 500) }).parse(req.body ?? {});
    await superAdminService.darDeBaja(id(req), motivo ?? undefined);
    res.json({ message: 'Tienda dada de baja' });
  },

  async cambiarEstadoEmpresa(req: Request, res: Response) {
    await superAdminService.cambiarEstadoEmpresa(id(req), estado.parse(req.body).estado);
    res.json({ message: 'Estado actualizado' });
  },

  async cambiarPlan(req: Request, res: Response) {
    await superAdminService.cambiarPlan(id(req), z.object({ planId: texto('El plan') }).parse(req.body).planId);
    res.json({ message: 'Plan actualizado' });
  },

  // ── Cobro ──

  async pagos(req: Request, res: Response) {
    res.json(await suscripcionesService.pagosDe(id(req)));
  },

  async registrarPago(req: Request, res: Response) {
    res.status(201).json(await suscripcionesService.registrarPago(id(req), pago.parse(req.body), req.user!.userId));
  },

  async anularPago(req: Request, res: Response) {
    await suscripcionesService.anularPago(id(req));
    res.json({ message: 'Pago anulado' });
  },

  async fijarVencimiento(req: Request, res: Response) {
    await suscripcionesService.fijarVencimiento(id(req), vence.parse(req.body).venceEl);
    res.json({ message: 'Fecha cambiada' });
  },

  async noLlego(req: Request, res: Response) {
    await suscripcionesService.noLlego(id(req));
    res.json({ message: 'Le avisamos a la tienda' });
  },

  async darGratis(req: Request, res: Response) {
    await suscripcionesService.darGratis(id(req), gratis.parse(req.body));
    res.json({ message: 'La tienda es gratis' });
  },

  async quitarGratis(req: Request, res: Response) {
    await suscripcionesService.quitarGratis(id(req));
    res.json({ message: 'La tienda ya no es gratis' });
  },

  // ── Regalar una tienda ──

  async quienEs(req: Request, res: Response) {
    res.json(await regalosService.quienEs(correo.parse(req.query.correo)));
  },

  async regalar(req: Request, res: Response) {
    res.status(201).json(await regalosService.regalar(regalo.parse(req.body)));
  },

  async otraClave(req: Request, res: Response) {
    res.json(await regalosService.otraClave(id(req)));
  },

  // ── Personas ──

  async usuarios(req: Request, res: Response) {
    const { pagina, porPagina, ...f } = consultaUsuarios.parse(req.query);
    res.json(await superAdminService.usuarios(f, pagina, porPagina));
  },

  async cambiarEstadoUsuario(req: Request, res: Response) {
    await superAdminService.cambiarEstadoUsuario(id(req), estado.parse(req.body).estado);
    res.json({ message: 'Estado actualizado' });
  },

  async eliminarCuenta(req: Request, res: Response) {
    await superAdminService.eliminarCuenta(id(req), req.query.conTienda === 'si');
    res.json({ message: 'Cuenta eliminada' });
  },

  // ── Planes y ajustes ──

  async planes(_req: Request, res: Response) {
    res.json(await superAdminService.planes());
  },

  async actualizarPlan(req: Request, res: Response) {
    res.json(await superAdminService.actualizarPlan(id(req), plan.parse(req.body)));
  },

  async guardarAjustes(req: Request, res: Response) {
    res.json(await ajustesService.guardar(ajustes.parse(req.body)));
  },
};
