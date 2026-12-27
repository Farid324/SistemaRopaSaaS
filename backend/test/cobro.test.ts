// backend/test/cobro.test.ts
//
// Días gratis, pagos, pausa y planes.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { revisarVencimientos } from '../src/services/avisos.service';
import { hoyReloj } from '../src/shared/fechas';
import { aDia, sumarMeses, suscripcionDe, textoDia } from '../src/shared/suscripcion';
import { abrir, cerrar, CLAVE, crearEmpresa, crearPrenda, crearUsuario, diaEn, enDias, entrar, Navegador, prisma } from './ayuda';

before(abrir);
after(cerrar);

let numero = 60000000;
const negocio = (datos: object = {}) => ({ nombre: 'Modas del Sur', telefono: String(++numero), planId: 'plan-crecimiento', ...datos });
const superAdmin = async () => entrar((await crearUsuario('SUPER_ADMIN')).correo);
const dePlan = (datos: object = {}) => ({
  nombre: 'Plan Crecimiento', precioBsMensual: 100, precioBsTrimestral: 270, precioBsAnual: '', rebajaPct: 0, rebajaHasta: '',
  limitePrendas: 3000, limiteSucursal: 3, limiteEmpleados: 10, accesoWeb: true, novedad: '', visible: true, ...datos,
});

// ═══════════════════ Crear el negocio ═══════════════════

test('un cliente crea su negocio y empieza a vender en el momento, sin pagar', async () => {
  const cliente = await crearUsuario('CLIENTE', { ci: `CLIENTE-${Math.random()}` });
  const nav = await entrar(cliente.correo);
  for (const [mal, campo] of [[{ nombre: 'A' }, 'nombre'], [{ telefono: '123' }, 'telefono'], [{ telefono: 'llámame ya' }, 'telefono'], [{ planId: 'plan-semilla' }, 'planId'], [{ planId: 'no-existe' }, 'planId']] as const) {
    const r = await nav.post('/api/sesion/negocio', negocio(mal));
    assert.deepEqual([r.status, r.datos.campo], [400, campo]);
  }

  const r = await nav.post('/api/sesion/negocio', negocio({ nombre: '  Modas del Sur ', telefono: '+591 612-34567' }));
  assert.equal(r.status, 201);
  assert.deepEqual([r.datos.rol, r.datos.ci, r.datos.empresa.nombre, r.datos.sucursal.nombre], ['OWNER_PRINCIPAL', null, 'Modas del Sur', 'Casa matriz']);
  assert.deepEqual(r.datos.empresa.suscripcion, { situacion: 'PRUEBA', alDia: true, venceEl: diaEn(30), cortaEl: diaEn(30), quedan: 30 });
  assert.ok(!('cobro' in r.datos.empresa));

  // Con la misma sesión, sin volver a entrar
  const prenda = await nav.post('/api/panel/prendas', { codigo: 'A-1', tipo: 'Falda', precio: 50, publicadoWeb: true });
  assert.equal(prenda.status, 201);
  assert.equal((await new Navegador().get(`/api/tienda/prendas/${prenda.datos.id}`)).datos.sucursal.telefono, '+591 612-34567');
  assert.equal((await nav.post('/api/panel/ventas', { prendaIds: [prenda.datos.id] })).status, 201);
  assert.equal((await nav.post('/api/sesion/negocio', negocio())).status, 409);
});

test('tocar dos veces el botón no crea dos tiendas', async () => {
  const cliente = await crearUsuario('CLIENTE');
  const nav = await entrar(cliente.correo);
  const datos = negocio({ nombre: `Doble ${process.pid}` });
  const r = await Promise.all([1, 2, 3].map(() => nav.post('/api/sesion/negocio', datos)));
  assert.deepEqual(r.map((x) => x.status).sort(), [201, 409, 409]);
  assert.equal(await prisma.empresa.count({ where: { nombre: datos.nombre } }), 1);
});

