// backend/test/publico.test.ts

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { abrir, cerrar, CLAVE, crearEmpresa, crearPrenda, crearUsuario, diaEn, entrar, Navegador, PIXEL, prisma } from './ayuda';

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
  const r = (await nav.get(`/api/tienda/prendas?tienda=${empresa.enlace}`)).datos;
  assert.deepEqual(r.items.map((p: any) => p.id), [visible.id]);
  assert.ok(!('empresaId' in r.items[0]) && !('sucursalId' in r.items[0]) && !('busqueda' in r.items[0]));
  assert.equal((await nav.get(`/api/tienda/prendas?tienda=${sinPlan.empresa.enlace}`)).datos.total, 0);
  assert.equal((await nav.get(`/api/tienda/prendas/${oculta.id}`)).status, 404);
  assert.equal((await nav.get(`/api/tienda/prendas/${visible.id}`)).datos.sucursal.nombre, 'Sucursal 1');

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
  const catalogo = async (extra = '') => (await nav.get(`/api/tienda/prendas?tienda=${empresa.enlace}&orden=precioMenor${extra}`)).datos;
  const ids = (r: any) => r.items.map((p: any) => p.id);
  assert.deepEqual(ids(await catalogo()), [rebajada, barata, normal]);
  const hasta80 = await catalogo('&hasta=80');
  assert.deepEqual(ids(hasta80), [rebajada, barata]);
  assert.equal(hasta80.precios.tramos.reduce((s: number, n: number) => s + n, 0), 3); // el reparto no depende del límite elegido
  assert.deepEqual(ids(await catalogo('&desde=70&hasta=90')), [barata]);

  assert.equal((await duena.put(`/api/panel/prendas/${rebajada}`, { rebaja: null })).status, 200);
  assert.deepEqual(ids(await catalogo()), [barata, normal, rebajada]);
  assert.equal((await nav.get('/api/tienda/prendas?hasta=-5')).status, 400);
});

