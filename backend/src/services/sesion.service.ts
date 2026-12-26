// backend/src/services/sesion.service.ts

import { OAuth2Client } from 'google-auth-library';
import { Prisma, Usuario } from '@prisma/client';
import { comparePassword, esHashAntiguo, generarPin, hashPassword, iguales } from '../config/auth';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { hoyReloj } from '../shared/fechas';
import { ciReal, isOwnerRole } from '../shared/helpers';
import { Intentos } from '../shared/intentos';
import { sumarDias, suscripcionDe } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';
import { correoService } from './correo.service';
import { fotosService } from './fotos.service';
import { enlaceLibre } from './tienda.service';

const MINUTOS_PIN = 15;
const venceEn = (minutos: number) => new Date(Date.now() + minutos * 60000);

const frenoEntrada = new Intentos(10, 15, 'Demasiados intentos con esta cuenta.');
const frenoPin = new Intentos(6, 15, 'Demasiados códigos incorrectos.');
const frenoEnvio = new Intentos(4, 15, 'Ya te enviamos varios códigos.');

/** Datos del usuario que se leen para mostrarle su perfil. Nunca incluye contraseña ni PIN. */
const PERFIL = {
  id: true, nombreCompleto: true, ci: true, correo: true, telefono: true, edad: true,
  fechaIngreso: true, fotoPerfil: true, rol: true, estado: true, debeCambiarPass: true,
  permisoEditarPrendas: true, pruebaUsada: true, empresaId: true, sucursalId: true,
  sucursal: { select: { nombre: true } },
  empresa: { select: { nombre: true, enlace: true, estado: true, cobro: true, venceEl: true, plan: { select: { id: true, nombre: true, accesoWeb: true } } } },
} satisfies Prisma.UsuarioSelect;

/** El perfil como lo ve el navegador. Hasta cuándo está pagada la tienda solo lo saben sus dueños. */
async function mostrarPerfil(u: Prisma.UsuarioGetPayload<{ select: typeof PERFIL }>) {
  const perfil = { ...u, ci: ciReal(u.ci) };
  if (!u.empresa) return { ...perfil, empresa: null };
  const { cobro, venceEl, ...empresa } = u.empresa;
  const suscripcion = suscripcionDe({ cobro, venceEl }, (await ajustesService.leer()).diasGracia);
  return { ...perfil, empresa: { ...empresa, suscripcion: isOwnerRole(u.rol) ? suscripcion : { ...suscripcion, venceEl: null, cortaEl: null, quedan: null } } };
}

const mismoCorreo = (correo: string) => ({ equals: correo, mode: 'insensitive' as const });

async function cambiarContrasena(userId: string, nueva: string, extra: Prisma.UsuarioUpdateInput = {}) {
  // Subir sesionVersion cierra todas las sesiones abiertas de esa persona.
  return prisma.usuario.update({
    where: { id: userId },
    data: { password: await hashPassword(nueva), sesionVersion: { increment: 1 }, ...extra },
    select: { id: true, sesionVersion: true },
  });
}