test('los días gratis son una vez por persona y por WhatsApp', async () => {
  const jefe = await superAdmin();
  const cliente = await crearUsuario('CLIENTE');
  const primera = (await (await entrar(cliente.correo)).post('/api/sesion/negocio', negocio({ telefono: '61111111' }))).datos;

  // Otra persona con el mismo número, escrito distinto
  const otra = await entrar((await crearUsuario('CLIENTE')).correo);
  assert.equal((await otra.post('/api/sesion/negocio', negocio({ telefono: '+591 6111-1111' }))).datos.empresa.suscripcion.situacion, 'SIN_ACTIVAR');
  const sinPagar = await otra.post('/api/panel/prendas', { codigo: 'A-1', tipo: 'Falda', precio: 50 });
  assert.deepEqual([sinPagar.status, sinPagar.datos.codigo], [403, 'TIENDA_EN_PAUSA']);

  // La misma persona, después de dar de baja su primera tienda
  await jefe.post(`/api/superadmin/empresas/${primera.empresaId}/baja`);
  const segunda = await (await entrar(cliente.correo)).post('/api/sesion/negocio', negocio());
  assert.deepEqual([segunda.status, segunda.datos.empresa.suscripcion.situacion], [201, 'SIN_ACTIVAR']);
});

test('el super administrador decide cuántos días gratis hay, o ninguno', async () => {
  const jefe = await superAdmin();
  const abrirTienda = async () => (await (await entrar((await crearUsuario('CLIENTE')).correo)).post('/api/sesion/negocio', negocio())).datos.empresa.suscripcion;
  await jefe.put('/api/superadmin/ajustes', { diasPrueba: 14 });
  assert.deepEqual([(await abrirTienda()).venceEl], [diaEn(14)]);
  await jefe.put('/api/superadmin/ajustes', { diasPrueba: 0 });
  assert.equal((await abrirTienda()).situacion, 'SIN_ACTIVAR');
  await jefe.put('/api/superadmin/ajustes', { diasPrueba: 30 });
});

// ═══════════════════ Al día, en gracia o en pausa ═══════════════════

test('la situación cambia justo el día que corresponde', () => {
  const hoy = aDia('2026-12-25');
  const s = (cobro: 'PRUEBA' | 'PAGADO', vence: string) => {
    const { situacion, alDia, quedan } = suscripcionDe({ cobro, venceEl: aDia(vence) }, 5, hoy);
    return [situacion, alDia, quedan];
  };
  assert.deepEqual(s('PRUEBA', '2026-12-28'), ['PRUEBA', true, 3]);
  assert.deepEqual(s('PRUEBA', '2026-12-25'), ['PRUEBA', true, 0]); // el último día todavía funciona
  assert.deepEqual(s('PRUEBA', '2026-12-24'), ['PAUSA', false, -1]); // la prueba no tiene días de gracia
  assert.deepEqual(s('PAGADO', '2026-12-25'), ['ACTIVA', true, 0]);
  assert.deepEqual(s('PAGADO', '2026-12-24'), ['GRACIA', true, 4]);
  assert.deepEqual(s('PAGADO', '2026-12-20'), ['GRACIA', true, 0]);
  assert.deepEqual(s('PAGADO', '2026-12-19'), ['PAUSA', false, -1]);
  assert.equal(suscripcionDe({ cobro: 'CORTESIA', venceEl: null }, 5, hoy).alDia, true);
  assert.equal(suscripcionDe({ cobro: null, venceEl: null }, 5, hoy).situacion, 'SIN_ACTIVAR');

  const mes = (dia: string, meses: number) => textoDia(sumarMeses(aDia(dia), meses));
  assert.deepEqual([mes('2026-12-25', 1), mes('2027-01-31', 1), mes('2027-11-30', 3), mes('2028-02-29', 12)], ['2027-01-25', '2027-02-28', '2028-02-29', '2029-02-28']);
});