test('se encuentra una prenda como la escribe la gente', async () => {
  const { empresa, sucursales: [s, otra] } = await crearEmpresa(undefined, 2, { nombre: `Percha Ñandú ${process.pid}` });
  await prisma.sucursal.update({ where: { id: otra.id }, data: { ciudad: 'Potosí' } });
  const web = { publicadoWeb: true };
  const jean = (await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Pantalón', marca: 'Alba', talla: '38', color: 'Azul', para: 'MUJER', detalles: 'Jean recto, tiro alto' })).id;
  const blusa = (await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Blusa', marca: 'Brisa', talla: 'S', color: 'Negro', detalles: 'Seda con botones' })).id;
  const polera = (await crearPrenda(empresa.id, otra.id, { ...web, tipo: 'Polera', talla: 'M', color: 'Rojo', para: 'NINO' })).id;

  const nav = new Navegador();
  const buscar = async (texto: string) => (await nav.get(`/api/tienda/prendas?tienda=${empresa.enlace}&buscar=${encodeURIComponent(texto)}`)).datos.items.map((p: any) => p.id).sort();
  for (const [texto, ...esperadas] of [
    ['pantalon', jean], ['PANTALÓN', jean], ['pantalones', jean], ['alba azul pantalon', jean], ['pantalón de mujer', jean], ['38', jean], ['3'], ['dama', jean],
    ['blusas negras', blusa], ['blusa de seda', blusa], ['talla s', blusa], ['blusa alba'],
    ['camiseta roja', polera], ['niño', polera], ['niños', polera], ['niña'], ['polera potosi', polera],
    ['ñandu', jean, blusa, polera], ['nandu blusa', blusa], ['de la', jean, blusa, polera], ['%'  , jean, blusa, polera],
  ]) assert.deepEqual(await buscar(texto), [...esperadas].sort(), texto);

  // Si se busca el nombre de la tienda, además sale la tienda
  const r = (await nav.get(`/api/tienda/prendas?buscar=${encodeURIComponent(empresa.nombre.toUpperCase())}`)).datos;
  assert.deepEqual([r.total, r.tiendas], [3, [{ nombre: empresa.nombre, enlace: empresa.enlace, ciudades: ['Potosí'], sucursales: 2, prendas: 3 }]]);
  assert.deepEqual((await nav.get('/api/tienda/prendas?buscar=blusa')).datos.tiendas, []);
});

test('los filtros aceptan varias opciones y dicen cuántas prendas hay en cada una', async () => {
  const { empresa, sucursales: [s] } = await crearEmpresa();
  const web = { publicadoWeb: true };
  await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Pantalón', talla: '38', color: 'Azul', para: 'MUJER' });
  await crearPrenda(empresa.id, s.id, { ...web, tipo: 'pantalones', talla: '30', color: 'Negro', para: 'HOMBRE' });
  await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Pantalón', talla: '9', color: 'Negro', para: 'UNISEX', estado: 'USADO' });
  await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Polera', talla: 'XL', color: 'Rojo', para: 'NINA', rebaja: 50 });
  await crearPrenda(empresa.id, s.id, { ...web, tipo: 'Polera', talla: 'XS', color: 'Negro' });

  const nav = new Navegador();
  const ver = async (extra = '') => {
    const { total, opciones } = (await nav.get(`/api/tienda/prendas?tienda=${empresa.enlace}${extra}`)).datos;
    return { total, ...Object.fromEntries(Object.entries(opciones).map(([k, v]) => [k, (v as any[]).map((o) => `${o.valor} ${o.cantidad}`)])) } as any;
  };
  const todo = await ver();
  assert.equal(todo.total, 5);
  assert.deepEqual(todo.tipo, ['Pantalón 3', 'Polera 2']); // "pantalones" es lo mismo
  assert.deepEqual(todo.talla, ['XS 1', 'XL 1', '9 1', '30 1', '38 1']);
  assert.deepEqual(todo.para, ['MUJER 2', 'HOMBRE 2', 'NINA 1']); // lo unisex sirve para los dos
  assert.deepEqual(todo.color, ['Negro 3', 'Rojo 1', 'Azul 1']);

  // Las opciones de un filtro no se achican por lo que ya se eligió en él, pero sí por los demás
  const negros = await ver('&color=Negro&color=Rojo');
  assert.deepEqual([negros.total, negros.color, negros.tipo], [4, ['Negro 3', 'Rojo 1', 'Azul 1'], ['Pantalón 2', 'Polera 2']]);
  const dos = await ver('&color=Negro&tipo=pantalon&para=HOMBRE');
  assert.deepEqual([dos.total, dos.talla], [2, ['9 1', '30 1']]);
  const nada = await ver('&color=Rojo&tipo=Pantal%C3%B3n');
  assert.deepEqual([nada.total, nada.color, nada.tipo], [0, ['Negro 2', 'Azul 1', 'Rojo 0'], ['Polera 1', 'Pantalón 0']]); // lo elegido no desaparece
  assert.equal((await ver('&rebajadas=si')).total, 1);
  assert.equal((await nav.get('/api/tienda/prendas?para=NADIE')).status, 400);
});

test('cada tienda tiene su página, y se la encuentra por nombre o por ciudad', async () => {
  const unico = `Taller ${process.pid}`;
  const { empresa, sucursales: [s1, s2] } = await crearEmpresa(undefined, 2, { nombre: `${unico} Uno` });
  const vacia = (await crearEmpresa(undefined, 1, { nombre: `${unico} Dos` })).empresa;
  await prisma.sucursal.update({ where: { id: s1.id }, data: { ciudad: 'Tarija', direccion: 'Calle 1', detalles: 'La llave está en la portería' } });
  await prisma.sucursal.update({ where: { id: s2.id }, data: { ciudad: 'Oruro', estado: 'CERRADO' } });
  await crearPrenda(empresa.id, s1.id, { publicadoWeb: true });

  const nav = new Navegador();
  const buscar = async (extra: string) => (await nav.get(`/api/tienda/tiendas?${extra}`)).datos;
  const r = await buscar(`buscar=${encodeURIComponent(unico)}`);
  assert.deepEqual([r.total, r.items[0].enlace, r.items[0].ciudades, r.items[0].prendas, r.items[0].muestras.length], [1, empresa.enlace, ['Tarija'], 1, 1]); // sin nada publicado no sale en la lista
  assert.deepEqual([r.ciudades, (await buscar(`buscar=${encodeURIComponent(unico)}&ciudad=oruro`)).total, (await buscar(`buscar=tarija+${process.pid}`)).total], [[{ valor: 'Tarija', cantidad: 1 }], 0, 1]);

  const pagina = await nav.get(`/api/tienda/tiendas/${empresa.enlace}`);
  assert.deepEqual([pagina.datos.nombre, pagina.datos.prendas, pagina.datos.sucursales], [empresa.nombre, 1, [{ nombre: 'Sucursal 1', ciudad: 'Tarija', direccion: 'Calle 1', horarios: '08:00 - 20:00', telefono: null }]]);
  assert.equal((await nav.get(`/api/tienda/tiendas/${vacia.enlace}`)).datos.prendas, 0); // su página ya existe
  assert.equal((await nav.get('/api/tienda/tiendas/no-existe')).status, 404);

  await prisma.empresa.update({ where: { id: empresa.id }, data: { estado: 'BLOQUEADO' } });
  assert.equal((await nav.get(`/api/tienda/tiendas/${empresa.enlace}`)).status, 404);
});

test('dos tiendas con el mismo nombre no comparten dirección, aunque se creen a la vez', async () => {
  const nombre = `Moda Íntima & Más ${process.pid}`;
  const abiertas = await Promise.all([1, 2, 3].map(async (i) =>
    (await (await entrar((await crearUsuario('CLIENTE')).correo)).post('/api/sesion/negocio', { nombre, telefono: `6555000${i}`, ciudad: ' cbba ', planId: 'plan-crecimiento' })).datos));
  const base = `moda-intima-mas-${process.pid}`;
  assert.deepEqual(abiertas.map((p) => p.empresa.enlace).sort(), [base, `${base}-2`, `${base}-3`]);
  assert.equal((await new Navegador().get(`/api/tienda/tiendas/${base}`)).datos.sucursales[0].ciudad, 'Cochabamba');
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
  for (const quien of [empleado, dueno]) assert.equal((await (await entrar(quien.correo)).post('/api/panel/caja/gastos', { monto: 5, motivo: 'Agua', sucursalId: s1.id })).status, 201);
  await (await entrar(dueno.correo)).put('/api/panel/caja/cambio', { monto: 100, sucursalId: s1.id });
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

test('eliminar la cuenta de quien tiene un negocio borra también el negocio, y nada de los demás', async () => {
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  const { empresa, sucursales: [s1, s2], dueno } = await crearEmpresa();
  const otra = await crearEmpresa();
  await crearPrenda(otra.empresa.id, otra.sucursales[0].id);
  const empleado = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s1.id });
  const duena = await entrar(dueno.correo);
  const { fotoPerfil } = (await duena.put('/api/sesion/foto', { foto: PIXEL })).datos;
  const prenda = (await duena.post('/api/panel/prendas', { codigo: 'BORRAR-1', tipoCodigo: 'MANUAL', tipo: 'Blusa', estado: 'NUEVO', precio: 100, foto: PIXEL, sucursalId: s1.id })).datos;
  assert.equal((await (await entrar(empleado.correo)).post('/api/panel/ventas', { prendaIds: [prenda.id] })).status, 201);
  assert.equal((await duena.post('/api/panel/caja/gastos', { monto: 5, motivo: 'Agua', sucursalId: s1.id })).status, 201);
  assert.equal((await duena.put('/api/panel/caja/cambio', { monto: 100, sucursalId: s1.id })).status, 200);
  assert.equal((await duena.put(`/api/panel/usuarios/${empleado.id}/sucursal`, { sucursalId: s2.id })).status, 200);
  const pago = (await jefe.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { meses: 1, monto: 100 })).datos;
  // La misma persona trabaja en otra tienda con el mismo correo: es otra cuenta
  const suTrabajo = await crearUsuario('EMPLEADO', { correo: dueno.correo, empresaId: otra.empresa.id, sucursalId: otra.sucursales[0].id });

  const deLaTienda = { where: { empresaId: empresa.id } };
  const contar = () => Promise.all([
    prisma.empresa.count({ where: { id: empresa.id } }), prisma.usuario.count({ where: { id: { in: [dueno.id, empleado.id] } } }), prisma.sucursal.count(deLaTienda),
    prisma.prenda.count(deLaTienda), prisma.venta.count(deLaTienda), prisma.gasto.count(deLaTienda), prisma.traslado.count({ where: { usuarioId: empleado.id } }),
  ]);
  // Si no se pide con la tienda, no se toca nada: pudo abrirla mientras alguien miraba su ficha
  const sinAvisar = await jefe.borrar(`/api/superadmin/usuarios/${dueno.id}`);
  assert.deepEqual([sinAvisar.status, sinAvisar.datos.message.includes(empresa.nombre), await contar()], [409, true, [1, 2, 2, 1, 1, 1, 1]]);
  assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${dueno.id}?conTienda=si`)).status, 200);
  assert.deepEqual(await contar(), [0, 0, 0, 0, 0, 0, 0]);
  for (const foto of [prenda.foto, fotoPerfil]) assert.equal((await jefe.get(foto)).status, 404);
  assert.equal((await duena.get('/api/sesion')).status, 401);

  const guardado = await prisma.pagoPlan.findUniqueOrThrow({ where: { id: pago.id } });
  assert.deepEqual([guardado.empresaId, guardado.tienda, guardado.monto], [null, empresa.nombre, 100]);
  assert.equal(await prisma.prenda.count({ where: { empresaId: otra.empresa.id } }), 1);
  assert.equal((await (await entrar(dueno.correo)).get('/api/sesion')).datos.id, suTrabajo.id);

  // Con el mismo correo puede empezar de cero
  assert.equal((await new Navegador().post('/api/sesion/registro', { nombreCompleto: 'Otra vez', correo: dueno.correo, password: CLAVE })).status, 201);
});

test('eliminar a alguien del equipo borra sus datos sin cambiar las ventas ni la caja de la tienda', async () => {
  const elJefe = await crearUsuario('SUPER_ADMIN');
  const jefe = await entrar(elJefe.correo);
  const { empresa, sucursales: [s1, s2], dueno } = await crearEmpresa();
  const puesto = { empresaId: empresa.id, sucursalId: s1.id };
  const nombre = `Rosa ${process.pid}`;
  const vendio = await crearUsuario('EMPLEADO', { ...puesto, nombreCompleto: nombre, telefono: '70000000', edad: 30, googleId: `google-${process.pid}` });
  const nuevo = await crearUsuario('EMPLEADO', puesto);
  const duena = await entrar(dueno.correo);
  const rosa = await entrar(vendio.correo);
  assert.equal((await rosa.post('/api/panel/ventas', { prendaIds: [(await crearPrenda(empresa.id, s1.id, { precio: 90 })).id] })).status, 201);
  assert.equal((await rosa.post('/api/panel/caja/gastos', { monto: 12, motivo: 'Almuerzo' })).status, 201);
  assert.equal((await duena.put(`/api/panel/usuarios/${vendio.id}/sucursal`, { sucursalId: s2.id })).status, 200);

  const mirar = async () => [(await duena.get('/api/panel/ventas')).datos, (await duena.get(`/api/panel/caja?sucursalId=${s1.id}`)).datos];
  const antes = await mirar();
  assert.deepEqual([antes[0].items[0].vendedor.nombreCompleto, antes[0].resumen.ingresos], [nombre, 90]);
  assert.equal((await duena.borrar(`/api/superadmin/usuarios/${nuevo.id}`)).status, 403);
  for (const { id } of [vendio, nuevo]) assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${id}`)).status, 200);
  assert.deepEqual(await mirar(), antes);

  assert.equal(await prisma.usuario.count({ where: { id: nuevo.id } }), 0);
  const queda = await prisma.usuario.findUniqueOrThrow({ where: { id: vendio.id }, include: { traslados: true } });
  assert.deepEqual([queda.nombreCompleto, queda.estado, queda.telefono, queda.edad, queda.googleId, queda.password, queda.traslados], [nombre, 'CERRADO', null, null, null, '', []]);
  assert.ok(queda.correo !== vendio.correo && queda.ci !== vendio.ci);
  assert.equal((await rosa.get('/api/sesion')).status, 401);
  assert.equal((await new Navegador().post('/api/sesion/entrar', { correo: vendio.correo, password: CLAVE })).status, 401);
  assert.equal((await jefe.get(`/api/superadmin/usuarios?buscar=${encodeURIComponent(nombre)}`)).datos.total, 0);
  // Su tienda puede volver a agregarla
  assert.equal((await duena.post('/api/panel/usuarios', { nombreCompleto: nombre, ci: vendio.ci, correo: vendio.correo, rol: 'EMPLEADO', sucursalId: s1.id, permisoEditarPrendas: false })).status, 201);

  assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${elJefe.id}?conTienda=si`)).status, 404); // la cuenta del super administrador no se borra desde aquí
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
  assert.equal((await jefe.put(`/api/superadmin/usuarios/${cliente.id}/estado`, { estado: 'BLOQUEADO' })).status, 200);
  assert.equal((await jefe.borrar(`/api/superadmin/usuarios/${cliente.id}`)).status, 200);
  assert.equal(await prisma.usuario.count({ where: { id: cliente.id } }), 0);
});

test('el super administrador ve quiénes se registran, como cliente o como negocio', async () => {
  const jefe = await entrar((await crearUsuario('SUPER_ADMIN')).correo);
  const marca = `registro-${process.pid}`;
  const hace = (dias: number) => new Date(Date.now() - dias * 86400000);
  const { empresa, sucursales: [s1], dueno } = await crearEmpresa('plan-crecimiento', 1, { nombre: `Tienda ${marca}`, fechaRegistro: hace(1) });
  await prisma.usuario.update({ where: { id: dueno.id }, data: { nombreCompleto: `Dueña ${marca}`, fechaIngreso: hace(40) } }); // fue cliente antes de abrir su tienda
  const cliente = await crearUsuario('CLIENTE', { nombreCompleto: `Cliente ${marca}`, fechaIngreso: hace(3) });
  const empleado = await crearUsuario('EMPLEADO', { nombreCompleto: `Empleado ${marca}`, empresaId: empresa.id, sucursalId: s1.id, correo: cliente.correo, fechaIngreso: hace(2) });

  const pedir = async (q = '') => (await jefe.get(`/api/superadmin/usuarios?buscar=${marca}${q}`)).datos;
  const todas = await pedir();
  assert.deepEqual(todas.items.map((u: any) => u.id), [dueno.id, empleado.id, cliente.id]); // cuenta el día en que abrió la tienda
  assert.deepEqual([todas.total, todas.conteos], [3, { NEGOCIO: 1, CLIENTE: 1, PERSONAL: 1 }]);
  assert.equal(todas.items[0].registro, empresa.fechaRegistro.toISOString());
  assert.deepEqual(todas.items[1].otras, [{ rol: 'CLIENTE', empresa: null }]);
  assert.deepEqual(todas.items[2].otras, [{ rol: 'EMPLEADO', empresa: empresa.nombre }]);
  assert.ok(todas.items.every((u: any) => !('googleId' in u) && !('password' in u)));

  const negocios = await pedir('&tipo=NEGOCIO');
  assert.deepEqual([negocios.total, negocios.items[0].id, negocios.conteos.CLIENTE], [1, dueno.id, 1]);
  assert.equal((await pedir('&tipo=PERSONAL&rol=ADMINISTRADOR')).total, 0);
  assert.deepEqual((await pedir(`&desde=${diaEn(-1)}`)).items.map((u: any) => u.id), [dueno.id]);
  assert.deepEqual((await pedir(`&hasta=${diaEn(-3)}`)).items.map((u: any) => u.id), [cliente.id]);
  assert.equal((await jefe.get('/api/superadmin/usuarios?buscar=%25_%25')).datos.total, 0); // los comodines son texto
  assert.equal((await jefe.get('/api/superadmin/usuarios?tipo=JEFES')).status, 400);
  assert.equal((await jefe.get('/api/superadmin/usuarios?desde=2026-99-01')).status, 400);

  const antes = (await jefe.get('/api/superadmin/resumen')).datos.registros;
  await crearUsuario('CLIENTE', { nombreCompleto: 'La última' });
  await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s1.id }); // al personal lo agrega su tienda
  const { registros } = (await jefe.get('/api/superadmin/resumen')).datos;
  assert.deepEqual([registros.hoy.clientes, registros.hoy.negocios, registros.semana.clientes], [antes.hoy.clientes + 1, antes.hoy.negocios, antes.semana.clientes + 1]);
  assert.deepEqual([registros.ultimos.length, registros.ultimos[0].nombre, registros.ultimos[0].tipo], [5, 'La última', 'CLIENTE']);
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
