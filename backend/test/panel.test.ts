// backend/test/panel.test.ts

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { abrir, cerrar, crearEmpresa, crearPrenda, crearUsuario, entrar, Navegador, PIXEL, prisma } from './ayuda';

before(abrir);
after(cerrar);

const nuevaPersona = (datos: object = {}) => ({
  nombreCompleto: 'Persona Nueva', ci: `N${Math.random().toString().slice(2, 10)}`, correo: `n${Math.random().toString(36).slice(2)}@prueba.test`,
  rol: 'EMPLEADO', permisoEditarPrendas: false, ...datos,
});

async function equipo() {
  const base = await crearEmpresa();
  const [s1, s2] = base.sucursales;
  const de = (rol: 'CO_OWNER' | 'ADMINISTRADOR' | 'EMPLEADO', sucursalId: string | null, extra = {}) => crearUsuario(rol, { empresaId: base.empresa.id, sucursalId, ...extra });
  return { ...base, s1, s2, socio: await de('CO_OWNER', null), admin: await de('ADMINISTRADOR', s1.id), empleado: await de('EMPLEADO', s1.id), otro: await de('EMPLEADO', s2.id, { permisoEditarPrendas: true }) };
}

// ═══════════════════ Personal ═══════════════════

test('nadie puede dar un cargo igual o mayor al suyo', async () => {
  const e = await equipo();
  const admin = await entrar(e.admin.correo);
  const socio = await entrar(e.socio.correo);
  const dueno = await entrar(e.dueno.correo);

  assert.equal((await admin.post('/api/panel/usuarios', nuevaPersona({ rol: 'ADMINISTRADOR' }))).status, 403);
  assert.equal((await admin.post('/api/panel/usuarios', nuevaPersona({ rol: 'OWNER_PRINCIPAL' }))).status, 400);
  assert.equal((await socio.post('/api/panel/usuarios', nuevaPersona({ rol: 'CO_OWNER' }))).status, 403);
  assert.equal((await dueno.post('/api/panel/usuarios', nuevaPersona({ rol: 'CO_OWNER' }))).status, 201);

  // Subir de cargo a través de "editar" era la puerta trasera del sistema anterior
  const ascenso = { ...nuevaPersona({ rol: 'CO_OWNER' }), ci: e.empleado.ci, correo: e.empleado.correo };
  assert.equal((await admin.put(`/api/panel/usuarios/${e.empleado.id}`, ascenso)).status, 403);
  assert.equal((await admin.put(`/api/panel/usuarios/${e.admin.id}`, ascenso)).status, 400);
  assert.equal((await socio.borrar(`/api/panel/usuarios/${e.dueno.id}`)).status, 403);
  assert.equal((await admin.borrar(`/api/panel/usuarios/${e.otro.id}`)).status, 403);
});

test('cada quien ve solo al personal que le toca', async () => {
  const e = await equipo();
  const lista = (await (await entrar(e.admin.correo)).get('/api/panel/usuarios')).datos;
  assert.ok(lista.every((u: any) => u.sucursalId === e.s1.id));
  assert.ok(lista.every((u: any) => !('password' in u)));
  assert.equal((await (await entrar(e.dueno.correo)).get('/api/panel/usuarios')).datos.length, 5);
  assert.equal((await (await entrar(e.empleado.correo)).get('/api/panel/usuarios')).status, 403);
});

test('una persona nueva entra con su CI, y si se elimina se puede reactivar', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const datos = nuevaPersona({ sucursalId: e.s2.id });
  const creada = (await dueno.post('/api/panel/usuarios', datos)).datos;
  assert.equal(creada.debeCambiarPass, true);
  await entrar(datos.correo, datos.ci);

  const repetida = await dueno.post('/api/panel/usuarios', { ...nuevaPersona({ sucursalId: e.s1.id }), ci: datos.ci });
  assert.deepEqual([repetida.status, repetida.datos.campo], [409, 'ci']);

  assert.equal((await dueno.borrar(`/api/panel/usuarios/${creada.id}`)).status, 200);
  assert.equal((await new Navegador().post('/api/sesion/entrar', { correo: datos.correo, password: datos.ci })).status, 401);

  const vuelve = await dueno.post('/api/panel/usuarios', { ...datos, sucursalId: e.s1.id });
  assert.equal(vuelve.status, 409);
  assert.equal(vuelve.datos.reactivateId, creada.id);
  const activa = await dueno.post(`/api/panel/usuarios/${creada.id}/reactivar`, { ...datos, sucursalId: e.s1.id });
  assert.deepEqual([activa.status, activa.datos.estado, activa.datos.sucursalId], [200, 'ACTIVO', e.s1.id]);
  await entrar(datos.correo, datos.ci);
});

