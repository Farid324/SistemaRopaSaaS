// backend/test/sesion.test.ts

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { abrir, cerrar, CLAVE, crearEmpresa, crearUsuario, entrar, Navegador, PIXEL, prisma } from './ayuda';

before(abrir);
after(cerrar);

test('entrar devuelve el perfil sin contraseña ni códigos y deja una cookie httpOnly', async () => {
  const { dueno, empresa } = await crearEmpresa();
  const nav = new Navegador();
  const mal = await nav.post('/api/sesion/entrar', { correo: dueno.correo, password: 'otra' });
  assert.equal(mal.status, 401);

  const bien = await nav.post('/api/sesion/entrar', { correo: `  ${dueno.correo.toUpperCase()} `, password: CLAVE });
  assert.equal(bien.status, 200);
  assert.equal(bien.datos.empresa.nombre, empresa.nombre);
  for (const secreto of ['password', 'resetPin', 'verificationPin', 'sesionVersion', 'googleId']) assert.ok(!(secreto in bien.datos), secreto);
  assert.match(bien.cabeceras.getSetCookie()[0], /HttpOnly/i);
  assert.match(bien.cabeceras.getSetCookie()[0], /SameSite=Lax/i);
  assert.equal((await nav.get('/api/sesion')).datos.id, dueno.id);
  assert.equal((await new Navegador().get('/api/sesion')).status, 401);
});

test('las contraseñas del sistema anterior siguen sirviendo y se guardan mejor al entrar', async () => {
  const { empresa, sucursales } = await crearEmpresa();
  const viejo = crypto.createHmac('sha256', 'boutique-salt-2025').update('mi-clave').digest('hex');
  const u = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: sucursales[0].id, password: viejo });
  await entrar(u.correo, 'mi-clave');
  const { password } = await prisma.usuario.findUniqueOrThrow({ where: { id: u.id } });
  assert.match(password, /^scrypt\$/);
  await entrar(u.correo, 'mi-clave');
});

test('quien trabaja en una tienda también puede ser cliente con su mismo correo', async () => {
  const { empresa, sucursales, dueno } = await crearEmpresa();
  const u = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: sucursales[0].id, emailVerificado: false });
  const registrar = (correo: string, password: string) => new Navegador().post('/api/sesion/registro', { correo, password, nombreCompleto: 'Como Cliente' });
  assert.equal((await registrar(u.correo, 'de-cliente')).status, 201);

  // La cuenta del trabajo queda igual, y la nueva no sirve hasta confirmar el correo
  const trabajo = await prisma.usuario.findUniqueOrThrow({ where: { id: u.id } });
  assert.deepEqual([trabajo.password, trabajo.nombreCompleto, trabajo.empresaId], [u.password, u.nombreCompleto, empresa.id]);
  const nav = new Navegador();
  assert.equal((await nav.post('/api/sesion/entrar', { correo: u.correo, password: 'de-cliente' })).datos.codigo, 'VERIFICAR_CORREO');
  const cliente = await prisma.usuario.findFirstOrThrow({ where: { correo: u.correo, rol: 'CLIENTE' } });
  assert.equal((await nav.post('/api/sesion/verificar', { correo: u.correo, pin: cliente.verificationPin })).status, 200);

  // Cada contraseña abre su cuenta; con la misma en las dos, se elige
  assert.equal((await (await entrar(u.correo)).get('/api/sesion')).datos.id, u.id);
  assert.equal((await (await entrar(u.correo, 'de-cliente')).get('/api/sesion')).datos.id, cliente.id);
  await prisma.usuario.update({ where: { id: cliente.id }, data: { password: u.password } });
  const { elegir } = (await new Navegador().post('/api/sesion/entrar', { correo: u.correo, password: CLAVE })).datos;
  assert.deepEqual(elegir.map((c: any) => [c.rol, c.empresa]).sort(), [['CLIENTE', null], ['EMPLEADO', empresa.nombre]]);

  // Con una cuenta de cliente ya confirmada, o de quien tiene su propia tienda, no hay segunda
  assert.equal((await registrar(u.correo, 'otra-mas')).datos.codigo, 'CORREO_EN_USO');
  assert.equal((await registrar(dueno.correo, 'otra-mas')).datos.codigo, 'CORREO_EN_USO');
});

