// backend/src/services/superadmin.service.ts

import { PlanSuscripcion, Prisma, Rol } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ApiError } from '../shared/errores';
import { redondear } from '../shared/esquemas';
import { desdeBolivia, hoyReloj, inicioDeMes, rangoDeDias } from '../shared/fechas';
import { ciReal } from '../shared/helpers';
import { aDia, sumarDias, suscripcionDe, textoDia, type Situacion } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';
import { correoService } from './correo.service';
import { fotosService } from './fotos.service';
import { planPublico } from './planes.service';

export interface DatosPlan {
  nombre: string;
  precioBsMensual: number;
  precioBsTrimestral: number | null;
  precioBsAnual: number | null;
  rebajaPct: number;
  rebajaHasta: string | null;
  limitePrendas: number;
  limiteSucursal: number;
  limiteEmpleados: number;
  accesoWeb: boolean;
  novedad: string | null;
  visible: boolean;
}

const MESES_DE_COBROS = 12;

/** Como qué está alguien en Wearti: abrió una tienda, es cliente, o lo agregó una tienda a su equipo. */
export const TIPOS = ['NEGOCIO', 'CLIENTE', 'PERSONAL'] as const;
export type Tipo = (typeof TIPOS)[number];
export interface FiltrosUsuario { buscar?: string; tipo?: Tipo; rol?: Rol; desde?: string; hasta?: string }

const TIPO = Prisma.sql`CASE u."rol" WHEN 'OWNER_PRINCIPAL' THEN 'NEGOCIO' WHEN 'CLIENTE' THEN 'CLIENTE' ELSE 'PERSONAL' END`;
/** Quien abre una tienda primero crea su cuenta de cliente: como negocio cuenta desde que la abrió. */
const REGISTRO = Prisma.sql`COALESCE(CASE WHEN u."rol" = 'OWNER_PRINCIPAL' THEN e."fechaRegistro" END, u."fechaIngreso")`;

/** El plan con todo lo que se puede editar, además de cómo lo ve la gente. */
const planEditable = (p: PlanSuscripcion & { _count: { empresas: number } }) => ({
  ...planPublico(p),
  precioBsMensual: p.precioBsMensual, precioBsTrimestral: p.precioBsTrimestral, precioBsAnual: p.precioBsAnual,
  rebajaPct: p.rebajaPct, rebajaHasta: p.rebajaHasta && textoDia(p.rebajaHasta),
  tiendas: p._count.empresas,
});

async function exigirEmpresa(id: string) {
  const empresa = await prisma.empresa.findUnique({
    where: { id },
    include: { usuarios: { where: { rol: 'OWNER_PRINCIPAL' }, select: { id: true, correo: true } } },
  });
  if (!empresa) throw new ApiError(404, 'No encontramos esa tienda');
  return { ...empresa, dueno: empresa.usuarios[0] as { id: string; correo: string } | undefined };
}

async function exigirUsuario(id: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id } });
  if (!usuario || usuario.rol === 'SUPER_ADMIN') throw new ApiError(404, 'No encontramos a esa persona');
  return usuario;
}