test('se respeta el máximo de administradores por sucursal', async () => {
  const e = await equipo();
  await prisma.sucursal.update({ where: { id: e.s1.id }, data: { maxAdministradores: 1 } });
  const dueno = await entrar(e.dueno.correo);
  assert.equal((await dueno.post('/api/panel/usuarios', nuevaPersona({ rol: 'ADMINISTRADOR', sucursalId: e.s1.id }))).status, 409);
  assert.equal((await dueno.post('/api/panel/usuarios', nuevaPersona({ rol: 'ADMINISTRADOR', sucursalId: e.s2.id }))).status, 201);
});

// ═══════════════════ Prendas ═══════════════════

test('un empleado solo toca prendas si tiene permiso', async () => {
  const e = await equipo();
  const sin = await entrar(e.empleado.correo);
  const con = await entrar(e.otro.correo);
  const datos = { codigo: 'EMP-1', tipo: 'Falda', precio: '120.50', estado: 'NUEVO' };
  assert.equal((await sin.post('/api/panel/prendas', datos)).status, 403);
  const creada = await con.post('/api/panel/prendas', { ...datos, empresaId: 'otra', estadoVenta: 'VENDIDO', sucursalId: e.s1.id });
  assert.equal(creada.status, 201);
  assert.deepEqual([creada.datos.precio, creada.datos.empresaId, creada.datos.estadoVenta, creada.datos.sucursalId], [120.5, e.empresa.id, 'DISPONIBLE', e.s2.id]);
  assert.equal((await con.borrar(`/api/panel/prendas/${creada.datos.id}`)).status, 403);
  assert.equal((await con.post('/api/panel/prendas', { ...datos, codigo: 'emp-1' })).status, 409);
});

test('una tienda no ve ni toca nada de otra', async () => {
  const a = await equipo();
  const b = await equipo();
  const ajena = await crearPrenda(b.empresa.id, b.s1.id, { codigo: 'SECRETA' });
  const dueno = await entrar(a.dueno.correo);

  assert.equal((await dueno.get('/api/panel/prendas/codigo/SECRETA')).status, 404);
  assert.equal((await dueno.get(`/api/panel/prendas?sucursalId=${b.s1.id}`)).datos.total, 0);
  assert.equal((await dueno.put(`/api/panel/prendas/${ajena.id}`, { precio: 1 })).status, 404);
  assert.equal((await dueno.borrar(`/api/panel/prendas/${ajena.id}`)).status, 404);
  assert.equal((await dueno.post('/api/panel/ventas', { prendaIds: [ajena.id], sucursalId: a.s1.id })).status, 409);
  assert.equal((await dueno.post('/api/panel/prendas', { codigo: 'X-1', tipo: 'Falda', precio: 10, sucursalId: b.s1.id })).status, 404);
  assert.equal((await dueno.put(`/api/panel/sucursales/${b.s1.id}`, { nombre: 'Mía', direccion: 'Calle 1' })).status, 404);
  assert.equal((await dueno.borrar(`/api/panel/sucursales/${b.s1.id}`)).status, 404);
  assert.equal((await dueno.put(`/api/panel/usuarios/${b.empleado.id}/estado`, { estado: 'BLOQUEADO' })).status, 404);
  assert.equal((await dueno.post('/api/panel/usuarios', nuevaPersona({ sucursalId: b.s1.id }))).status, 404);
  assert.equal((await prisma.prenda.findUniqueOrThrow({ where: { id: ajena.id } })).precio, 100);
});

test('quien no tiene sucursal no ve la empresa entera', async () => {
  const e = await equipo();
  const suelto = await crearUsuario('ADMINISTRADOR', { empresaId: e.empresa.id, sucursalId: null });
  await crearPrenda(e.empresa.id, e.s1.id);
  const r = await (await entrar(suelto.correo)).get('/api/panel/prendas');
  assert.deepEqual([r.status, r.datos.codigo], [403, 'SIN_SUCURSAL']);
});