test('una tienda en pausa se puede mirar, pero no vende ni sale en el catálogo', async () => {
  const { empresa, sucursales: [s1, s2], dueno } = await crearEmpresa(undefined, 2, { cobro: 'PAGADO', venceEl: enDias(-5) });
  const empleado = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s1.id });
  const p = await crearPrenda(empresa.id, s1.id, { publicadoWeb: true });
  const [duena, vende, visita] = [await entrar(dueno.correo), await entrar(empleado.correo), new Navegador()];

  // Quinto y último día de gracia: todo funciona
  assert.equal((await duena.put(`/api/panel/prendas/${p.id}`, { precio: 90 })).status, 200);
  assert.equal((await visita.get(`/api/tienda/prendas/${p.id}`)).status, 200);

  await prisma.empresa.update({ where: { id: empresa.id }, data: { venceEl: enDias(-6) } });
  assert.equal((await visita.get(`/api/tienda/prendas/${p.id}`)).status, 404);
  assert.equal((await visita.get(`/api/tienda/prendas?tienda=${empresa.enlace}`)).datos.total, 0);
  assert.equal((await visita.get(`/api/tienda/tiendas/${empresa.enlace}`)).status, 404);
  assert.equal((await duena.get('/api/panel/prendas')).datos.total, 1);
  for (const r of [
    await vende.post('/api/panel/ventas', { prendaIds: [p.id] }),
    await duena.put(`/api/panel/prendas/${p.id}`, { precio: 1 }),
    await duena.post('/api/panel/prendas/importar', { prendas: [{}] }),
    await duena.post('/api/panel/sucursales', { nombre: 'Otra', direccion: 'Calle 3' }),
  ]) assert.deepEqual([r.status, r.datos.codigo], [403, 'TIENDA_EN_PAUSA']);

  // Lo que es seguridad u orden no se frena
  assert.equal((await duena.put(`/api/panel/usuarios/${empleado.id}/estado`, { estado: 'BLOQUEADO' })).status, 200);
  assert.equal((await duena.get(`/api/panel/sucursales/${s1.id}/export-data`)).status, 200);
  assert.equal((await duena.borrar(`/api/panel/sucursales/${s2.id}`)).status, 200);
  assert.equal((await duena.get('/api/panel/suscripcion')).datos.suscripcion.situacion, 'PAUSA');
});

test('el personal sabe si la tienda está en pausa, pero no hasta cuándo está pagada', async () => {
  const { empresa, sucursales: [s], dueno } = await crearEmpresa();
  const empleado = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s.id });
  const suscripcion = async (correo: string) => (await (await entrar(correo)).get('/api/sesion')).datos.empresa.suscripcion;
  assert.deepEqual(await suscripcion(empleado.correo), { situacion: 'ACTIVA', alDia: true, venceEl: null, cortaEl: null, quedan: null });
  assert.equal((await suscripcion(dueno.correo)).venceEl, diaEn(20));
});

// ═══════════════════ Pagos ═══════════════════

test('pagar antes no hace perder días, y un pago se puede anular', async () => {
  const jefe = await superAdmin();
  const { empresa, dueno } = await crearEmpresa(undefined, 1, { cobro: 'PRUEBA', venceEl: enDias(10) });
  const ruta = `/api/superadmin/empresas/${empresa.id}`;
  const ver = async () => (await jefe.get('/api/superadmin/empresas')).datos.find((e: any) => e.id === empresa.id);
  for (const mal of [{ monto: 100 }, { meses: 0, monto: 100 }, { meses: 1 }, { meses: 1, monto: -5 }, { meses: 36, monto: 1 }]) assert.equal((await jefe.post(`${ruta}/pagos`, mal)).status, 400);

  const uno = (await jefe.post(`${ruta}/pagos`, { meses: 1, monto: '100', nota: 'QR 4411' })).datos;
  const hasta = textoDia(sumarMeses(enDias(10), 1));
  assert.deepEqual([uno.desde, uno.hasta], [diaEn(11), hasta]); // los 10 días gratis que quedaban no se pierden
  const dos = (await jefe.post(`${ruta}/pagos`, { meses: 12, monto: 2500, planId: 'plan-corporativo' })).datos;
  assert.equal(dos.hasta, textoDia(sumarMeses(aDia(hasta), 12)));
  assert.deepEqual([(await ver()).plan.id, (await ver()).suscripcion.situacion, (await ver()).tiene.pagos], ['plan-corporativo', 'ACTIVA', 2]);

  const suyos = (await (await entrar(dueno.correo)).get('/api/panel/suscripcion')).datos.pagos;
  assert.deepEqual(suyos.map((p: any) => [p.monto, p.meses]), [[2500, 12], [100, 1]]);
  assert.ok(!('nota' in suyos[0]) && !('antes' in suyos[0])); // la nota es para el Super Admin

  assert.equal((await jefe.borrar(`/api/superadmin/pagos/${uno.id}`)).status, 409); // solo el último
  assert.equal((await jefe.borrar(`/api/superadmin/pagos/${dos.id}`)).status, 200);
  assert.deepEqual([(await ver()).plan.id, (await ver()).suscripcion.venceEl], ['plan-crecimiento', hasta]);
  assert.equal((await jefe.borrar(`/api/superadmin/pagos/${uno.id}`)).status, 200);
  assert.deepEqual([(await ver()).suscripcion.situacion, (await ver()).suscripcion.venceEl], ['PRUEBA', diaEn(10)]);
  assert.equal((await jefe.borrar(`/api/superadmin/pagos/${uno.id}`)).status, 404);
});