export const superAdminService = {
  async resumen() {
    const hoy = hoyReloj();
    const mes = (atras: number) => new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - atras, 1));
    const inicios = Array.from({ length: MESES_DE_COBROS }, (_, i) => mes(MESES_DE_COBROS - 1 - i));

    const [empresas, personal, clientes, prendas, planes, cobros, ultimosPagos, registros] = await Promise.all([
      this.empresas(),
      prisma.usuario.count({ where: { empresaId: { not: null }, estado: { not: 'CERRADO' } } }),
      prisma.usuario.count({ where: { rol: 'CLIENTE', estado: { not: 'CERRADO' } } }),
      prisma.prenda.count({ where: { estadoVenta: { not: 'VENDIDO' } } }),
      prisma.planSuscripcion.findMany({ select: { id: true, nombre: true }, orderBy: { precioBsMensual: 'asc' } }),
      prisma.$queryRaw<{ mes: Date; monto: number; pagos: number }[]>`
        SELECT date_trunc('month', "fecha" - interval '4 hours') AS mes, SUM("monto") AS monto, COUNT(*)::int AS pagos
        FROM "PagoPlan" WHERE "fecha" >= (${desdeBolivia(inicios[0])}::timestamptz AT TIME ZONE 'UTC') GROUP BY 1`,
      prisma.pagoPlan.findMany({ select: { id: true, fecha: true, tienda: true, plan: true, meses: true, monto: true, empresaId: true }, orderBy: { fecha: 'desc' }, take: 6 }),
      this.registros(),
    ]);

    const tiendas: Record<Situacion | 'SUSPENDIDA', number> = { PRUEBA: 0, ACTIVA: 0, GRACIA: 0, PAUSA: 0, SIN_ACTIVAR: 0, CORTESIA: 0, SUSPENDIDA: 0 };
    for (const e of empresas) tiendas[e.estado === 'ACTIVO' ? e.suscripcion.situacion : 'SUSPENDIDA']++;
    const porMes = new Map(cobros.map((c) => [c.mes.getTime(), c]));
    return {
      tiendas, personal, clientes, prendas, ultimosPagos, registros,
      cobros: inicios.map((inicio) => ({ desde: textoDia(inicio), monto: redondear(porMes.get(inicio.getTime())?.monto ?? 0), pagos: porMes.get(inicio.getTime())?.pagos ?? 0 })),
      planes: planes.map((p) => ({ ...p, tiendas: empresas.filter((e) => e.plan.id === p.id && e.estado === 'ACTIVO').length })),
    };
  },

  // ═══════════════════ Tiendas ═══════════════════

  async empresas() {
    const [empresas, { diasGracia }] = await Promise.all([
      prisma.empresa.findMany({
        select: {
          id: true, nombre: true, estado: true, fechaRegistro: true, cobro: true, venceEl: true,
          plan: { select: { id: true, nombre: true, limitePrendas: true, limiteSucursal: true, limiteEmpleados: true } },
          usuarios: { where: { rol: 'OWNER_PRINCIPAL' }, select: { id: true, nombreCompleto: true, correo: true, telefono: true, ci: true, estado: true } },
          _count: {
            select: {
              sucursales: true, ventas: true, pagos: true,
              usuarios: { where: { estado: { not: 'CERRADO' }, rol: { not: 'OWNER_PRINCIPAL' } } },
              prendas: { where: { estadoVenta: { not: 'VENDIDO' } } },
            },
          },
        },
        orderBy: { fechaRegistro: 'desc' },
      }),
      ajustesService.leer(),
    ]);
    return empresas.map(({ usuarios: [dueno], cobro, venceEl, _count, ...e }) => ({
      ...e,
      suscripcion: suscripcionDe({ cobro, venceEl }, diasGracia),
      dueno: dueno ? { ...dueno, ci: ciReal(dueno.ci) } : null,
      tiene: { sucursales: _count.sucursales, empleados: _count.usuarios, prendas: _count.prendas, ventas: _count.ventas, pagos: _count.pagos },
    }));
  },

  /**
   * Borra una tienda con todos sus datos y devuelve a quien la creó a cliente, con su
   * cuenta abierta. Sus pagos quedan para las cuentas de la plataforma.
   */
  async darDeBaja(id: string, motivo?: string) {
    const empresa = await exigirEmpresa(id);
    const [prendas, personal] = await Promise.all([
      prisma.prenda.findMany({ where: { empresaId: id, foto: { not: null } }, select: { foto: true } }),
      prisma.usuario.findMany({ where: { empresaId: id, id: { not: empresa.dueno?.id } }, select: { fotoPerfil: true } }),
    ]);

    await prisma.$transaction([
      prisma.pagoVenta.deleteMany({ where: { venta: { empresaId: id } } }),
      prisma.detalleVenta.deleteMany({ where: { venta: { empresaId: id } } }),
      prisma.venta.deleteMany({ where: { empresaId: id } }),
      prisma.prenda.deleteMany({ where: { empresaId: id } }),
      ...(empresa.dueno
        ? [prisma.usuario.update({
            where: { id: empresa.dueno.id },
            data: { rol: 'CLIENTE', estado: 'ACTIVO', empresaId: null, sucursalId: null, pruebaUsada: true, sesionVersion: { increment: 1 } },
          })]
        : []),
      prisma.usuario.deleteMany({ where: { empresaId: id } }),
      prisma.sucursal.deleteMany({ where: { empresaId: id } }),
      prisma.empresa.delete({ where: { id } }),
    ]);

    await fotosService.borrar(...prendas.map((p) => p.foto), ...personal.map((p) => p.fotoPerfil));
    if (empresa.dueno) void correoService.baja(empresa.dueno.correo, empresa.nombre, motivo);
  },

  /** Suspender corta el acceso de todo el equipo sin borrar nada. */
  async cambiarEstadoEmpresa(id: string, estado: 'ACTIVO' | 'BLOQUEADO') {
    await exigirEmpresa(id);
    await prisma.empresa.update({ where: { id }, data: { estado } });
  },

  async cambiarPlan(id: string, planId: string) {
    await exigirEmpresa(id);
    if (!(await prisma.planSuscripcion.count({ where: { id: planId } }))) throw new ApiError(404, 'No encontramos ese plan');
    await prisma.empresa.update({ where: { id }, data: { planId } });
  },

  // ═══════════════════ Personas ═══════════════════

  /** Todas las cuentas, desde la que se registró último. `conteos` dice cuántas hay de cada tipo con esa misma búsqueda. */
  async usuarios(f: FiltrosUsuario, pagina: number, porPagina: number) {
    const rango = rangoDeDias(f.desde, f.hasta);
    const contiene = `%${f.buscar?.replace(/[\\%_]/g, '\\$&')}%`;
    const cuentas = Prisma.sql`FROM "Usuario" u LEFT JOIN "Empresa" e ON e."id" = u."empresaId" WHERE ${Prisma.join([
      Prisma.sql`u."rol" <> 'SUPER_ADMIN' AND u."estado" <> 'CERRADO'`,
      ...(rango?.gte ? [Prisma.sql`${REGISTRO} >= (${rango.gte}::timestamptz AT TIME ZONE 'UTC')`] : []),
      ...(rango?.lt ? [Prisma.sql`${REGISTRO} < (${rango.lt}::timestamptz AT TIME ZONE 'UTC')`] : []),
      ...(f.buscar ? [Prisma.sql`(u."nombreCompleto" ILIKE ${contiene} OR u."correo" ILIKE ${contiene} OR u."telefono" ILIKE ${contiene} OR u."ci" ILIKE ${contiene} OR e."nombre" ILIKE ${contiene})`] : []),
    ], ' AND ')}`;
    const elegidas = Prisma.sql`${cuentas}
      ${f.tipo ? Prisma.sql`AND ${TIPO} = ${f.tipo}` : Prisma.empty} ${f.rol ? Prisma.sql`AND u."rol"::text = ${f.rol}` : Prisma.empty}`;

    const [filas, [{ total }], grupos] = await Promise.all([
      prisma.$queryRaw<{ id: string; registro: Date }[]>`SELECT u."id", ${REGISTRO} AS registro ${elegidas} ORDER BY 2 DESC, 1 LIMIT ${porPagina} OFFSET ${(pagina - 1) * porPagina}`,
      prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total ${elegidas}`,
      prisma.$queryRaw<{ tipo: Tipo; cuantas: number }[]>`SELECT ${TIPO} AS tipo, COUNT(*)::int AS cuantas ${cuentas} GROUP BY 1`,
    ]);
    const personas = await prisma.usuario.findMany({
      where: { id: { in: filas.map((x) => x.id) } },
      select: {
        id: true, nombreCompleto: true, correo: true, ci: true, telefono: true, fechaIngreso: true, fotoPerfil: true,
        estado: true, rol: true, googleId: true, emailVerificado: true, empresa: { select: { nombre: true } },
      },
    });
    // La misma persona puede trabajar en una tienda y ser cliente, o trabajar en dos: son cuentas aparte con el mismo correo
    const mismas = await prisma.usuario.findMany({
      where: { correo: { in: personas.map((p) => p.correo) }, estado: { not: 'CERRADO' } },
      select: { id: true, correo: true, rol: true, empresa: { select: { nombre: true } } },
    });
    const conteos: Record<Tipo, number> = { NEGOCIO: 0, CLIENTE: 0, PERSONAL: 0 };
    for (const g of grupos) conteos[g.tipo] = g.cuantas;
    return {
      items: filas.map(({ id, registro }) => {
        const { googleId, ...u } = personas.find((p) => p.id === id)!;
        return {
          ...u, registro, ci: ciReal(u.ci), conGoogle: !!googleId,
          otras: mismas.filter((m) => m.correo === u.correo && m.id !== id).map((m) => ({ rol: m.rol, empresa: m.empresa?.nombre ?? null })),
        };
      }),
      total, pagina, porPagina, conteos,
    };
  },

  /** Cuántos negocios y clientes nuevos hubo, y los últimos que llegaron. El personal lo agrega cada tienda: no se registra. */
  async registros() {
    const hoy = hoyReloj();
    const lunes = sumarDias(hoy, -((hoy.getUTCDay() + 6) % 7)); // las semanas empiezan en lunes, como en los filtros de la web
    const contar = async (desde: Date) => {
      const [negocios, clientes] = await Promise.all([
        prisma.empresa.count({ where: { fechaRegistro: { gte: desde } } }),
        prisma.usuario.count({ where: { rol: 'CLIENTE', estado: { not: 'CERRADO' }, fechaIngreso: { gte: desde } } }),
      ]);
      return { negocios, clientes };
    };
    const [deHoy, semana, mes, ultimos] = await Promise.all([
      contar(desdeBolivia(hoy)),
      contar(desdeBolivia(lunes)),
      contar(inicioDeMes()),
      prisma.$queryRaw<{ id: string; nombre: string; tienda: string | null; tipo: Tipo; registro: Date }[]>`
        SELECT u."id", u."nombreCompleto" AS nombre, e."nombre" AS tienda, ${TIPO} AS tipo, ${REGISTRO} AS registro
        FROM "Usuario" u LEFT JOIN "Empresa" e ON e."id" = u."empresaId"
        WHERE u."rol" IN ('OWNER_PRINCIPAL', 'CLIENTE') AND u."estado" <> 'CERRADO'
        ORDER BY 5 DESC, 1 LIMIT 5`,
    ]);
    return { hoy: deHoy, semana, mes, ultimos };
  },

  async cambiarEstadoUsuario(id: string, estado: 'ACTIVO' | 'BLOQUEADO') {
    await exigirUsuario(id);
    await prisma.usuario.update({ where: { id }, data: { estado } });
  },

  async eliminarCliente(id: string) {
    const usuario = await exigirUsuario(id);
    if (usuario.rol !== 'CLIENTE') throw new ApiError(409, 'Solo se pueden eliminar clientes. El personal se administra desde su tienda.');
    await prisma.usuario.delete({ where: { id } });
    await fotosService.borrar(usuario.fotoPerfil);
  },

  // ═══════════════════ Planes ═══════════════════

  /** Todos, también los que no se ofrecen. */
  async planes() {
    const planes = await prisma.planSuscripcion.findMany({ include: { _count: { select: { empresas: true } } }, orderBy: { precioBsMensual: 'asc' } });
    return planes.map(planEditable);
  },

  async actualizarPlan(id: string, { rebajaHasta, ...datos }: DatosPlan) {
    if (!(await prisma.planSuscripcion.count({ where: { id } }))) throw new ApiError(404, 'No encontramos ese plan');
    if (!datos.visible && !(await prisma.planSuscripcion.count({ where: { id: { not: id }, visible: true } }))) {
      throw new ApiError(409, 'Es el único plan que se ofrece. Si lo ocultas, nadie podría abrir una tienda.', { campo: 'visible' });
    }
    // Sin rebaja tampoco queda su fecha: la próxima nacería vencida
    const hasta = datos.rebajaPct && rebajaHasta ? aDia(rebajaHasta) : null;
    return planEditable(await prisma.planSuscripcion.update({
      where: { id }, data: { ...datos, rebajaHasta: hasta }, include: { _count: { select: { empresas: true } } },
    }));
  },
};
