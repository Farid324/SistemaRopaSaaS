// backend/test/ayuda.ts

import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { Prisma, Rol } from '@prisma/client';
import { crearApp } from '../src/app';
import { hashPassword } from '../src/config/auth';
import { prisma } from '../src/config/prisma';
import { hoyReloj } from '../src/shared/fechas';
import { precioFinal } from '../src/shared/helpers';
import { textoDeBusqueda } from '../src/shared/ropa';
import { sumarDias, textoDia } from '../src/shared/suscripcion';

export { prisma };
export const CLAVE = 'clave-de-prueba';
export const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** Un día contado desde hoy en Bolivia: enDias(0) es hoy y enDias(-1), ayer. */
export const enDias = (n: number) => sumarDias(hoyReloj(), n);
export const diaEn = (n: number) => textoDia(enDias(n));

let servidor: Server;
let base = '';
let clave = '';
let n = 0;

export async function abrir() {
  clave ||= await hashPassword(CLAVE);
  for (const p of [
    { id: 'plan-semilla', nombre: 'Plan Semilla', precioBsMensual: 0, limitePrendas: 5, limiteSucursal: 1, limiteEmpleados: 2, accesoWeb: false, visible: false },
    { id: 'plan-crecimiento', nombre: 'Plan Crecimiento', precioBsMensual: 100, precioBsTrimestral: 270, limitePrendas: 3000, limiteSucursal: 3, limiteEmpleados: 10, accesoWeb: true },
    { id: 'plan-corporativo', nombre: 'Plan Corporativo', precioBsMensual: 250, precioBsAnual: 2500, limitePrendas: 15000, limiteSucursal: 999, limiteEmpleados: 999, accesoWeb: true },
  ]) await prisma.planSuscripcion.upsert({ where: { id: p.id }, update: {}, create: p });
  await new Promise<void>((listo) => { servidor = crearApp().listen(0, () => listo()); });
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
}

export async function cerrar() {
  await prisma.$disconnect();
  await new Promise((listo) => servidor.close(listo));
}

/** Un navegador de mentira: recuerda la cookie de sesión entre peticiones. */
export class Navegador {
  cookie = '';

  async pedir(metodo: string, ruta: string, cuerpo?: unknown): Promise<{ status: number; datos: any; cabeceras: Headers }> {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: { ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    for (const c of r.headers.getSetCookie()) this.cookie = c.split(';')[0];
    const texto = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.arrayBuffer();
    return { status: r.status, datos: texto, cabeceras: r.headers };
  }
  get(ruta: string) { return this.pedir('GET', ruta); }
  post(ruta: string, cuerpo: unknown = {}) { return this.pedir('POST', ruta, cuerpo); }
  put(ruta: string, cuerpo: unknown = {}) { return this.pedir('PUT', ruta, cuerpo); }
  borrar(ruta: string) { return this.pedir('DELETE', ruta); }
}

export async function entrar(correo: string, password = CLAVE) {
  const nav = new Navegador();
  const r = await nav.post('/api/sesion/entrar', { correo, password });
  if (r.status !== 200) throw new Error(`No entró ${correo}: ${r.status} ${JSON.stringify(r.datos)}`);
  return nav;
}

export async function crearUsuario(rol: Rol, datos: Partial<Prisma.UsuarioUncheckedCreateInput> = {}) {
  n++;
  return prisma.usuario.create({
    data: {
      nombreCompleto: `Persona ${n}`, ci: `CI-${process.pid}-${n}`, correo: `persona${n}.${process.pid}@prueba.test`,
      password: clave, rol, debeCambiarPass: false, emailVerificado: true, ...datos,
    },
  });
}

export async function crearEmpresa(planId = 'plan-crecimiento', sucursales = 2, datos: Partial<Prisma.EmpresaUncheckedCreateInput> = {}) {
  n++;
  const empresa = await prisma.empresa.create({ data: { nombre: `Tienda ${process.pid}-${n}`, enlace: `tienda-${process.pid}-${n}`, planId, cobro: 'PAGADO', venceEl: enDias(20), ...datos } });
  const sucs = [];
  for (let i = 0; i < sucursales; i++) sucs.push(await prisma.sucursal.create({ data: { nombre: `Sucursal ${i + 1}`, empresaId: empresa.id } }));
  const dueno = await crearUsuario('OWNER_PRINCIPAL', { empresaId: empresa.id, sucursalId: sucs[0]?.id });
  return { empresa, sucursales: sucs, dueno };
}

export async function crearPrenda(empresaId: string, sucursalId: string, datos: Partial<Prisma.PrendaUncheckedCreateInput> = {}) {
  n++;
  const p = { codigo: `P-${process.pid}-${n}`, tipo: 'Blusa', precio: 100, empresaId, sucursalId, ...datos };
  return prisma.prenda.create({ data: { ...p, precioFinal: precioFinal(p), busqueda: textoDeBusqueda(p) } });
}