test('en gracia se cuenta desde que venció; después de una pausa, desde hoy', async () => {
  const jefe = await superAdmin();
  const pagar = async (venceEl: Date, cobro: 'PAGADO' | 'PRUEBA') => {
    const { empresa } = await crearEmpresa(undefined, 1, { cobro, venceEl });
    const { desde, hasta } = (await jefe.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { meses: 1, monto: 100 })).datos;
    return [desde, hasta];
  };
  assert.deepEqual(await pagar(enDias(-3), 'PAGADO'), [diaEn(-2), textoDia(sumarMeses(enDias(-3), 1))]);
  const desdeHoy = [diaEn(0), textoDia(sumarMeses(hoyReloj(), 1))];
  assert.deepEqual(await pagar(enDias(-40), 'PAGADO'), desdeHoy);
  assert.deepEqual(await pagar(enDias(-1), 'PRUEBA'), desdeHoy);
});

test('dos pagos registrados a la vez se suman, no se pisan', async () => {
  const jefe = await superAdmin();
  const { empresa } = await crearEmpresa(undefined, 1, { venceEl: enDias(5) });
  await Promise.all([1, 2, 3].map(() => jefe.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { meses: 1, monto: 100 })));
  let vence = enDias(5);
  for (let i = 0; i < 3; i++) vence = sumarMeses(vence, 1);
  assert.equal(textoDia((await prisma.empresa.findUniqueOrThrow({ where: { id: empresa.id } })).venceEl!), textoDia(vence));
});

test('regalar días, dejar gratis para siempre y ver cuánto entró', async () => {
  const jefe = await superAdmin();
  const { empresa } = await crearEmpresa(undefined, 1, { cobro: 'SIN_ACTIVAR', venceEl: null });
  const ruta = `/api/superadmin/empresas/${empresa.id}`;
  const situacion = async () => (await jefe.get('/api/superadmin/empresas')).datos.find((e: any) => e.id === empresa.id).suscripcion;

  assert.equal((await jefe.put(`${ruta}/vence`, { venceEl: '2027-02-30' })).status, 400);
  assert.equal((await jefe.put(`${ruta}/vence`, { venceEl: '2207-02-20' })).status, 400);
  assert.equal((await jefe.put(`${ruta}/vence`, { venceEl: diaEn(7) })).status, 200);
  assert.deepEqual([(await situacion()).situacion, (await situacion()).quedan], ['PRUEBA', 7]);

  assert.equal((await jefe.put(`${ruta}/gratis`, { planId: 'plan-crecimiento', hasta: null })).status, 200);
  assert.deepEqual(await situacion(), { situacion: 'CORTESIA', alDia: true, venceEl: null, cortaEl: null, quedan: null });
  assert.equal((await jefe.put(`${ruta}/vence`, { venceEl: diaEn(7) })).status, 409);
  await jefe.borrar(`${ruta}/gratis`);
  assert.deepEqual([(await situacion()).situacion, (await situacion()).cortaEl], ['ACTIVA', diaEn(5)]);

  const antes = (await jefe.get('/api/superadmin/resumen')).datos;
  await jefe.post(`${ruta}/pagos`, { meses: 3, monto: 270.5 });
  const despues = (await jefe.get('/api/superadmin/resumen')).datos;
  assert.equal(despues.cobros.length, 12);
  assert.equal(despues.cobros.at(-1).desde, `${diaEn(0).slice(0, 7)}-01`);
  assert.equal(Math.round((despues.cobros.at(-1).monto - antes.cobros.at(-1).monto) * 100) / 100, 270.5);
  assert.deepEqual([despues.ultimosPagos[0].tienda, despues.ultimosPagos[0].monto], [empresa.nombre, 270.5]);
  assert.equal(Object.values(despues.tiendas as Record<string, number>).reduce((a, b) => a + b, 0), await prisma.empresa.count());
});