test('filtros, conteos y páginas del inventario', async () => {
  const e = await equipo();
  await crearPrenda(e.empresa.id, e.s1.id, { tipo: 'Pantalón', marca: 'Ñandú' });
  await crearPrenda(e.empresa.id, e.s1.id, { tipo: 'Falda', estadoVenta: 'RESERVADO' });
  await crearPrenda(e.empresa.id, e.s2.id, { tipo: 'Falda' });
  const dueno = await entrar(e.dueno.correo);
  const buscar = async (q: string) => (await dueno.get(`/api/panel/prendas?${q}`)).datos;
  assert.equal((await buscar(`buscar=${encodeURIComponent('ñandú')}`)).total, 1);
  assert.equal((await buscar('tipo=falda')).total, 2);
  assert.equal((await buscar(`tipo=Falda&sucursalId=${e.s1.id}&estadoVenta=DISPONIBLE`)).total, 0);
  assert.deepEqual((await buscar('')).conteos, { DISPONIBLE: 2, RESERVADO: 1, VENDIDO: 0 });
  const pagina2 = await buscar('porPagina=2&pagina=2');
  assert.deepEqual([pagina2.items.length, pagina2.total], [1, 3]);
  assert.equal((await (await entrar(e.empleado.correo)).get(`/api/panel/prendas?sucursalId=${e.s2.id}`)).datos.total, 2);
});

test('reservar, rebajar, cambiar la foto y publicar una prenda', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const p = (await dueno.post('/api/panel/prendas', { codigo: 'FOTO-1', tipo: 'Blusa', precio: 100, foto: PIXEL, sucursalId: e.s1.id })).datos;
  assert.match(p.foto, /^\/api\/fotos\//);
  assert.equal((await dueno.put(`/api/panel/prendas/${p.id}`, { rebaja: 100 })).status, 400);
  assert.equal((await dueno.put(`/api/panel/prendas/${p.id}`, { rebaja: 80, estadoVenta: 'RESERVADO', sucursalId: e.s2.id })).status, 200);
  const sigue = (await dueno.put(`/api/panel/prendas/${p.id}`, { foto: p.foto, publicadoWeb: true })).datos;
  assert.deepEqual([sigue.foto, sigue.rebaja, sigue.estadoVenta, sigue.sucursalId, sigue.publicadoWeb], [p.foto, 80, 'RESERVADO', e.s2.id, true]);
  const sinFoto = (await dueno.put(`/api/panel/prendas/${p.id}`, { foto: '', rebaja: '' })).datos;
  assert.deepEqual([sinFoto.foto, sinFoto.rebaja], [null, null]);
  assert.equal((await dueno.get(p.foto)).status, 404);
});

test('el código que genera el sistema sigue la numeración', async () => {
  const e = await equipo();
  await crearPrenda(e.empresa.id, e.s1.id, { codigo: 'PAN-0041' });
  await crearPrenda(e.empresa.id, e.s1.id, { codigo: 'PAN-viejo' });
  const dueno = await entrar(e.dueno.correo);
  assert.equal((await dueno.get(`/api/panel/prendas/siguiente-codigo?tipo=${encodeURIComponent('Pantalón')}`)).datos.codigo, 'PAN-0042');
  assert.equal((await dueno.get('/api/panel/prendas/siguiente-codigo?tipo=Blusa')).datos.codigo, 'BLU-0001');
});