test('un cliente nuevo confirma su correo con el código y queda dentro', async () => {
  const nav = new Navegador();
  const correo = `nuevo.${process.pid}@prueba.test`;
  assert.equal((await nav.post('/api/sesion/registro', { correo, password: 'clave123', nombreCompleto: 'Cliente Nuevo' })).status, 201);
  const antes = await nav.post('/api/sesion/entrar', { correo, password: 'clave123' });
  assert.equal(antes.status, 403);
  assert.equal(antes.datos.codigo, 'VERIFICAR_CORREO');

  const { verificationPin } = await prisma.usuario.findFirstOrThrow({ where: { correo } });
  const otro = verificationPin === '111111' ? '222222' : '111111';
  assert.equal((await nav.post('/api/sesion/verificar', { correo, pin: otro })).status, 400);
  const r = await nav.post('/api/sesion/verificar', { correo, pin: verificationPin });
  assert.equal(r.status, 200);
  assert.equal(r.datos.rol, 'CLIENTE');
  assert.equal((await nav.get('/api/panel/prendas')).status, 403);
});

test('el código de recuperación no se puede adivinar probando', async () => {
  const { dueno } = await crearEmpresa();
  const nav = new Navegador();
  await nav.post('/api/sesion/olvide', { correo: dueno.correo });
  const { resetPin } = await prisma.usuario.findUniqueOrThrow({ where: { id: dueno.id } });
  const estados = [];
  for (let i = 0; i < 8; i++) {
    const pin = String(100000 + i);
    estados.push((await nav.post('/api/sesion/verificar-pin', { correo: dueno.correo, pin: pin === resetPin ? '999999' : pin })).status);
  }
  assert.deepEqual(estados, [400, 400, 400, 400, 400, 400, 429, 429]);
  assert.equal((await nav.post('/api/sesion/restablecer', { correo: dueno.correo, pin: resetPin, nuevaPassword: 'clave-nueva' })).status, 429);
});

test('restablecer la contraseña cierra las sesiones abiertas', async () => {
  const { dueno } = await crearEmpresa();
  const abierta = await entrar(dueno.correo);
  const nav = new Navegador();
  await nav.post('/api/sesion/olvide', { correo: dueno.correo });
  const { resetPin } = await prisma.usuario.findUniqueOrThrow({ where: { id: dueno.id } });
  assert.equal((await nav.post('/api/sesion/restablecer', { correo: dueno.correo, pin: resetPin, nuevaPassword: 'clave-nueva' })).status, 200);
  assert.equal((await abierta.get('/api/sesion')).status, 401);
  await entrar(dueno.correo, 'clave-nueva');
  assert.equal((await nav.post('/api/sesion/restablecer', { correo: dueno.correo, pin: resetPin, nuevaPassword: 'otra-mas' })).status, 400);
});

test('pedir un código para un correo que no existe responde igual', async () => {
  const { dueno } = await crearEmpresa();
  const nav = new Navegador();
  const existe = await nav.post('/api/sesion/olvide', { correo: dueno.correo });
  const noExiste = await nav.post('/api/sesion/olvide', { correo: 'nadie@prueba.test' });
  assert.deepEqual([existe.status, existe.datos], [noExiste.status, noExiste.datos]);
});

test('el personal nuevo debe cambiar su contraseña antes de usar el panel', async () => {
  const { empresa, sucursales } = await crearEmpresa();
  const u = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: sucursales[0].id, debeCambiarPass: true });
  const nav = await entrar(u.correo);
  const bloqueado = await nav.get('/api/panel/prendas');
  assert.equal(bloqueado.status, 403);
  assert.equal(bloqueado.datos.codigo, 'CAMBIAR_CONTRASENA');
  assert.equal((await nav.post('/api/sesion/primer-ingreso', { nuevaPassword: '123' })).status, 400);
  assert.equal((await nav.post('/api/sesion/primer-ingreso', { nuevaPassword: 'mi-propia-clave' })).status, 200);
  assert.equal((await nav.get('/api/panel/prendas')).status, 200);
});

