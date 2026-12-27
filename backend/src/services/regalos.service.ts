// backend/src/services/regalos.service.ts
//
// El Super Admin abre una tienda gratis para otra persona, tenga o no cuenta en Wearti.

import { generarClave, hashPassword } from '../config/auth';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { mismoCorreo } from '../shared/helpers';
import { aDia } from '../shared/suscripcion';
import { correoService } from './correo.service';
import { abrirTienda } from './tienda.service';

export interface Regalo {
  correo: string;
  /** Solo hace falta si la persona todavía no tiene cuenta. */
  nombreCompleto?: string | null;
  nombre: string;
  telefono: string;
  planId: string;
  /** Último día gratis (AAAA-MM-DD). null = para siempre. */
  hasta: string | null;
}

/** La cuenta con la que esa persona podría tener una tienda. Trabajar en la de otro no cuenta: es otra cuenta con el mismo correo. */
async function cuentaDe(correo: string, db: Pick<typeof prisma, 'usuario'>) {
  const cuentas = await db.usuario.findMany({
    where: { correo: mismoCorreo(correo), rol: { in: ['CLIENTE', 'OWNER_PRINCIPAL'] }, estado: { not: 'CERRADO' } },
    include: { empresa: { select: { id: true, nombre: true } } },
  });
  const cuenta = cuentas.find((c) => c.empresa) ?? cuentas[0];
  const estado = !cuenta ? 'NUEVA' : cuenta.empresa ? 'CON_TIENDA' : cuenta.estado !== 'ACTIVO' ? 'BLOQUEADA' : 'CON_CUENTA';
  return { cuenta, estado } as const;
}

export const regalosService = {
  /** Antes de regalar: si ese correo ya tiene cuenta, o ya tiene tienda. */
  async quienEs(correo: string) {
    const { cuenta, estado } = await cuentaDe(correo, prisma);
    return { estado, nombre: cuenta?.nombreCompleto ?? null, telefono: cuenta?.telefono ?? null, tienda: cuenta?.empresa ?? null };
  },

  /** Devuelve la contraseña inicial solo si hizo falta una: no se guarda en ningún lado y no se puede volver a ver. */
  async regalar(d: Regalo) {
    const plan = await prisma.planSuscripcion.findUnique({ where: { id: d.planId } });
    if (!plan) throw new ApiError(404, 'No encontramos ese plan', { campo: 'planId' });
    const inicial = generarClave();
    const password = await hashPassword(inicial);

    const { empresa, conClave, nombre } = await prisma.$transaction(async (tx) => {
      // Se aparta primero y se mira después: tocar dos veces el botón no crea dos tiendas
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('enlace'))`;
      const { cuenta, estado } = await cuentaDe(d.correo, tx);
      if (estado === 'CON_TIENDA') throw new ApiError(409, `Ese correo ya tiene ${cuenta!.empresa!.nombre}. Ábrela en Tiendas y toca “Dar gratis”.`, { campo: 'correo' });
      if (estado === 'BLOQUEADA') throw new ApiError(409, 'Esa cuenta está bloqueada. Desbloquéala en Personas y vuelve a intentar.', { campo: 'correo' });
      if (!cuenta && !d.nombreCompleto) throw new ApiError(400, 'Escribe el nombre de la persona', { campo: 'nombreCompleto' });

      // Quien ya usa su cuenta entra con su contraseña de siempre. Una sin confirmar pudo crearla cualquiera: recibe otra.
      const conClave = !cuenta || !cuenta.emailVerificado || cuenta.debeCambiarPass;
      const empresa = await abrirTienda(tx, d, d.hasta ? { cobro: 'PRUEBA', venceEl: aDia(d.hasta) } : { cobro: 'CORTESIA' });
      const datos = {
        rol: 'OWNER_PRINCIPAL', empresaId: empresa.id, sucursalId: empresa.sucursalId, telefono: d.telefono, pruebaUsada: true,
        ...(conClave ? { password, debeCambiarPass: true, emailVerificado: true } : {}),
      } as const;
      const dueno = cuenta
        ? await tx.usuario.update({ where: { id: cuenta.id }, data: { ...datos, ...(conClave ? { sesionVersion: { increment: 1 } } : {}) } })
        : await tx.usuario.create({ data: { ...datos, password, correo: d.correo, nombreCompleto: d.nombreCompleto!, ci: `CLIENTE-${crypto.randomUUID()}` } });
      return { empresa, conClave, nombre: dueno.nombreCompleto };
    });

    const clave = conClave ? inicial : null;
    void correoService.tiendaRegalada(d.correo, { nombre: nombre.split(' ')[0], tienda: d.nombre, plan: plan.nombre, hasta: d.hasta, clave });
    return { id: empresa.id, clave };
  },

  /** Si se perdió la contraseña inicial. Deja de poderse en cuanto la persona entra y elige la suya. */
  async otraClave(empresaId: string) {
    const clave = generarClave();
    const { count } = await prisma.usuario.updateMany({
      where: { empresaId, rol: 'OWNER_PRINCIPAL', debeCambiarPass: true },
      data: { password: await hashPassword(clave), sesionVersion: { increment: 1 } },
    });
    if (!count) throw new ApiError(409, 'Esa persona ya entró y eligió su contraseña. Si la olvidó, puede recuperarla desde Entrar.');
    return { clave };
  },
};
