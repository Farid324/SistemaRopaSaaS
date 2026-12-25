// backend/test/publico.test.ts

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { abrir, cerrar, CLAVE, crearEmpresa, crearPrenda, crearUsuario, entrar, Navegador, PIXEL, prisma } from './ayuda';

before(abrir);
after(cerrar);

test('el catálogo muestra solo lo publicado y sin datos internos', async () => {
  const { empresa, sucursales: [s] } = await crearEmpresa();
  const web = { publicadoWeb: true };
  const visible = await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Vestido', rebaja: 80 });
  await crearPrenda(empresa.id, s.id);
  await crearPrenda(empresa.id, s.id, { ...web, estadoVenta: 'VENDIDO' });
  await crearPrenda(empresa.id, s.id, { ...web, estadoVenta: 'RESERVADO' });
  const sinPlan = await crearEmpresa('plan-semilla', 1);
  const oculta = await crearPrenda(sinPlan.empresa.id, sinPlan.sucursales[0].id, web);

  const nav = new Navegador();
  const r = (await nav.get(`/api/tienda/prendas?tienda=${empresa.id}`)).datos;
  assert.deepEqual(r.items.map((p: any) => p.id), [visible.id]);
  assert.ok(!('empresaId' in r.items[0]) && !('sucursalId' in r.items[0]));
  assert.equal((await nav.get(`/api/tienda/prendas?tienda=${sinPlan.empresa.id}`)).datos.total, 0);
  assert.equal((await nav.get(`/api/tienda/prendas/${oculta.id}`)).status, 404);
  assert.equal((await nav.get(`/api/tienda/prendas/${visible.id}`)).datos.sucursal.nombre, 'Sucursal 1');
  assert.ok((await nav.get('/api/tienda/filtros')).datos.tiendas.some((t: any) => t.id === empresa.id));

  await prisma.empresa.update({ where: { id: empresa.id }, data: { estado: 'BLOQUEADO' } });
  assert.equal((await nav.get(`/api/tienda/prendas/${visible.id}`)).status, 404);
});

test('el catálogo ordena y filtra por lo que de verdad se paga', async () => {
  const { empresa, dueno, sucursales: [s] } = await crearEmpresa();
  const duena = await entrar(dueno.correo);
  const crear = async (precio: number, rebaja: number | null) =>
    (await duena.post('/api/panel/prendas', { codigo: `W-${precio}`, tipoCodigo: 'MANUAL', tipo: 'Blusa', estado: 'NUEVO', precio, rebaja, publicadoWeb: true, sucursalId: s.id })).datos.id as string;
  const [normal, rebajada, barata] = [await crear(100, null), await crear(120, 60), await crear(80, null)];

  const nav = new Navegador();
  const catalogo = async (extra = '') => (await nav.get(`/api/tienda/prendas?tienda=${empresa.id}&orden=precioMenor${extra}`)).datos;
  const ids = (r: any) => r.items.map((p: any) => p.id);
  assert.deepEqual(ids(await catalogo()), [rebajada, barata, normal]);
  const hasta80 = await catalogo('&hasta=80');
  assert.deepEqual(ids(hasta80), [rebajada, barata]);
  assert.equal(hasta80.precios.tramos.reduce((s: number, n: number) => s + n, 0), 3); // el reparto no depende del límite elegido

  assert.equal((await duena.put(`/api/panel/prendas/${rebajada}`, { rebaja: null })).status, 200);
  assert.deepEqual(ids(await catalogo()), [barata, normal, rebajada]);
  assert.equal((await nav.get('/api/tienda/prendas?hasta=-5')).status, 400);
});

test('solo el super administrador entra a su panel', async () => {
  const { dueno } = await crearEmpresa();
  assert.equal((await new Navegador().get('/api/superadmin/empresas')).status, 401);
  assert.equal((await (await entrar(dueno.correo)).get('/api/superadmin/empresas')).status, 403);
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  assert.equal((await jefe.get('/api/superadmin/empresas')).status, 200);
  assert.equal((await jefe.get('/api/panel/prendas')).status, 403);
});

