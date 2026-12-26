// backend/test/panel.test.ts

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { abrir, cerrar, crearEmpresa, crearPrenda, crearUsuario, diaEn, enDias, entrar, Navegador, PIXEL, prisma } from './ayuda';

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

test('al cambiar de sucursal nadie empieza de cero: ve junto lo que vendió en las dos', async () => {
  const e = await equipo();
  const [dueno, admin, emp] = await Promise.all([entrar(e.dueno.correo), entrar(e.admin.correo), entrar(e.empleado.correo)]);
  const vender = async (nav: Navegador, precio: number) => (await nav.post('/api/panel/ventas', { prendaIds: [(await crearPrenda(e.empresa.id, e.s1.id, { precio })).id] })).datos;
  await vender(emp, 100);
  const mudar = (nav: Navegador, id: string, sucursalId: string) => nav.put(`/api/panel/usuarios/${id}/sucursal`, { sucursalId });

  // Solo los dueños mueven gente, y solo entre sus sucursales
  assert.equal((await mudar(admin, e.empleado.id, e.s2.id)).status, 403);
  assert.equal((await mudar(dueno, e.empleado.id, (await equipo()).s1.id)).status, 404);
  assert.equal((await mudar(dueno, e.socio.id, e.s2.id)).status, 400);
  const movido = await mudar(dueno, e.empleado.id, e.s2.id);
  assert.deepEqual([movido.status, movido.datos.sucursalId, movido.datos.sucursal.nombre], [200, e.s2.id, 'Sucursal 2']);

  // Vale en el momento, con la sesión que ya tenía abierta
  assert.equal((await vender(emp, 40)).sucursalId, e.s2.id);
  const suyas = (await emp.get('/api/panel/ventas')).datos;
  assert.deepEqual([suyas.total, suyas.resumen.ingresos], [2, 140]);
  assert.deepEqual(suyas.resumen.porSucursal.map((s: any) => [s.sucursal, s.ventas, s.ingresos]), [['Sucursal 1', 1, 100], ['Sucursal 2', 1, 40]]);
  assert.equal((await emp.get(`/api/panel/ventas?sucursalId=${e.s1.id}`)).datos.total, 1);
  assert.equal((await emp.get(`/api/panel/ventas?vendedorId=${e.admin.id}`)).datos.total, 2); // no sirve para ver las de otra persona
  assert.equal((await emp.get('/api/panel/dashboard/resumen')).datos.hoy.ingresos, 140);
  const suReporte = (await emp.get('/api/panel/dashboard/reporte')).datos;
  assert.deepEqual([suReporte.persona, suReporte.sucursal, suReporte.ventas.length, suReporte.gastos], [e.empleado.nombreCompleto, null, 2, null]);

  // Quien administra la primera sigue viendo lo que se vendió ahí, y nada de la segunda
  const vistas = (await admin.get('/api/panel/ventas')).datos;
  assert.deepEqual([vistas.total, vistas.items[0].vendedorId], [1, e.empleado.id]);
  assert.equal((await admin.get(`/api/panel/ventas?vendedorId=${e.empleado.id}`)).datos.resumen.ingresos, 100);
  assert.deepEqual((await admin.get('/api/panel/ventas/vendedores')).datos.map((v: any) => v.id), [e.empleado.id]);
  assert.equal((await admin.get(`/api/panel/usuarios/${e.empleado.id}/recorrido`)).status, 404); // ya no es de su equipo
  const suAdmin = await crearUsuario('ADMINISTRADOR', { empresaId: e.empresa.id, sucursalId: e.s2.id });
  const adminDos = await entrar(suAdmin.correo);
  const enLaDos = (await adminDos.get(`/api/panel/usuarios/${e.empleado.id}/recorrido`)).datos;
  assert.deepEqual([enLaDos.mes.map((s: any) => s.sucursal), enLaDos.total], [['Sucursal 2'], { ventas: 1, ingresos: 40 }]);

  // Cada quien ve el suyo entero, pero no el de quien trabaja a su lado
  assert.deepEqual((await emp.get(`/api/panel/usuarios/${e.empleado.id}/recorrido`)).datos.total, { ventas: 2, ingresos: 140 });
  assert.equal((await emp.get(`/api/panel/usuarios/${suAdmin.id}/recorrido`)).status, 404);

  // Los dueños ven todo, y por dónde pasó
  const visto = (await dueno.get(`/api/panel/usuarios/${e.empleado.id}/recorrido`)).datos;
  assert.deepEqual([visto.mes.length, visto.total], [2, { ventas: 2, ingresos: 140 }]);
  assert.deepEqual(visto.traslados.map((t: any) => [t.de, t.a, t.movidoPor]), [['Sucursal 1', 'Sucursal 2', e.dueno.nombreCompleto]]);

  // Deshacer enseguida no deja rastro; volver otro día, sí
  await mudar(dueno, e.empleado.id, e.s1.id);
  assert.equal(await prisma.traslado.count({ where: { usuarioId: e.empleado.id } }), 0);
  await mudar(dueno, e.empleado.id, e.s2.id);
  await prisma.traslado.updateMany({ where: { usuarioId: e.empleado.id }, data: { fecha: enDias(-2) } });
  await mudar(dueno, e.empleado.id, e.s1.id);
  assert.equal(await prisma.traslado.count({ where: { usuarioId: e.empleado.id } }), 2);
});