test('bloquear a alguien o suspender la tienda corta la sesión en el momento', async () => {
  const { empresa, sucursales, dueno } = await crearEmpresa();
  const u = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: sucursales[0].id });
  const nav = await entrar(u.correo);
  const navDueno = await entrar(dueno.correo);
  assert.equal((await navDueno.put(`/api/panel/usuarios/${u.id}/estado`, { estado: 'BLOQUEADO' })).status, 200);
  assert.equal((await nav.get('/api/panel/ventas')).status, 401);
  const r = await new Navegador().post('/api/sesion/entrar', { correo: u.correo, password: CLAVE });
  assert.equal(r.datos.codigo, 'CUENTA_BLOQUEADA');

  await prisma.empresa.update({ where: { id: empresa.id }, data: { estado: 'BLOQUEADO' } });
  assert.equal((await navDueno.get('/api/panel/ventas')).status, 401);
});

test('cambiar la contraseña pide la actual, conserva esta sesión y cierra las demás', async () => {
  const { dueno } = await crearEmpresa();
  const aqui = await entrar(dueno.correo);
  const otra = await entrar(dueno.correo);
  assert.equal((await aqui.post('/api/sesion/contrasena', { contrasenaActual: 'no-es', nuevaContrasena: 'clave-nueva' })).status, 400);
  assert.equal((await aqui.post('/api/sesion/contrasena', { contrasenaActual: CLAVE, nuevaContrasena: 'clave-nueva' })).status, 200);
  assert.equal((await aqui.get('/api/sesion')).status, 200);
  assert.equal((await otra.get('/api/sesion')).status, 401);
});

test('cada quien corrige sus datos, pero el nombre del personal lo cambia la tienda', async () => {
  const { empresa, sucursales, dueno } = await crearEmpresa();
  const u = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: sucursales[0].id });
  const nav = await entrar(dueno.correo);
  const r = await nav.put('/api/sesion/perfil', { nombreCompleto: 'Nombre Corregido', telefono: '70000000', edad: 41, rol: 'SUPER_ADMIN', ci: 'otro' });
  assert.deepEqual([r.status, r.datos.nombreCompleto, r.datos.telefono, r.datos.edad, r.datos.rol, r.datos.ci], [200, 'Nombre Corregido', '70000000', 41, 'OWNER_PRINCIPAL', dueno.ci]);

  const emp = await entrar(u.correo);
  assert.equal((await emp.put('/api/sesion/perfil', { nombreCompleto: 'Otro Nombre', telefono: '71111111' })).status, 403);
  const suyo = await emp.put('/api/sesion/perfil', { nombreCompleto: u.nombreCompleto, telefono: '71111111', edad: '' });
  assert.deepEqual([suyo.status, suyo.datos.telefono, suyo.datos.edad], [200, '71111111', null]);
  assert.equal((await new Navegador().put('/api/sesion/perfil', { telefono: '1' })).status, 401);
});

test('la foto de perfil se guarda, se muestra y al cambiarla se borra la anterior', async () => {
  const { dueno } = await crearEmpresa();
  const nav = await entrar(dueno.correo);
  const { fotoPerfil } = (await nav.put('/api/sesion/foto', { foto: PIXEL })).datos;
  const vista = await new Navegador().get(fotoPerfil);
  assert.equal(vista.status, 200);
  assert.equal(vista.cabeceras.get('content-type'), 'image/png');
  assert.match(vista.cabeceras.get('cache-control')!, /immutable/);

  assert.equal((await nav.put('/api/sesion/foto', { foto: 'data:image/png;base64,PHN2Zz4=' })).status, 400);
  assert.equal((await nav.put('/api/sesion/foto', { foto: null })).datos.fotoPerfil, null);
  assert.equal((await nav.get(fotoPerfil)).status, 404);
});

test('si un correo tiene cuenta en dos tiendas, se elige a cuál entrar', async () => {
  const a = await crearEmpresa();
  const b = await crearEmpresa();
  const correo = `doble.${process.pid}@prueba.test`;
  const enA = await crearUsuario('EMPLEADO', { correo, empresaId: a.empresa.id, sucursalId: a.sucursales[0].id });
  await crearUsuario('ADMINISTRADOR', { correo, empresaId: b.empresa.id, sucursalId: b.sucursales[0].id });
  const nav = new Navegador();
  const r = await nav.post('/api/sesion/entrar', { correo, password: CLAVE });
  assert.equal(r.datos.elegir.length, 2);
  assert.equal(nav.cookie, '');
  const elegida = await nav.post('/api/sesion/entrar', { correo, password: CLAVE, usuarioId: enA.id });
  assert.equal(elegida.datos.empresaId, a.empresa.id);
});