test('importar guarda lo que está bien y explica lo que no', async () => {
  const e = await equipo();
  await crearPrenda(e.empresa.id, e.s1.id, { codigo: 'YA-ESTA' });
  const dueno = await entrar(e.dueno.correo);
  const r = await dueno.post('/api/panel/prendas/importar', {
    sucursalId: e.s1.id,
    prendas: [
      { codigo: 'IMP-1', tipo: 'Blusa', precio: '80', rebaja: '0', estado: 'Nuevo' },
      { codigo: 'IMP-2', tipo: 'Falda', precio: '90.5', rebaja: '70', estado: 'semi nuevo', sucursalId: e.s2.id, talla: 'M' },
      { codigo: 'YA-ESTA', tipo: 'Falda', precio: '10' },
      { codigo: 'IMP-1', tipo: 'Falda', precio: '10' },
      { codigo: 'IMP-3', tipo: 'Falda', precio: 'gratis' },
      { codigo: '', tipo: 'Falda', precio: '10' },
      { codigo: 'IMP-4', tipo: 'Falda', precio: '10', estado: 'roto' },
    ],
  });
  assert.equal(r.status, 201);
  assert.deepEqual([r.datos.total, r.datos.creadas], [7, 2]);
  assert.deepEqual(r.datos.errores.map((x: any) => x.fila), [3, 4, 5, 6, 7]);
  const dos = await prisma.prenda.findFirstOrThrow({ where: { empresaId: e.empresa.id, codigo: 'IMP-2' } });
  assert.deepEqual([dos.estado, dos.rebaja, dos.sucursalId, dos.talla], ['SEMI_NUEVO', 70, e.s2.id, 'M']);
  assert.equal((await (await entrar(e.empleado.correo)).post('/api/panel/prendas/importar', { prendas: [{}] })).status, 403);
});

// ═══════════════════ Ventas ═══════════════════

test('vender cobra el precio rebajado y exige que los pagos cuadren', async () => {
  const e = await equipo();
  const a = await crearPrenda(e.empresa.id, e.s1.id, { precio: 100, rebaja: 79.9 });
  const b = await crearPrenda(e.empresa.id, e.s1.id, { precio: 50.15, estadoVenta: 'RESERVADO' });
  const nav = await entrar(e.empleado.correo);
  const corto = await nav.post('/api/panel/ventas', { prendaIds: [a.id, b.id], metodosPago: [{ metodo: 'EFECTIVO', monto: 100 }] });
  assert.deepEqual([corto.status, corto.datos.codigo], [409, 'PAGO_NO_CUADRA']);
  assert.equal((await prisma.prenda.findUniqueOrThrow({ where: { id: a.id } })).estadoVenta, 'DISPONIBLE');

  const r = await nav.post('/api/panel/ventas', { prendaIds: [a.id, b.id], sucursalId: e.s2.id, metodosPago: [{ metodo: 'EFECTIVO', monto: 100 }, { metodo: 'QR', monto: 30.05 }] });
  assert.equal(r.status, 201);
  assert.deepEqual([r.datos.totalCobrado, r.datos.sucursalId, r.datos.detallesPrendas.length], [130.05, e.s1.id, 2]);
  assert.equal((await nav.post('/api/panel/ventas', { prendaIds: [a.id] })).datos.codigo, 'PRENDA_VENDIDA');
});

test('dos cajas no pueden vender la misma prenda aunque cobren a la vez', async () => {
  const e = await equipo();
  const cajas = await Promise.all([entrar(e.empleado.correo), entrar(e.admin.correo), entrar(e.dueno.correo), entrar(e.otro.correo)]);
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const p = await crearPrenda(e.empresa.id, e.s1.id);
    const sola = await crearPrenda(e.empresa.id, e.s1.id);
    const r = await Promise.all(cajas.map((c, i) => c.post('/api/panel/ventas', { prendaIds: i === 0 ? [p.id, sola.id] : [p.id], sucursalId: e.s1.id })));
    assert.equal(r.filter((x) => x.status === 201).length, 1, JSON.stringify(r.map((x) => [x.status, x.datos.message])));
    assert.equal(r.filter((x) => x.status === 409).length, 3);
    assert.equal(await prisma.detalleVenta.count({ where: { prendaId: p.id } }), 1);
  }
});

