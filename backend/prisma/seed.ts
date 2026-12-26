// backend/prisma/seed.ts
//
// Lo mínimo para que el sistema funcione: los planes y el super administrador.
// Se puede ejecutar cuantas veces haga falta: solo crea lo que falta y pone al día datos de versiones anteriores.

import { randomBytes } from 'crypto';
import { hashPassword } from '../src/config/auth';
import { baseLocal } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { PREDETERMINADOS } from '../src/services/ajustes.service';
import { enlaceLibre } from '../src/services/tienda.service';
import { hoyReloj } from '../src/shared/fechas';
import { textoDeBusqueda } from '../src/shared/ropa';
import { sumarDias } from '../src/shared/suscripcion';

const PLANES = [
  // Ya no se ofrece: ahora se empieza con días gratis de un plan completo. Para volver a usarlo, ponle precio en Super Admin.
  { id: 'plan-semilla', nombre: 'Plan Semilla', precioBsMensual: 0, limitePrendas: 500, limiteSucursal: 1, limiteEmpleados: 2, accesoWeb: false, visible: false },
  { id: 'plan-crecimiento', nombre: 'Plan Crecimiento', precioBsMensual: 100, precioBsTrimestral: 270, precioBsAnual: 1000, limitePrendas: 3000, limiteSucursal: 3, limiteEmpleados: 10, accesoWeb: true },
  // 999 sucursales o empleados significa "sin límite"
  { id: 'plan-corporativo', nombre: 'Plan Corporativo', precioBsMensual: 250, precioBsAnual: 2500, limitePrendas: 15000, limiteSucursal: 999, limiteEmpleados: 999, accesoWeb: true },
];

/** Tiendas de antes de que hubiera cobro: ninguna se corta de golpe, todas empiezan con sus días gratis. */
async function ponerAlDiaElCobro() {
  // El plan gratis dejó de existir, y ya nadie espera a que lo aprueben
  await prisma.planSuscripcion.updateMany({ where: { precioBsMensual: { lte: 0 }, visible: true }, data: { visible: false } });
  await prisma.empresa.updateMany({ where: { estado: 'PENDIENTE' }, data: { estado: 'ACTIVO' } });
  await prisma.usuario.updateMany({ where: { estado: 'PENDIENTE' }, data: { estado: 'ACTIVO' } });

  const sinCobro = { cobro: null };
  await prisma.usuario.updateMany({ where: { rol: 'OWNER_PRINCIPAL', empresa: sinCobro }, data: { pruebaUsada: true } });
  await prisma.empresa.updateMany({ where: { ...sinCobro, plan: { precioBsMensual: { lte: 0 } } }, data: { planId: 'plan-crecimiento' } });
  const { count } = await prisma.empresa.updateMany({ where: sinCobro, data: { cobro: 'PRUEBA', venceEl: sumarDias(hoyReloj(), PREDETERMINADOS.diasPrueba) } });
  if (count) console.log(`Tiendas de antes con ${PREDETERMINADOS.diasPrueba} días gratis: ${count}. Si alguna ya te pagó, regístralo en Super Admin, Tiendas.`);
}

/** Lo que hace falta para encontrar en la web lo guardado antes de que se pudiera buscar así. */
async function ponerAlDiaLaBusqueda() {
  for (const { id, nombre } of await prisma.empresa.findMany({ where: { enlace: null }, orderBy: { fechaRegistro: 'asc' } })) {
    await prisma.empresa.update({ where: { id }, data: { enlace: await enlaceLibre(nombre, prisma) } });
  }
  for (let faltan; (faltan = await prisma.prenda.findMany({ where: { busqueda: null }, take: 500 })).length;) {
    await prisma.$transaction(faltan.map((p) => prisma.prenda.update({ where: { id: p.id }, data: { busqueda: textoDeBusqueda(p), actualizadoEn: p.actualizadoEn } })));
  }
}

export async function sembrar() {
  for (const plan of PLANES) {
    await prisma.planSuscripcion.upsert({ where: { id: plan.id }, update: {}, create: plan });
  }

  // Prendas guardadas antes de que existiera precioFinal
  await prisma.$executeRaw`UPDATE "Prenda" SET "precioFinal" = COALESCE(NULLIF("rebaja", 0), "precio") WHERE "precioFinal" = 0`;
  // La app anterior guardaba la ruta de la foto dentro del celular: ningún navegador puede abrirla
  await prisma.prenda.updateMany({ where: { foto: { startsWith: 'file:' } }, data: { foto: null } });
  await prisma.usuario.updateMany({ where: { fotoPerfil: { startsWith: 'file:' } }, data: { fotoPerfil: null } });
  await ponerAlDiaElCobro();
  await ponerAlDiaLaBusqueda();

  if (await prisma.usuario.findFirst({ where: { rol: 'SUPER_ADMIN' }, select: { id: true } })) {
    console.log('Planes y super administrador: ya estaban listos.');
    return;
  }
  const correo = (process.env.SUPERADMIN_CORREO || 'admin@sistema.com').toLowerCase();
  // En una base de internet nunca queda una contraseña que cualquiera conoce
  const password = process.env.SUPERADMIN_PASSWORD || (baseLocal ? 'admin123' : randomBytes(12).toString('base64url'));
  await prisma.usuario.create({
    data: {
      nombreCompleto: 'Super Administrador', ci: 'ADMIN-000', correo, password: await hashPassword(password),
      rol: 'SUPER_ADMIN', debeCambiarPass: false, emailVerificado: true,
    },
  });
  console.log(`Super administrador creado: ${correo}${process.env.SUPERADMIN_PASSWORD ? '' : ` / ${password} (${baseLocal ? 'cámbiala al entrar' : 'anótala: no se vuelve a mostrar'})`}`);
}

if (require.main === module) {
  sembrar()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