test('el cobro es solo del super administrador, y la suscripción solo de los dueños', async () => {
  const { empresa, sucursales: [s], dueno } = await crearEmpresa();
  const admin = await crearUsuario('ADMINISTRADOR', { empresaId: empresa.id, sucursalId: s.id });
  const [duena, admi] = [await entrar(dueno.correo), await entrar(admin.correo)];
  assert.equal((await duena.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { meses: 12, monto: 0 })).status, 403);
  assert.equal((await duena.put(`/api/superadmin/empresas/${empresa.id}/vence`, { venceEl: diaEn(900) })).status, 403);
  assert.equal((await duena.put('/api/superadmin/planes/plan-crecimiento', dePlan({ precioBsMensual: 1 }))).status, 403);
  assert.equal((await duena.put(`/api/superadmin/empresas/${empresa.id}/gratis`, { planId: 'plan-corporativo', hasta: null })).status, 403);
  assert.equal((await duena.post('/api/superadmin/regalo', regalo())).status, 403);
  assert.equal((await admi.get('/api/panel/suscripcion')).status, 403);
  assert.equal((await admi.post('/api/panel/suscripcion/aviso', { planId: 'plan-crecimiento', meses: 1 })).status, 403);
  assert.equal((await admi.put('/api/panel/suscripcion/plan', { planId: 'plan-corporativo' })).status, 403);
});

// ═══════════════════ “Ya pagué” y activar ═══════════════════

const verTienda = async (jefe: Navegador, id: string) => (await jefe.get('/api/superadmin/empresas')).datos.find((e: any) => e.id === id);

test('la tienda avisa que pagó, el super administrador lo ve y la activa', async () => {
  const jefe = await superAdmin();
  const { empresa, sucursales: [s], dueno } = await crearEmpresa(undefined, 1, { cobro: 'SIN_ACTIVAR', venceEl: null });
  const [nav, vende] = [await entrar(dueno.correo), await entrar((await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s.id })).correo)];
  const avisar = (datos: object) => nav.post('/api/panel/suscripcion/aviso', datos);
  for (const [mal, codigo] of [[{ planId: 'plan-crecimiento', meses: 12 }, 400], [{ planId: 'plan-crecimiento' }, 400], [{ planId: 'plan-semilla', meses: 1 }, 404]] as const) assert.equal((await avisar(mal)).status, codigo);

  const r = await avisar({ planId: 'plan-crecimiento', meses: 3, monto: 1 }); // el monto no lo pone el navegador
  assert.deepEqual([r.status, r.datos.aviso.monto, r.datos.aviso.plan, r.datos.suscripcion.situacion], [201, 270, 'Plan Crecimiento', 'SIN_ACTIVAR']);
  const { aviso } = await verTienda(jefe, empresa.id);
  assert.deepEqual([aviso.planId, aviso.meses, aviso.monto, aviso.quien, aviso.noLlego], ['plan-crecimiento', 3, 270, dueno.nombreCompleto, false]);
  assert.deepEqual((await nav.get('/api/sesion')).datos.empresa.aviso, { monto: 270, noLlego: false });
  assert.equal((await vende.get('/api/sesion')).datos.empresa.aviso, null);
  assert.equal((await nav.post('/api/panel/prendas', { codigo: 'A-1', tipo: 'Falda', precio: 50 })).datos.codigo, 'TIENDA_EN_PAUSA'); // avisar no activa

  // Suspendida y con aviso: activar la deja lista para usar
  await jefe.put(`/api/superadmin/empresas/${empresa.id}/estado`, { estado: 'BLOQUEADO' });
  assert.equal((await jefe.post(`/api/superadmin/empresas/${empresa.id}/pagos`, { planId: 'plan-crecimiento', meses: 3, monto: 270 })).status, 201);
  const activa = await verTienda(jefe, empresa.id);
  assert.deepEqual([activa.aviso, activa.estado, activa.suscripcion.situacion], [null, 'ACTIVO', 'ACTIVA']);
  assert.equal((await nav.post('/api/panel/prendas', { codigo: 'A-1', tipo: 'Falda', precio: 50 })).status, 201);
});