test('un empleado ve solo sus ventas; el resto, según su alcance', async () => {
  const e = await equipo();
  const [p1, p2, p3] = await Promise.all([crearPrenda(e.empresa.id, e.s1.id, { codigo: 'V-UNO' }), crearPrenda(e.empresa.id, e.s1.id), crearPrenda(e.empresa.id, e.s2.id)]);
  const [emp, adm, otro, dueno] = await Promise.all([entrar(e.empleado.correo), entrar(e.admin.correo), entrar(e.otro.correo), entrar(e.dueno.correo)]);
  const v1 = (await emp.post('/api/panel/ventas', { prendaIds: [p1.id] })).datos;
  await adm.post('/api/panel/ventas', { prendaIds: [p2.id], metodosPago: [{ metodo: 'QR', monto: 100 }] });
  await otro.post('/api/panel/ventas', { prendaIds: [p3.id] });
  const total = async (nav: Navegador, q = '') => (await nav.get(`/api/panel/ventas?${q}`)).datos.total;
  assert.deepEqual(await Promise.all([total(emp), total(adm), total(otro), total(dueno), total(dueno, `sucursalId=${e.s2.id}`), total(dueno, 'metodo=QR'), total(dueno, 'buscar=v-uno'), total(dueno, `buscar=${v1.id.slice(0, 8).toUpperCase()}`)]), [1, 2, 1, 3, 1, 1, 1, 1]);
  assert.equal(await total(dueno, 'desde=2020-01-01&hasta=2020-12-31'), 0);

  const resumen = (await dueno.get('/api/panel/dashboard/resumen')).datos;
  assert.deepEqual([resumen.totales.ingresos, resumen.hoy.transacciones, resumen.inventario.VENDIDO], [300, 3, 3]);
  assert.equal((await emp.get('/api/panel/dashboard/resumen')).datos.hoy.ventas.length, 1);
  assert.equal((await emp.get('/api/panel/suscripcion')).status, 403);
});

test('los gráficos cuentan cada venta en su día de Bolivia', async () => {
  const e = await equipo();
  const vender = async (fecha: Date, monto: number) => {
    const p = await crearPrenda(e.empresa.id, e.s1.id, { precio: monto, estadoVenta: 'VENDIDO' });
    await prisma.venta.create({ data: { fecha, totalCobrado: monto, empresaId: e.empresa.id, sucursalId: e.s1.id, vendedorId: e.empleado.id, detallesPrendas: { create: { prendaId: p.id, precioVendido: monto } }, metodosDePago: { create: { metodo: 'EFECTIVO', monto } } } });
  };
  const reloj = new Date(Date.now() - 4 * 3600000);
  const medianoche = Date.UTC(reloj.getUTCFullYear(), reloj.getUTCMonth(), reloj.getUTCDate()) + 4 * 3600000;
  await vender(new Date(medianoche + 1000), 10); // 00:00:01 de hoy en Bolivia
  await vender(new Date(medianoche - 1000), 7); // 23:59:59 de ayer en Bolivia (en UTC ya es hoy)
  const dueno = await entrar(e.dueno.correo);
  const dias = (await dueno.get('/api/panel/dashboard/series?periodo=diario')).datos;
  assert.equal(dias.length, 14);
  assert.deepEqual(dias.slice(-2).map((d: any) => [d.ingresos, d.ventas, d.prendas]), [[7, 1, 1], [10, 1, 1]]);
  for (const [periodo, tramos] of [['semanal', 8], ['mensual', 12], ['anual', 5]] as const) {
    const serie = (await dueno.get(`/api/panel/dashboard/series?periodo=${periodo}`)).datos;
    assert.equal(serie.length, tramos);
    assert.equal(serie.reduce((s: number, x: any) => s + x.ingresos, 0), 17, periodo);
  }
  const hoy = dias.at(-1).desde;
  const reporte = (await dueno.get(`/api/panel/dashboard/reporte?desde=${hoy}&hasta=${hoy}`)).datos;
  assert.deepEqual([reporte.resumen.ingresos, reporte.resumen.porMetodo.EFECTIVO, reporte.ventas.length], [10, 10, 1]);
});

// ═══════════════════ Sucursales y plan ═══════════════════

test('cada sucursal dice cuánto vendió este mes', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const vender = async (fecha: Date, monto: number) => prisma.venta.create({ data: { fecha, totalCobrado: monto, empresaId: e.empresa.id, sucursalId: e.s1.id, vendedorId: e.empleado.id } });
  const reloj = new Date(Date.now() - 4 * 3600000);
  const primero = Date.UTC(reloj.getUTCFullYear(), reloj.getUTCMonth(), 1) + 4 * 3600000; // 00:00 del día 1 en Bolivia
  await vender(new Date(primero), 30.1);
  await vender(new Date(), 10.2);
  await vender(new Date(primero - 1000), 500); // el mes pasado
  const lista = (await dueno.get('/api/panel/sucursales')).datos;
  assert.deepEqual(lista.map((s: any) => [s.nombre, s.ingresosMes]), [['Sucursal 1', 40.3], ['Sucursal 2', 0]]);
});