test('dar de baja una tienda borra sus datos, conserva sus pagos y devuelve la cuenta a cliente', async () => {
  const { empresa, sucursales: [s1], dueno } = await crearEmpresa();
  const empleado = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s1.id });
  const p = await crearPrenda(empresa.id, s1.id);
  await (await entrar(empleado.correo)).post('/api/panel/ventas', { prendaIds: [p.id] });
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  const pago = (await jefe.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { meses: 1, monto: 100 })).datos;
  assert.equal((await jefe.post(`/api/superadmin/empresas/${empresa.id}/baja`, { motivo: 'Prueba' })).status, 200);
  assert.equal(await prisma.empresa.count({ where: { id: empresa.id } }), 0);
  assert.equal(await prisma.usuario.count({ where: { id: empleado.id } }), 0);
  const guardado = await prisma.pagoPlan.findUniqueOrThrow({ where: { id: pago.id } });
  assert.deepEqual([guardado.empresaId, guardado.tienda, guardado.monto], [null, empresa.nombre, 100]);
  const perfil = (await (await entrar(dueno.correo)).get('/api/sesion')).datos;
  assert.deepEqual([perfil.rol, perfil.estado, perfil.empresaId, perfil.sucursalId], ['CLIENTE', 'ACTIVO', null, null]);
});

test('suspender una tienda, cambiar su plan, y administrar personas', async () => {
  const { empresa, dueno } = await crearEmpresa();
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  assert.equal((await jefe.put(`/api/superadmin/empresas/${empresa.id}/estado`, { estado: 'BLOQUEADO' })).status, 200);
  assert.equal((await new Navegador().post('/api/sesion/entrar', { correo: dueno.correo, password: CLAVE })).datos.codigo, 'EMPRESA_SUSPENDIDA');
  await jefe.put(`/api/superadmin/empresas/${empresa.id}/estado`, { estado: 'ACTIVO' });
  await entrar(dueno.correo);
  assert.equal((await jefe.put(`/api/superadmin/empresas/${empresa.id}/plan`, { planId: 'plan-semilla' })).status, 200);
  assert.equal((await jefe.put(`/api/superadmin/empresas/${empresa.id}/plan`, { planId: 'no-existe' })).status, 404);

  const cliente = await crearUsuario('CLIENTE');
  assert.equal((await jefe.get(`/api/superadmin/usuarios?buscar=${encodeURIComponent(cliente.correo)}`)).datos.total, 1);
  assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${dueno.id}`)).status, 409);
  assert.equal((await jefe.put(`/api/superadmin/usuarios/${cliente.id}/estado`, { estado: 'BLOQUEADO' })).status, 200);
  assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${cliente.id}`)).status, 200);
});

test('el QR de cobro, el WhatsApp y los días gratis se editan desde el super administrador', async () => {
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  const { qr } = (await jefe.put('/api/superadmin/ajustes', { qr: PIXEL })).datos;
  assert.equal((await jefe.put('/api/superadmin/ajustes', { whatsapp: '+591 700-00-009' })).status, 200);
  assert.deepEqual((await new Navegador().get('/api/tienda/ajustes')).datos, { qr, whatsapp: '+591 700-00-009', diasPrueba: 30, diasGracia: 5 }); // guardar uno no borra el otro
  assert.equal((await new Navegador().get(qr)).status, 200);
  for (const mal of [{ qr: 'javascript:alert(1)' }, { whatsapp: 'llámame' }, { diasPrueba: -1 }, { diasGracia: 90 }, { diasPrueba: 'muchos' }]) {
    assert.equal((await jefe.put('/api/superadmin/ajustes', mal)).status, 400, JSON.stringify(mal));
  }
  const r = (await jefe.put('/api/superadmin/ajustes', { qr: 'https://ejemplo.test/qr.png', whatsapp: '', diasPrueba: 14, diasGracia: '3' })).datos;
  assert.deepEqual(r, { qr: 'https://ejemplo.test/qr.png', whatsapp: null, diasPrueba: 14, diasGracia: 3 });
  assert.equal((await jefe.get(qr)).status, 404);
  assert.deepEqual((await jefe.put('/api/superadmin/ajustes', { diasPrueba: 30, diasGracia: 5 })).datos.diasPrueba, 30);
});

test('las peticiones mal hechas responden claro', async () => {
  const nav = new Navegador();
  assert.equal((await nav.get('/api/no-existe')).status, 404);
  const vacio = await nav.post('/api/sesion/entrar', {});
  assert.deepEqual([vacio.status, vacio.datos.campo], [400, 'correo']);
  assert.equal((await nav.get('/health')).datos.status, 'ok');
});