test('si el pago no llegó, el dueño lo sabe y puede volver a avisar o retirarlo', async () => {
  const jefe = await superAdmin();
  const { empresa, dueno } = await crearEmpresa(undefined, 4, { planId: 'plan-corporativo' });
  const nav = await entrar(dueno.correo);
  const ruta = `/api/superadmin/empresas/${empresa.id}/no-llego`;
  const avisar = (planId: string) => nav.post('/api/panel/suscripcion/aviso', { planId, meses: 1 });
  assert.equal((await avisar('plan-crecimiento')).datos.codigo, 'NO_ENTRA_EN_EL_PLAN');
  assert.equal((await jefe.post(ruta)).status, 409);
  await avisar('plan-corporativo');
  assert.equal((await jefe.post(ruta)).status, 200);
  assert.equal((await nav.get('/api/panel/suscripcion')).datos.aviso.noLlego, true);
  assert.equal((await avisar('plan-corporativo')).datos.aviso.noLlego, false);
  assert.equal((await nav.borrar('/api/panel/suscripcion/aviso')).datos.aviso, null);
});

// ═══════════════════ Gratis ═══════════════════

test('dar gratis hasta un día o para siempre, sin quitarle días a quien pagó', async () => {
  const jefe = await superAdmin();
  const { empresa, dueno } = await crearEmpresa(undefined, 1, { venceEl: enDias(20) });
  const dar = (hasta: string | null, planId = 'plan-crecimiento') => jefe.put(`/api/superadmin/empresas/${empresa.id}/gratis`, { planId, hasta });
  const s = async () => { const e = await verTienda(jefe, empresa.id); return [e.suscripcion.situacion, e.suscripcion.venceEl, e.plan.id]; };
  for (const mal of ['2027-02-30', diaEn(0), '2207-02-20']) assert.equal((await dar(mal)).status, 400, mal);
  assert.equal((await dar(diaEn(20))).status, 409);
  assert.equal((await dar(diaEn(50), 'plan-corporativo')).status, 200);
  assert.deepEqual(await s(), ['ACTIVA', diaEn(50), 'plan-corporativo']);
  assert.equal((await dar(null)).status, 200);
  assert.deepEqual(await s(), ['CORTESIA', null, 'plan-crecimiento']);
  assert.equal((await (await entrar(dueno.correo)).post('/api/panel/suscripcion/aviso', { planId: 'plan-crecimiento', meses: 1 })).status, 409);
  assert.equal((await dar(diaEn(30))).status, 200);
  assert.deepEqual(await s(), ['PRUEBA', diaEn(30), 'plan-crecimiento']);
});

const regalo = (datos: object = {}) => ({ correo: `regalo${++numero}@prueba.test`, nombreCompleto: 'Rocío Paz', nombre: 'Modas Rocío', telefono: '70000000', planId: 'plan-crecimiento', hasta: null, ...datos });

test('regalar una tienda a alguien sin cuenta: entra con la contraseña inicial y elige la suya', async () => {
  const jefe = await superAdmin();
  const datos = regalo();
  assert.equal((await jefe.get(`/api/superadmin/regalo?correo=${datos.correo}`)).datos.estado, 'NUEVA');
  assert.equal((await jefe.post('/api/superadmin/regalo', { ...datos, nombreCompleto: '' })).datos.campo, 'nombreCompleto');

  const varias = await Promise.all([1, 2, 3].map(() => jefe.post('/api/superadmin/regalo', datos))); // tres toques, una tienda
  assert.deepEqual(varias.map((r) => r.status).sort(), [201, 409, 409]);
  const { id, clave } = varias.find((r) => r.status === 201)!.datos;
  assert.match(clave, /^[a-z2-9]{8}$/);
  assert.equal((await jefe.get(`/api/superadmin/regalo?correo=${datos.correo}`)).datos.tienda.nombre, 'Modas Rocío');
  assert.equal((await verTienda(jefe, id)).dueno.sinEntrar, true);

  const otra = (await jefe.post(`/api/superadmin/empresas/${id}/clave`)).datos.clave;
  await assert.rejects(entrar(datos.correo, clave)); // la primera ya no sirve
  const nav = await entrar(datos.correo, otra);
  const perfil = (await nav.get('/api/sesion')).datos;
  assert.deepEqual([perfil.rol, perfil.debeCambiarPass, perfil.empresa.suscripcion.situacion], ['OWNER_PRINCIPAL', true, 'CORTESIA']);
  assert.equal((await nav.post('/api/sesion/primer-ingreso', { nuevaPassword: otra })).status, 400);
  assert.equal((await nav.post('/api/sesion/primer-ingreso', { nuevaPassword: 'mi-propia-clave' })).status, 200);
  assert.equal((await nav.post('/api/panel/prendas', { codigo: 'A-1', tipo: 'Falda', precio: 50 })).status, 201);
  assert.equal((await verTienda(jefe, id)).dueno.sinEntrar, false);
  assert.equal((await jefe.post(`/api/superadmin/empresas/${id}/clave`)).status, 409);
});