test('dos sucursales no pueden llamarse igual', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const con = (nombre: string, direccion = 'Calle 9') => ({ nombre, direccion });
  const nueva = await dueno.post('/api/panel/sucursales', con(' sucursal 1 '));
  assert.deepEqual([nueva.status, nueva.datos.campo], [409, 'nombre']);
  assert.equal((await dueno.put(`/api/panel/sucursales/${e.s2.id}`, con('SUCURSAL 1'))).status, 409);
  const propia = await dueno.put(`/api/panel/sucursales/${e.s2.id}`, con('SUCURSAL 2', 'Calle 10')); // cambiar mayúsculas del propio nombre sí
  assert.deepEqual([propia.status, propia.datos.nombre, propia.datos.direccion], [200, 'SUCURSAL 2', 'Calle 10']);
  await crearEmpresa(); // otra tienda sí puede tener una "Sucursal 1"
});

test('eliminar una sucursal borra lo suyo y conserva a su personal', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const p = await crearPrenda(e.empresa.id, e.s2.id);
  await (await entrar(e.otro.correo)).post('/api/panel/ventas', { prendaIds: [p.id] });
  assert.equal((await dueno.borrar(`/api/panel/prendas/${p.id}`)).status, 409);

  const info = (await dueno.get(`/api/panel/sucursales/${e.s2.id}/delete-info`)).datos;
  assert.deepEqual([info.usuarios, info.prendas, info.ventas], [1, 1, 1]);
  const copia = (await dueno.get(`/api/panel/sucursales/${e.s2.id}/export-data`)).datos;
  assert.deepEqual([copia.prendas.length, copia.ventas.length], [1, 1]);
  assert.equal((await (await entrar(e.admin.correo)).borrar(`/api/panel/sucursales/${e.s2.id}`)).status, 403);
  assert.equal((await dueno.borrar(`/api/panel/sucursales/${e.s2.id}`)).status, 200);
  assert.equal((await prisma.usuario.findUniqueOrThrow({ where: { id: e.otro.id } })).sucursalId, null);
  assert.equal((await dueno.borrar(`/api/panel/sucursales/${e.s1.id}`)).status, 409);
});

test('el plan limita sucursales, personal, prendas y publicar en la web', async () => {
  const { empresa, sucursales: [s], dueno } = await crearEmpresa('plan-semilla', 1);
  const nav = await entrar(dueno.correo);
  const suc = await nav.post('/api/panel/sucursales', { nombre: 'Otra', direccion: 'Calle 2' });
  assert.deepEqual([suc.status, suc.datos.codigo, suc.datos.recurso], [403, 'LIMITE_PLAN', 'sucursales']);
  for (const estado of [201, 201, 403]) assert.equal((await nav.post('/api/panel/usuarios', nuevaPersona({ sucursalId: s.id }))).status, estado);

  const web = await nav.post('/api/panel/prendas', { codigo: 'W-1', tipo: 'Falda', precio: 10, publicadoWeb: true });
  assert.deepEqual([web.status, web.datos.codigo], [403, 'PLAN_SIN_WEB']);
  const seis = Array.from({ length: 6 }, (_, i) => ({ codigo: `L-${i}`, tipo: 'Falda', precio: 10 }));
  assert.equal((await nav.post('/api/panel/prendas/importar', { prendas: seis })).datos.codigo, 'LIMITE_PLAN');
  assert.equal(await prisma.prenda.count({ where: { empresaId: empresa.id } }), 0);
  assert.equal((await nav.post('/api/panel/prendas/importar', { prendas: seis.slice(1) })).datos.creadas, 5);
  assert.equal((await nav.post('/api/panel/prendas', { codigo: 'L-9', tipo: 'Falda', precio: 10 })).datos.codigo, 'LIMITE_PLAN');

  const plan = (await nav.get('/api/panel/suscripcion')).datos;
  assert.deepEqual([plan.uso, plan.limites], [{ sucursales: 1, empleados: 2, prendas: 5 }, { sucursales: 1, empleados: 2, prendas: 5 }]);

  // Lo que se vende deja su lugar libre
  const una = await prisma.prenda.findFirstOrThrow({ where: { empresaId: empresa.id } });
  assert.equal((await nav.post('/api/panel/ventas', { prendaIds: [una.id] })).status, 201);
  assert.equal((await nav.post('/api/panel/prendas', { codigo: 'L-9', tipo: 'Falda', precio: 10 })).status, 201);
});