test('quien administra y cambió de sucursal también ve todas sus ventas', async () => {
  const e = await equipo();
  const [dueno, admin] = await Promise.all([entrar(e.dueno.correo), entrar(e.admin.correo)]);
  await admin.post('/api/panel/ventas', { prendaIds: [(await crearPrenda(e.empresa.id, e.s1.id, { precio: 70 })).id] });
  // Al editar la ficha también se anota el cambio, y se respeta el máximo de administradores
  const ficha = { nombreCompleto: e.admin.nombreCompleto, ci: e.admin.ci, correo: e.admin.correo, rol: 'ADMINISTRADOR', sucursalId: e.s2.id };
  await prisma.sucursal.update({ where: { id: e.s2.id }, data: { maxAdministradores: 0 } });
  assert.equal((await dueno.put(`/api/panel/usuarios/${e.admin.id}/sucursal`, { sucursalId: e.s2.id })).status, 409);
  await prisma.sucursal.update({ where: { id: e.s2.id }, data: { maxAdministradores: 1 } });
  assert.equal((await dueno.put(`/api/panel/usuarios/${e.admin.id}`, ficha)).status, 200);
  assert.equal(await prisma.traslado.count({ where: { usuarioId: e.admin.id, aId: e.s2.id } }), 1);

  await admin.post('/api/panel/ventas', { prendaIds: [(await crearPrenda(e.empresa.id, e.s2.id, { precio: 30 })).id] });
  assert.equal((await admin.get('/api/panel/ventas')).datos.resumen.ingresos, 30); // su sucursal de ahora
  assert.equal((await admin.get(`/api/panel/ventas?vendedorId=${e.admin.id}`)).datos.resumen.ingresos, 100); // las suyas, de las dos
  assert.deepEqual((await admin.get('/api/panel/ventas/vendedores')).datos.map((v: any) => v.id), [e.admin.id]);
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

test('para quién es, el color y la talla se guardan, se filtran y sirven para encontrarla', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const nueva = { codigo: 'COL-1', tipo: 'Pantalón', precio: 100, color: 'Azul', para: 'HOMBRE', talla: 'xl', marca: 'Norte', sucursalId: e.s1.id };
  const r = await dueno.post('/api/panel/prendas', nueva);
  assert.deepEqual([r.status, r.datos.color, r.datos.para, r.datos.talla, 'busqueda' in r.datos], [201, 'Azul', 'HOMBRE', 'XL', false]);
  assert.deepEqual((await dueno.post('/api/panel/prendas', { ...nueva, codigo: 'COL-2', color: 'Azulado' })).datos.campo, 'color');
  assert.deepEqual((await dueno.post('/api/panel/prendas', { ...nueva, codigo: 'COL-2', para: 'todos' })).datos.campo, 'para');
  const sinNada = (await dueno.post('/api/panel/prendas', { ...nueva, codigo: 'COL-2', color: '', para: '', talla: '' })).datos;
  assert.deepEqual([sinNada.color, sinNada.para, sinNada.talla], [null, null, null]);

  const buscar = async (q: string) => (await dueno.get(`/api/panel/prendas?${q}`)).datos.items.map((p: any) => p.codigo).sort();
  assert.deepEqual(await buscar('buscar=norte+pantalones+azules'), ['COL-1']);
  assert.deepEqual(await buscar('buscar=ol-1'), ['COL-1']); // un pedazo del código
  assert.deepEqual([await buscar('color=Azul'), await buscar('para=HOMBRE'), await buscar('talla=xl'), await buscar('marca=norte')], [['COL-1'], ['COL-1'], ['COL-1'], ['COL-1', 'COL-2']]);

  // Al cambiarla se la encuentra por lo nuevo, y lo que no se tocó sigue igual
  const cambiada = (await dueno.put(`/api/panel/prendas/${r.datos.id}`, { color: 'Vino' })).datos;
  assert.deepEqual([cambiada.color, cambiada.para, cambiada.marca], ['Vino', 'HOMBRE', 'Norte']);
  assert.deepEqual([await buscar('buscar=pantalon+guindo+norte'), await buscar('buscar=azul')], [['COL-1'], []]);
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
      { codigo: 'IMP-2', tipo: 'Falda', precio: '90.5', rebaja: '70', estado: 'semi nuevo', sucursalId: e.s2.id, talla: 'm', color: 'azul marino', para: 'Damas' },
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
  assert.deepEqual([dos.estado, dos.rebaja, dos.sucursalId, dos.talla, dos.color, dos.para, dos.detalles], ['SEMI_NUEVO', 70, e.s2.id, 'M', 'Azul', 'MUJER', null]);

  // Un color que no está en la lista no se pierde
  await dueno.post('/api/panel/prendas/importar', { sucursalId: e.s1.id, prendas: [
    { codigo: 'IMP-5', tipo: 'Falda', precio: '10', color: 'Tornasol', para: 'NIÑOS', detalles: 'Con forro' }, { codigo: 'IMP-6', tipo: 'Falda', precio: '10', color: 'Varios colores', para: 'BEBE' },
  ] });
  const [cinco, seis] = await prisma.prenda.findMany({ where: { empresaId: e.empresa.id, codigo: { in: ['IMP-5', 'IMP-6'] } }, orderBy: { codigo: 'asc' } });
  assert.deepEqual([cinco.color, cinco.para, cinco.detalles], [null, 'NINO', 'Con forro. Color: Tornasol']);
  assert.deepEqual([seis.color, seis.para, seis.detalles], ['Varios colores', 'BEBE', null]);
  assert.deepEqual((await dueno.get('/api/panel/prendas?buscar=tornasol')).datos.items.map((p: any) => p.codigo), ['IMP-5']);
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

test('al vender se puede rebajar cada prenda, con o sin motivo', async () => {
  const e = await equipo();
  const [a, b, c] = await Promise.all([crearPrenda(e.empresa.id, e.s1.id, { precio: 120, rebaja: 100, codigo: 'MANCHADA' }), crearPrenda(e.empresa.id, e.s1.id, { precio: 80 }), crearPrenda(e.empresa.id, e.s1.id, { precio: 50 })]);
  const nav = await entrar(e.empleado.correo);
  const cobrar = (rebajas: object[], monto?: number) => nav.post('/api/panel/ventas', { prendaIds: [a.id, b.id, c.id], rebajas, metodosPago: monto ? [{ metodo: 'EFECTIVO', monto }] : [] });

  // Tiene que ser menos de lo que cuesta, ya con la rebaja de su etiqueta
  const alta = await cobrar([{ prendaId: a.id, monto: 100 }]);
  assert.deepEqual([alta.status, alta.datos.codigo, alta.datos.prendaIds], [400, 'REBAJA_ALTA', [a.id]]);
  assert.match(alta.datos.message, /MANCHADA/);
  for (const monto of [0, -5, 'mucho']) assert.equal((await cobrar([{ prendaId: a.id, monto }])).status, 400);
  assert.equal(await prisma.prenda.count({ where: { empresaId: e.empresa.id, estadoVenta: 'VENDIDO' } }), 0);
  assert.equal((await cobrar([{ prendaId: a.id, monto: 20 }], 230)).datos.codigo, 'PAGO_NO_CUADRA');

  const r = await cobrar([{ prendaId: a.id, monto: 20, motivo: ' Mancha en la manga ' }, { prendaId: b.id, monto: '10.5' }], 199.5);
  assert.equal(r.status, 201);
  assert.equal(r.datos.totalCobrado, 199.5);
  const de = (id: string) => { const d = r.datos.detallesPrendas.find((x: any) => x.prenda.id === id); return [d.precioVendido, d.rebaja, d.motivoRebaja]; };
  assert.deepEqual([de(a.id), de(b.id), de(c.id)], [[80, 20, 'Mancha en la manga'], [69.5, 10.5, null], [50, 0, null]]);

  const { resumen } = (await (await entrar(e.dueno.correo)).get('/api/panel/ventas')).datos;
  assert.deepEqual([resumen.ingresos, resumen.rebajado, resumen.prendas], [199.5, 30.5, 3]);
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

// ═══════════════════ Caja ═══════════════════

test('la caja del día: el cambio, lo que entró en efectivo y lo que se gastó', async () => {
  const e = await equipo();
  const [dueno, admin, emp, otro] = await Promise.all([entrar(e.dueno.correo), entrar(e.admin.correo), entrar(e.empleado.correo), entrar(e.otro.correo)]);
  const caja = async (nav: Navegador, q = '') => (await nav.get(`/api/panel/caja${q}`)).datos;
  const de = (c: any) => [c.cambio, c.efectivo, c.gastado, c.queda];

  // El cambio lo ponen quienes administran, cada quien en lo suyo
  assert.equal((await emp.put('/api/panel/caja/cambio', { monto: 100 })).status, 403);
  assert.equal((await admin.put('/api/panel/caja/cambio', { monto: -1 })).datos.campo, 'monto');
  assert.equal((await admin.put('/api/panel/caja/cambio', { monto: 100, sucursalId: e.s2.id })).status, 200); // va a la suya
  assert.equal((await dueno.put('/api/panel/caja/cambio', { monto: 100 })).datos.campo, 'sucursalId');
  assert.deepEqual((await caja(dueno)).cajas.map((c: any) => [c.sucursal, ...de(c)]), [['Sucursal 1', 100, 0, 0, 100], ['Sucursal 2', 0, 0, 0, 0]]);

  // Solo el efectivo pasa por la caja
  const [p1, p2] = await Promise.all([crearPrenda(e.empresa.id, e.s1.id, { precio: 130 }), crearPrenda(e.empresa.id, e.s1.id, { precio: 60 })]);
  await emp.post('/api/panel/ventas', { prendaIds: [p1.id], metodosPago: [{ metodo: 'EFECTIVO', monto: 80.5 }, { metodo: 'QR', monto: 49.5 }] });
  await emp.post('/api/panel/ventas', { prendaIds: [p2.id], metodosPago: [{ metodo: 'TARJETA', monto: 60 }] });

  const almuerzo = (await emp.post('/api/panel/caja/gastos', { monto: '35.50', motivo: ' Almuerzo ', sucursalId: e.s2.id })).datos;
  assert.deepEqual([almuerzo.monto, almuerzo.motivo, almuerzo.sucursalId, almuerzo.dia, almuerzo.factura], [35.5, 'Almuerzo', e.s1.id, diaEn(0), null]);
  const bolsas = (await admin.post('/api/panel/caja/gastos', { monto: 10, motivo: 'Bolsas', factura: 'F-0012' })).datos;
  const suya = await caja(emp);
  assert.deepEqual([suya.cajas.length, de(suya.cajas[0]), suya.gastos.map((g: any) => g.motivo)], [1, [100, 80.5, 45.5, 135], ['Bolsas', 'Almuerzo']]);
  assert.deepEqual([(await caja(otro)).gastos.length, (await caja(otro, `?sucursalId=${e.s1.id}`)).cajas[0].sucursalId], [0, e.s2.id]);
  for (const mal of [{ monto: 0, motivo: 'Agua' }, { monto: 5, motivo: '' }, { monto: 5, motivo: 'Agua', dia: diaEn(1) }, { monto: 5, motivo: 'Agua', dia: '2026-13-40' }]) {
    assert.equal((await admin.post('/api/panel/caja/gastos', mal)).status, 400, JSON.stringify(mal));
  }

  // Un gasto de otro día lo anotan quienes administran, y va a la caja de ese día
  assert.equal((await emp.post('/api/panel/caja/gastos', { monto: 5, motivo: 'Agua', dia: diaEn(-1) })).status, 403);
  const ayer = (await admin.post('/api/panel/caja/gastos', { monto: 7, motivo: 'Agua', dia: diaEn(-1) })).datos;
  assert.deepEqual(de((await caja(admin, `?dia=${diaEn(-1)}`)).cajas[0]), [0, 0, 7, -7]); // el cambio se puso hoy: ayer no había
  assert.equal((await caja(emp, `?dia=${diaEn(-1)}`)).dia, diaEn(0)); // un empleado ve solo la de hoy
  assert.deepEqual(de((await caja(admin)).cajas[0]), [100, 80.5, 45.5, 135]);

  // Borrar: cada quien lo suyo de hoy; quien administra, lo de su sucursal
  const borrar = async (nav: Navegador, id: string) => (await nav.borrar(`/api/panel/caja/gastos/${id}`)).status;
  assert.deepEqual([await borrar(emp, bolsas.id), await borrar(otro, almuerzo.id), await borrar(await entrar((await equipo()).dueno.correo), almuerzo.id)], [403, 403, 404]);
  await prisma.gasto.update({ where: { id: ayer.id }, data: { usuarioId: e.empleado.id } });
  assert.equal(await borrar(emp, ayer.id), 403);

  // El reporte del periodo trae los gastos con su factura
  const reporte = (await dueno.get(`/api/panel/dashboard/reporte?desde=${diaEn(-1)}&hasta=${diaEn(0)}`)).datos;
  assert.deepEqual(reporte.gastos.map((g: any) => [g.motivo, g.dia, g.factura]), [['Bolsas', diaEn(0), 'F-0012'], ['Almuerzo', diaEn(0), null], ['Agua', diaEn(-1), null]]);
  assert.deepEqual([await borrar(emp, almuerzo.id), await borrar(admin, bolsas.id), await borrar(dueno, ayer.id)], [200, 200, 200]);
  assert.equal((await caja(dueno, `?sucursalId=${e.s1.id}`)).cajas[0].queda, 180.5);
});

test('el cambio sigue igual cada día hasta que se pone otro, o cambia solo por hoy', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const poner = (monto: number, soloHoy = false) => dueno.put('/api/panel/caja/cambio', { monto, soloHoy, sucursalId: e.s1.id });
  const cambio = async (n: number) => (await dueno.get(`/api/panel/caja?sucursalId=${e.s1.id}&dia=${diaEn(n)}`)).datos.cajas[0].cambio;
  await prisma.cambioCaja.create({ data: { sucursalId: e.s1.id, dia: enDias(-10), monto: 100 } });
  assert.deepEqual([await cambio(-11), await cambio(-10), await cambio(0), await cambio(30)], [0, 100, 100, 100]);
  await poner(200, true);
  assert.deepEqual([await cambio(-1), await cambio(0), await cambio(1)], [100, 200, 100]);
  await poner(250, true); // corregir el de hoy no cambia el de siempre
  assert.deepEqual([await cambio(0), await cambio(1)], [250, 100]);
  await poner(150);
  assert.deepEqual([await cambio(-1), await cambio(0), await cambio(1)], [100, 150, 150]);
  await poner(0);
  assert.equal(await cambio(5), 0);
});

test('el mes de la caja junta los días con movimiento y sus gastos', async () => {
  const e = await equipo();
  const dueno = await entrar(e.dueno.correo);
  const base = { empresaId: e.empresa.id, usuarioId: e.empleado.id, motivo: 'Almuerzo' };
  const dia = (d: string) => new Date(`${d}T00:00:00Z`);
  await prisma.gasto.createMany({ data: [
    { ...base, sucursalId: e.s1.id, dia: dia('2026-02-01'), monto: 20 }, { ...base, sucursalId: e.s2.id, dia: dia('2026-02-01'), monto: 15.5 },
    { ...base, sucursalId: e.s1.id, dia: dia('2026-02-28'), monto: 30 }, { ...base, sucursalId: e.s1.id, dia: dia('2026-03-01'), monto: 99 }, { ...base, sucursalId: e.s1.id, dia: dia('2026-01-31'), monto: 99 },
  ] });
  // 23:30 del 28 de febrero en Bolivia ya es marzo en UTC
  await prisma.venta.create({ data: { fecha: new Date('2026-03-01T03:30:00Z'), totalCobrado: 70, empresaId: e.empresa.id, sucursalId: e.s1.id, vendedorId: e.empleado.id, metodosDePago: { create: { metodo: 'EFECTIVO', monto: 70 } } } });
  const mes = (await dueno.get('/api/panel/caja/mes?dia=2026-02-14')).datos;
  assert.deepEqual([mes.desde, mes.hasta, mes.gastado, mes.gastos.length], ['2026-02-01', '2026-02-28', 65.5, 3]);
  assert.deepEqual(mes.dias, [{ dia: '2026-02-28', efectivo: 70, gastado: 30 }, { dia: '2026-02-01', efectivo: 0, gastado: 35.5 }]);
  assert.equal((await dueno.get(`/api/panel/caja/mes?dia=2026-02-14&sucursalId=${e.s2.id}`)).datos.gastado, 15.5);
  assert.equal((await (await entrar(e.admin.correo)).get('/api/panel/caja/mes?dia=2026-02-14')).datos.gastado, 50);
  assert.equal((await (await entrar(e.empleado.correo)).get('/api/panel/caja/mes?dia=2026-02-14')).status, 403);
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
  const otro = await entrar(e.otro.correo);
  await otro.post('/api/panel/ventas', { prendaIds: [p.id], rebajas: [{ prendaId: p.id, monto: 15, motivo: 'Sin botón' }] });
  await otro.post('/api/panel/caja/gastos', { monto: 12, motivo: 'Refresco' });
  await dueno.put('/api/panel/caja/cambio', { monto: 100, sucursalId: e.s2.id });
  assert.equal((await dueno.borrar(`/api/panel/prendas/${p.id}`)).status, 409);

  const info = (await dueno.get(`/api/panel/sucursales/${e.s2.id}/delete-info`)).datos;
  assert.deepEqual([info.usuarios, info.prendas, info.ventas, info.gastos], [1, 1, 1, 1]);
  const copia = (await dueno.get(`/api/panel/sucursales/${e.s2.id}/export-data`)).datos;
  assert.deepEqual([copia.prendas.length, copia.ventas.length, 'color' in copia.prendas[0], 'para' in copia.prendas[0]], [1, 1, true, true]);
  assert.deepEqual([copia.ventas[0].detallesPrendas[0].rebaja, copia.ventas[0].detallesPrendas[0].motivoRebaja, copia.gastos[0].motivo], [15, 'Sin botón', 'Refresco']);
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