test('regalar a quien ya tiene cuenta no le cambia la contraseña; a quien ya tiene tienda, no se puede', async () => {
  const jefe = await superAdmin();
  const regalar = async (correo: string) => jefe.post('/api/superadmin/regalo', regalo({ correo, hasta: diaEn(90) }));

  const cliente = await crearUsuario('CLIENTE');
  assert.equal((await regalar(cliente.correo.toUpperCase())).datos.clave, null);
  const perfil = (await (await entrar(cliente.correo)).get('/api/sesion')).datos;
  assert.deepEqual([perfil.nombreCompleto, perfil.empresa.suscripcion.venceEl], [cliente.nombreCompleto, diaEn(90)]);
  assert.deepEqual([(await regalar(cliente.correo)).status, (await regalar(cliente.correo)).datos.campo], [409, 'correo']);

  // Un registro sin confirmar pudo hacerlo cualquiera: su contraseña deja de servir
  const dudosa = await crearUsuario('CLIENTE', { emailVerificado: false });
  const { clave } = (await regalar(dudosa.correo)).datos;
  await assert.rejects(entrar(dudosa.correo, CLAVE));
  await entrar(dudosa.correo, clave);

  assert.equal((await regalar((await crearUsuario('CLIENTE', { estado: 'BLOQUEADO' })).correo)).status, 409);

  // Quien trabaja en otra tienda recibe una cuenta aparte, y la del trabajo queda igual
  const { empresa, sucursales: [s] } = await crearEmpresa();
  const empleado = await crearUsuario('EMPLEADO', { empresaId: empresa.id, sucursalId: s.id });
  const nueva = (await regalar(empleado.correo)).datos;
  assert.equal((await (await entrar(empleado.correo)).get('/api/sesion')).datos.rol, 'EMPLEADO');
  assert.equal((await (await entrar(empleado.correo, nueva.clave)).get('/api/sesion')).datos.rol, 'OWNER_PRINCIPAL');
});

// ═══════════════════ Planes ═══════════════════

test('mientras prueba, el dueño cambia de plan si lo que tiene entra en él', async () => {
  const { empresa, dueno } = await crearEmpresa('plan-corporativo', 4, { cobro: 'PRUEBA', venceEl: enDias(20) });
  const nav = await entrar(dueno.correo);
  const chico = await nav.put('/api/panel/suscripcion/plan', { planId: 'plan-crecimiento' });
  assert.deepEqual([chico.status, chico.datos.codigo], [409, 'NO_ENTRA_EN_EL_PLAN']);
  assert.match(chico.datos.message, /3 sucursales \(tienes 4\)/);
  const sobra = await prisma.sucursal.findFirstOrThrow({ where: { empresaId: empresa.id, nombre: 'Sucursal 4' } });
  await nav.borrar(`/api/panel/sucursales/${sobra.id}`);
  assert.equal((await nav.put('/api/panel/suscripcion/plan', { planId: 'plan-crecimiento' })).datos.plan.id, 'plan-crecimiento');
  assert.equal((await nav.put('/api/panel/suscripcion/plan', { planId: 'plan-semilla' })).status, 404); // no se ofrece

  await prisma.empresa.update({ where: { id: empresa.id }, data: { cobro: 'PAGADO' } });
  assert.equal((await nav.put('/api/panel/suscripcion/plan', { planId: 'plan-corporativo' })).status, 409);
});

