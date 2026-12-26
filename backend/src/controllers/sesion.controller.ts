// backend/src/controllers/sesion.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { sesionService } from '../services/sesion.service';
import { abrirSesion, cerrarSesion } from '../shared/middlewares/authMiddleware';
import { ciudad, contrasena, correo, edad, pin, texto, textoOpcional } from '../shared/esquemas';

const esquemas = {
  entrar: z.object({ correo, password: z.string({ error: 'Escribe tu contraseña' }).min(1, 'Escribe tu contraseña').max(200), recordar: z.boolean().default(false), usuarioId: z.uuid().optional() }),
  google: z.object({ accessToken: z.string({ error: 'Falta el permiso de Google' }).min(20).max(4000), recordar: z.boolean().default(false) }),
  registro: z.object({ correo, password: contrasena, nombreCompleto: texto('Tu nombre', 3) }),
  correo: z.object({ correo }),
  correoPin: z.object({ correo, pin }),
  restablecer: z.object({ correo, pin, nuevaPassword: contrasena }),
  primerIngreso: z.object({ nuevaPassword: contrasena }),
  contrasena: z.object({ contrasenaActual: z.string({ error: 'Escribe tu contraseña actual' }).min(1, 'Escribe tu contraseña actual').max(200), nuevaContrasena: contrasena }),
  perfil: z.object({ nombreCompleto: texto('Tu nombre', 3).optional(), telefono: textoOpcional('El teléfono', 20), edad }),
  foto: z.object({ foto: z.string().max(3_000_000, 'La foto pesa demasiado').nullable() }),
  negocio: z.object({
    nombre: texto('El nombre de tu tienda', 2, 80),
    telefono: z.string({ error: 'Escribe tu WhatsApp' }).trim().max(20, 'Ese número es demasiado largo')
      .refine((t) => /^\+?[\d\s()-]+$/.test(t) && t.replace(/\D/g, '').length >= 8, 'Escribe tu número de celular. Ejemplo: 70000000'),
    ciudad,
    planId: texto('El plan'),
  }),
};

export const sesionController = {
  async perfil(req: Request, res: Response) {
    res.json(await sesionService.perfil(req.user!.userId));
  },

  async entrar(req: Request, res: Response) {
    const d = esquemas.entrar.parse(req.body);
    const r = await sesionService.entrar(d.correo, d.password, d.usuarioId);
    if ('elegir' in r) return res.json(r);
    abrirSesion(res, r.cuenta, d.recordar);
    res.json(await sesionService.perfil(r.cuenta.id));
  },

  /** Identificador público que necesita el botón de Google. Sin él, la web no lo muestra. */
  clienteGoogle(_req: Request, res: Response) {
    res.json({ clientId: env.googleClientId || null });
  },

  async google(req: Request, res: Response) {
    const d = esquemas.google.parse(req.body);
    const cuenta = await sesionService.entrarConGoogle(d.accessToken);
    abrirSesion(res, cuenta, d.recordar);
    res.json(await sesionService.perfil(cuenta.id));
  },

  salir(_req: Request, res: Response) {
    cerrarSesion(res);
    res.json({ message: 'Sesión cerrada' });
  },

  async registro(req: Request, res: Response) {
    await sesionService.registrarCliente(esquemas.registro.parse(req.body));
    res.status(201).json({ message: 'Te enviamos un código a tu correo' });
  },

  async verificar(req: Request, res: Response) {
    const d = esquemas.correoPin.parse(req.body);
    const cuenta = await sesionService.verificarCorreo(d.correo, d.pin);
    abrirSesion(res, cuenta);
    res.json(await sesionService.perfil(cuenta.id));
  },

  async reenviarCodigo(req: Request, res: Response) {
    await sesionService.reenviarVerificacion(esquemas.correo.parse(req.body).correo);
    res.json({ message: 'Te enviamos un código nuevo' });
  },

  async olvide(req: Request, res: Response) {
    await sesionService.pedirPin(esquemas.correo.parse(req.body).correo);
    res.json({ message: 'Si el correo tiene una cuenta, te llegará un código' });
  },

  async verificarPin(req: Request, res: Response) {
    const d = esquemas.correoPin.parse(req.body);
    await sesionService.verificarPin(d.correo, d.pin);
    res.json({ message: 'Código correcto' });
  },

  async restablecer(req: Request, res: Response) {
    const d = esquemas.restablecer.parse(req.body);
    await sesionService.restablecer(d.correo, d.pin, d.nuevaPassword);
    res.json({ message: 'Contraseña cambiada' });
  },

  async primerIngreso(req: Request, res: Response) {
    const cuenta = await sesionService.primerIngreso(req.user!.userId, esquemas.primerIngreso.parse(req.body).nuevaPassword);
    abrirSesion(res, cuenta);
    res.json(await sesionService.perfil(cuenta.id));
  },

  async contrasena(req: Request, res: Response) {
    const d = esquemas.contrasena.parse(req.body);
    const cuenta = await sesionService.cambiarContrasena(req.user!.userId, d.contrasenaActual, d.nuevaContrasena);
    abrirSesion(res, cuenta); // las demás sesiones se cierran; esta sigue abierta
    res.json({ message: 'Contraseña cambiada' });
  },

  async actualizarPerfil(req: Request, res: Response) {
    res.json(await sesionService.actualizarPerfil(req.user!.userId, esquemas.perfil.parse(req.body)));
  },

  async foto(req: Request, res: Response) {
    const fotoPerfil = await sesionService.actualizarFoto(req.user!.userId, esquemas.foto.parse(req.body).foto);
    res.json({ fotoPerfil });
  },

  async crearNegocio(req: Request, res: Response) {
    res.status(201).json(await sesionService.crearNegocio(req.user!.userId, esquemas.negocio.parse(req.body)));
  },
};