export const sesionService = {
  async perfil(userId: string) {
    return mostrarPerfil(await prisma.usuario.findUniqueOrThrow({ where: { id: userId }, select: PERFIL }));
  },

  // ═══════════════════ Entrar ═══════════════════
  // Una sola puerta para todos: clientes, personal de tiendas y super admin.

  async entrar(correo: string, password: string, usuarioId?: string) {
    frenoEntrada.revisar(correo);

    // El mismo correo puede existir en más de una empresa: se prueba la contraseña en cada cuenta.
    const cuentas = await prisma.usuario.findMany({
      where: { correo: mismoCorreo(correo), estado: { not: 'CERRADO' } },
      include: { empresa: { select: { nombre: true, estado: true } } },
    });
    const validas: typeof cuentas = [];
    for (const c of cuentas) if (await comparePassword(password, c.password)) validas.push(c);

    if (!validas.length) {
      frenoEntrada.sumar(correo);
      throw new ApiError(401, 'El correo o la contraseña no coinciden');
    }
    frenoEntrada.limpiar(correo);

    const activas = validas.filter((c) => c.estado === 'ACTIVO' && (!c.empresa || c.empresa.estado === 'ACTIVO'));
    if (!activas.length) return this.explicarBloqueo(validas[0]);

    const elegida = usuarioId ? activas.find((c) => c.id === usuarioId) : activas.length === 1 ? activas[0] : undefined;
    if (!elegida) {
      return { elegir: activas.map((c) => ({ id: c.id, rol: c.rol, empresa: c.empresa?.nombre ?? null })) };
    }

    if (elegida.rol === 'CLIENTE' && !elegida.emailVerificado) {
      await this.enviarPinVerificacion(elegida);
      throw new ApiError(403, 'Primero confirma tu correo. Te enviamos un código.', { codigo: 'VERIFICAR_CORREO' });
    }

    if (esHashAntiguo(elegida.password)) {
      await prisma.usuario.update({ where: { id: elegida.id }, data: { password: await hashPassword(password) } });
    }
    return { cuenta: { id: elegida.id, sesionVersion: elegida.sesionVersion } };
  },

  explicarBloqueo(c: Usuario & { empresa: { nombre: string; estado: string } | null }): never {
    if (c.empresa && c.empresa.estado !== 'ACTIVO') {
      throw new ApiError(403, `${c.empresa.nombre} está suspendida. Comunícate con Wearti.`, { codigo: 'EMPRESA_SUSPENDIDA' });
    }
    throw new ApiError(403, 'Tu cuenta está bloqueada. Habla con quien administra tu tienda.', { codigo: 'CUENTA_BLOQUEADA' });
  },

  /**
   * El navegador manda el permiso que le dio Google y aquí se le pregunta a Google de quién es.
   * Antes se creía lo que dijera el navegador, y así cualquiera podía entrar con el correo de otro.
   */
  async entrarConGoogle(accessToken: string) {
    if (!env.googleClientId) throw new ApiError(503, 'La entrada con Google no está configurada');

    let google: { sub: string; email: string; name?: string; picture?: string };
    try {
      const permiso = await new OAuth2Client(env.googleClientId).getTokenInfo(accessToken);
      if (permiso.aud !== env.googleClientId || !permiso.sub || !permiso.email || !permiso.email_verified) throw new Error('permiso ajeno');
      const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } });
      const info = r.ok ? ((await r.json()) as { sub?: string; name?: string; picture?: string }) : {};
      google = { sub: permiso.sub, email: permiso.email.toLowerCase(), ...(info.sub === permiso.sub ? { name: info.name, picture: info.picture } : {}) };
    } catch {
      throw new ApiError(401, 'Google no confirmó tu cuenta. Intenta de nuevo.');
    }

    let user = await prisma.usuario.findUnique({ where: { googleId: google.sub }, include: { empresa: { select: { nombre: true, estado: true } } } });
    if (!user) {
      const existente = await prisma.usuario.findFirst({
        where: { correo: mismoCorreo(google.email), estado: { not: 'CERRADO' }, rol: { not: 'SUPER_ADMIN' } },
        orderBy: { fechaIngreso: 'asc' },
      });
      // Si alguien dejó un registro sin confirmar con este correo, su contraseña deja de servir:
      // quien demostró ser dueño del correo es quien entra con Google.
      const sinConfirmar = existente?.rol === 'CLIENTE' && !existente.emailVerificado;
      user = existente
        ? await prisma.usuario.update({
            where: { id: existente.id },
            data: {
              googleId: google.sub, emailVerificado: true, fotoPerfil: existente.fotoPerfil ?? google.picture,
              ...(sinConfirmar ? { password: await hashPassword(crypto.randomUUID()), sesionVersion: { increment: 1 } } : {}),
            },
            include: { empresa: { select: { nombre: true, estado: true } } },
          })
        : await prisma.usuario.create({
            data: {
              correo: google.email, googleId: google.sub, nombreCompleto: google.name || google.email.split('@')[0],
              ci: `GOOGLE-${google.sub}`, password: await hashPassword(crypto.randomUUID()),
              rol: 'CLIENTE', debeCambiarPass: false, emailVerificado: true, fotoPerfil: google.picture,
            },
            include: { empresa: { select: { nombre: true, estado: true } } },
          });
    }
    if (user.estado !== 'ACTIVO' || (user.empresa && user.empresa.estado !== 'ACTIVO')) this.explicarBloqueo(user);
    return { id: user.id, sesionVersion: user.sesionVersion };
  },

  // ═══════════════════ Crear cuenta ═══════════════════

  async registrarCliente(d: { correo: string; password: string; nombreCompleto: string }) {
    const existentes = await prisma.usuario.findMany({ where: { correo: mismoCorreo(d.correo), estado: { not: 'CERRADO' } } });

    // Quien trabaja en una tienda también puede ser cliente: es otra cuenta, y la del trabajo no se toca.
    const deTrabajo = (u: Usuario) => !!u.empresaId && u.rol !== 'OWNER_PRINCIPAL';
    const sinConfirmar = existentes.find((u) => u.rol === 'CLIENTE' && !u.emailVerificado && !u.empresaId);
    if (existentes.some((u) => u !== sinConfirmar && !deTrabajo(u))) {
      throw new ApiError(409, 'Ese correo ya tiene una cuenta. Entra con tu contraseña o recupérala.', { codigo: 'CORREO_EN_USO' });
    }

    const datos = { password: await hashPassword(d.password), nombreCompleto: d.nombreCompleto };
    const user = sinConfirmar
      ? await prisma.usuario.update({ where: { id: sinConfirmar.id }, data: datos })
      : await prisma.usuario.create({
          data: { ...datos, correo: d.correo, ci: `CLIENTE-${crypto.randomUUID()}`, rol: 'CLIENTE', debeCambiarPass: false, emailVerificado: false },
        });
    await this.enviarPinVerificacion(user);
  },

  async enviarPinVerificacion(user: Pick<Usuario, 'id' | 'correo' | 'nombreCompleto'>) {
    frenoEnvio.revisar(user.correo);
    frenoEnvio.sumar(user.correo);
    const pin = generarPin();
    await prisma.usuario.update({ where: { id: user.id }, data: { verificationPin: pin, verificationPinExpires: venceEn(MINUTOS_PIN) } });
    await correoService.pinVerificacion(user.correo, pin, user.nombreCompleto.split(' ')[0]);
  },

  async reenviarVerificacion(correo: string) {
    const user = await prisma.usuario.findFirst({ where: { correo: mismoCorreo(correo), rol: 'CLIENTE', emailVerificado: false } });
    if (user) await this.enviarPinVerificacion(user);
  },

  async verificarCorreo(correo: string, pin: string) {
    frenoPin.revisar(`verificar:${correo}`);
    const user = await prisma.usuario.findFirst({ where: { correo: mismoCorreo(correo), rol: 'CLIENTE', emailVerificado: false } });
    this.exigirPin(`verificar:${correo}`, pin, user?.verificationPin, user?.verificationPinExpires);
    return prisma.usuario.update({
      where: { id: user!.id },
      data: { emailVerificado: true, verificationPin: null, verificationPinExpires: null },
      select: { id: true, sesionVersion: true },
    });
  },

  exigirPin(clave: string, pin: string, guardado?: string | null, vence?: Date | null) {
    if (!guardado || !iguales(guardado, pin)) {
      frenoPin.sumar(clave);
      throw new ApiError(400, 'El código no es correcto');
    }
    if (!vence || vence < new Date()) throw new ApiError(400, 'El código ya venció. Pide uno nuevo.', { codigo: 'PIN_VENCIDO' });
    frenoPin.limpiar(clave);
  },

  // ═══════════════════ Recuperar contraseña ═══════════════════

  /** No dice si el correo existe: eso permitiría averiguar quién tiene cuenta. */
  async pedirPin(correo: string) {
    frenoEnvio.revisar(correo);
    frenoEnvio.sumar(correo);
    const where = { correo: mismoCorreo(correo), estado: 'ACTIVO' as const };
    const pin = generarPin();
    const { count } = await prisma.usuario.updateMany({ where, data: { resetPin: pin, resetPinExpires: venceEn(MINUTOS_PIN) } });
    if (count) await correoService.pinRecuperacion(correo, pin);
  },

  async verificarPin(correo: string, pin: string) {
    const clave = `recuperar:${correo}`;
    frenoPin.revisar(clave);
    const user = await prisma.usuario.findFirst({ where: { correo: mismoCorreo(correo), estado: 'ACTIVO', resetPin: { not: null } } });
    this.exigirPin(clave, pin, user?.resetPin, user?.resetPinExpires);
  },

  async restablecer(correo: string, pin: string, nueva: string) {
    await this.verificarPin(correo, pin);
    const cuentas = await prisma.usuario.findMany({ where: { correo: mismoCorreo(correo), estado: 'ACTIVO', resetPin: pin }, select: { id: true } });
    for (const c of cuentas) {
      await cambiarContrasena(c.id, nueva, { resetPin: null, resetPinExpires: null, debeCambiarPass: false, emailVerificado: true });
    }
    frenoEntrada.limpiar(correo);
  },

  // ═══════════════════ Con la sesión abierta ═══════════════════

  async primerIngreso(userId: string, nueva: string) {
    const user = await prisma.usuario.findUniqueOrThrow({ where: { id: userId } });
    if (!user.debeCambiarPass) throw new ApiError(400, 'Tu contraseña ya fue cambiada. Cámbiala desde tu perfil.');
    if (nueva === user.ci) throw new ApiError(400, 'Elige una contraseña distinta a tu CI');
    return cambiarContrasena(userId, nueva, { debeCambiarPass: false });
  },

  async cambiarContrasena(userId: string, actual: string, nueva: string) {
    const user = await prisma.usuario.findUniqueOrThrow({ where: { id: userId } });
    if (!(await comparePassword(actual, user.password))) throw new ApiError(400, 'La contraseña actual no es correcta', { campo: 'contrasenaActual' });
    return cambiarContrasena(userId, nueva);
  },

  /** Teléfono y edad los cambia cada quien. El nombre del personal lo cambia quien administra la tienda. */
  async actualizarPerfil(userId: string, d: { nombreCompleto?: string; telefono?: string | null; edad?: number | null }) {
    const { rol, nombreCompleto } = await prisma.usuario.findUniqueOrThrow({ where: { id: userId }, select: { rol: true, nombreCompleto: true } });
    const cambiaNombre = !!d.nombreCompleto && d.nombreCompleto !== nombreCompleto;
    if (cambiaNombre && !['OWNER_PRINCIPAL', 'CLIENTE', 'SUPER_ADMIN'].includes(rol)) {
      throw new ApiError(403, 'Tu nombre lo cambia quien administra tu tienda', { campo: 'nombreCompleto' });
    }
    return mostrarPerfil(await prisma.usuario.update({ where: { id: userId }, data: d, select: PERFIL }));
  },

  async actualizarFoto(userId: string, foto: string | null) {
    const { fotoPerfil: anterior } = await prisma.usuario.findUniqueOrThrow({ where: { id: userId }, select: { fotoPerfil: true } });
    const nueva = foto ? await fotosService.guardar(foto) : null;
    await prisma.usuario.update({ where: { id: userId }, data: { fotoPerfil: nueva } });
    await fotosService.borrar(anterior);
    return nueva;
  },

  // ═══════════════════ Crear mi negocio ═══════════════════

  /**
   * Convierte a un cliente en dueño de una tienda, que funciona desde ese momento y sin pagar.
   * Los días gratis son una vez por persona: quien ya los tuvo, u otra tienda con ese mismo
   * WhatsApp, empieza con su primer pago.
   */
  async crearNegocio(userId: string, d: { nombre: string; telefono: string; ciudad?: string | null; planId: string }) {
    const plan = await prisma.planSuscripcion.findFirst({ where: { id: d.planId, visible: true } });
    if (!plan) throw new ApiError(400, 'Elige un plan', { campo: 'planId' });
    const { diasPrueba } = await ajustesService.leer();

    const usuario = await prisma.$transaction(async (tx) => {
      // Cambiar el rol primero aparta la cuenta: tocar dos veces el botón no crea dos tiendas.
      const { count } = await tx.usuario.updateMany({ where: { id: userId, rol: 'CLIENTE' }, data: { rol: 'OWNER_PRINCIPAL' } });
      if (!count) throw new ApiError(409, 'Esta cuenta ya pertenece a una tienda. Para abrir otra, crea una cuenta con un correo distinto.');

      const { pruebaUsada } = await tx.usuario.findUniqueOrThrow({ where: { id: userId }, select: { pruebaUsada: true } });
      const [mismoNumero] = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "Sucursal" WHERE right(regexp_replace("telefono", '[^0-9]', '', 'g'), 8) = ${d.telefono.replace(/\D/g, '').slice(-8)} LIMIT 1`;
      const conPrueba = diasPrueba > 0 && !pruebaUsada && !mismoNumero;

      // De a una: dos tiendas con el mismo nombre no pueden quedarse con la misma dirección
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('enlace'))`;
      const empresa = await tx.empresa.create({
        data: { nombre: d.nombre, enlace: await enlaceLibre(d.nombre, tx), planId: plan.id, ...(conPrueba ? { cobro: 'PRUEBA', venceEl: sumarDias(hoyReloj(), diasPrueba) } : { cobro: 'SIN_ACTIVAR' }) },
      });
      const sucursal = await tx.sucursal.create({ data: { nombre: 'Casa matriz', empresaId: empresa.id, telefono: d.telefono, ciudad: d.ciudad } });
      return tx.usuario.update({
        where: { id: userId },
        data: { empresaId: empresa.id, sucursalId: sucursal.id, telefono: d.telefono, pruebaUsada: pruebaUsada || conPrueba },
        select: PERFIL,
      });
    });

    const perfil = await mostrarPerfil(usuario);
    void this.avisarNegocioNuevo(perfil, plan.nombre).catch((e) => console.error('Correos del negocio nuevo:', e));
    return perfil;
  },

  async avisarNegocioNuevo(dueno: Awaited<ReturnType<typeof mostrarPerfil>>, plan: string) {
    const jefes = await prisma.usuario.findMany({ where: { rol: 'SUPER_ADMIN', estado: 'ACTIVO' }, select: { correo: true } });
    const tienda = dueno.empresa!.nombre;
    await Promise.all([
      correoService.negocioCreado(dueno.correo, { nombre: dueno.nombreCompleto.split(' ')[0], tienda, venceEl: dueno.empresa!.suscripcion.venceEl }),
      ...jefes.map((j) => correoService.negocioNuevo(j.correo, { tienda, plan, dueno: dueno.nombreCompleto, correo: dueno.correo, telefono: dueno.telefono ?? '' })),
    ]);
  },
};