test('precio, rebaja, límites y novedad de un plan se cambian y se ven en la portada', async () => {
  const jefe = await superAdmin();
  const guardar = (datos: object) => jefe.put('/api/superadmin/planes/plan-crecimiento', dePlan(datos));
  const enPortada = async () => (await new Navegador().get('/api/tienda/planes')).datos.find((p: any) => p.id === 'plan-crecimiento');

  const r = await guardar({ precioBsMensual: 125, rebajaPct: 15, rebajaHasta: diaEn(0), limitePrendas: 5000, novedad: 'Ahora 5.000 prendas, antes 3.000' });
  assert.deepEqual([r.status, r.datos.precioBsAnual, r.datos.rebajaHasta], [200, null, diaEn(0)]);
  const plan = await enPortada();
  assert.deepEqual(plan.precios, [{ meses: 1, lista: 125, final: 106 }, { meses: 3, lista: 270, final: 230 }]);
  assert.deepEqual([plan.rebaja, plan.limitePrendas, plan.novedad], [{ pct: 15, hasta: diaEn(0) }, 5000, 'Ahora 5.000 prendas, antes 3.000']);

  assert.equal((await guardar({ rebajaPct: 0, rebajaHasta: diaEn(9) })).datos.rebajaHasta, null); // al quitarla se va también su fecha
  await guardar({ rebajaPct: 15, rebajaHasta: diaEn(-1) }); // ya terminó
  assert.deepEqual([(await enPortada()).rebaja, (await enPortada()).precios[0]], [null, { meses: 1, lista: 100, final: 100 }]);

  for (const mal of [{ rebajaPct: 95 }, { rebajaPct: 12.5 }, { rebajaHasta: '2027-13-01' }, { precioBsMensual: 0 }, { limitePrendas: 0 }, { novedad: 'x'.repeat(61) }]) {
    assert.equal((await guardar(mal)).status, 400, JSON.stringify(mal));
  }

  await guardar({ visible: false });
  assert.equal(await enPortada(), undefined);
  assert.ok((await jefe.get('/api/superadmin/planes')).datos.some((p: any) => p.id === 'plan-crecimiento' && !p.visible));
  const unico = await jefe.put('/api/superadmin/planes/plan-corporativo', dePlan({ nombre: 'Plan Corporativo', visible: false }));
  assert.deepEqual([unico.status, unico.datos.campo], [409, 'visible']);
  assert.equal((await guardar({})).status, 200);
});

// ═══════════════════ Avisos ═══════════════════

test('avisa que se acaba el plan una vez por día, de día, y de la pausa una sola vez', async () => {
  const aLas = (hora: number, masDias = 0) => new Date(enDias(masDias).getTime() + (hora + 4) * 3600000);
  await prisma.empresa.updateMany({ data: { avisadaEl: enDias(60) } }); // las de otras pruebas, fuera
  const crear = async (cobro: 'PRUEBA' | 'PAGADO', dias: number) => (await crearEmpresa(undefined, 1, { cobro, venceEl: enDias(dias) })).empresa.id;
  const [en5, en3, gracia, pausada, vieja] = [await crear('PRUEBA', 5), await crear('PRUEBA', 3), await crear('PAGADO', -1), await crear('PRUEBA', -1), await crear('PRUEBA', -30)];
  const avisadas = async (cuando: Date) => (await revisarVencimientos(cuando)).map((a) => [a.id, a.situacion, a.quedan]).sort();

  // Quien ya mandó su comprobante no recibe un correo de cobro
  await prisma.avisoPago.create({ data: { empresaId: await crear('PRUEBA', 2), planId: 'plan-crecimiento', meses: 1, monto: 100, quien: 'Rosa' } });

  assert.deepEqual(await avisadas(aLas(7)), []); // muy temprano
  assert.deepEqual(await avisadas(aLas(10)), [[en3, 'PRUEBA', 3], [gracia, 'GRACIA', 4], [pausada, 'PAUSA', -1]].sort());
  assert.deepEqual(await avisadas(aLas(15)), []); // ya se avisó hoy
  assert.deepEqual(await avisadas(aLas(10, 1)), [[en3, 'PRUEBA', 2], [gracia, 'GRACIA', 3]].sort());
  assert.deepEqual(await avisadas(aLas(10, 2)), [[en5, 'PRUEBA', 3], [en3, 'PRUEBA', 1], [gracia, 'GRACIA', 2]].sort());
  assert.ok(![...(await avisadas(aLas(10, 3)))].some(([id]) => id === pausada || id === vieja));
});
