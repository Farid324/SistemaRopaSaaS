// backend/prisma/demo.ts
//
// Una tienda de ejemplo con sucursales, personal, prendas y cuatro meses de ventas, y otras tres
// en cada momento del cobro (días gratis, plan vencido y en pausa), para probar el sistema sin
// cargar nada a mano. Todo es inventado. Se puede repetir: solo agrega lo que falta.
// Para quitarlas: Super Admin, Tiendas, Dar de baja, o borra la carpeta backend/.datos.

import { randomUUID } from 'crypto';
import type { EstadoPrenda, MetodoPago, ParaQuien, Prisma } from '@prisma/client';
import { hashPassword } from '../src/config/auth';
import { baseLocal, esProduccion } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { redondear } from '../src/shared/esquemas';
import { desdeBolivia, hoyReloj } from '../src/shared/fechas';
import { precioFinal } from '../src/shared/helpers';
import { type Color, textoDeBusqueda } from '../src/shared/ropa';
import { sumarDias, sumarMeses, textoDia } from '../src/shared/suscripcion';
import { enlaceLibre } from '../src/services/tienda.service';
import { sembrar } from './seed';

const CLAVE = 'demo1234';

// Azar con semilla fija: la tienda de ejemplo siempre sale igual.
let estado = 20260914;
const azar = () => {
  estado = (estado + 0x6d2b79f5) >>> 0;
  let t = estado;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (a: number, b: number) => a + Math.floor(azar() * (b - a + 1));
const uno = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];

const LETRAS = ['XS', 'S', 'M', 'L', 'XL'];
const NUMEROS = ['26', '28', '30', '32', '34', '36'];
const TIPOS = [
  { tipo: 'Blusa', prefijo: 'BLU', min: 70, max: 160, tallas: LETRAS, peso: 5, detalles: ['Algodón, manga larga', 'Lino crudo, cuello redondo', 'Seda, botones forrados', 'Estampado floral, manga corta', 'Escote en V, gasa'] },
  { tipo: 'Pantalón', prefijo: 'PAN', min: 120, max: 260, tallas: NUMEROS, peso: 5, detalles: ['Jean recto, azul oscuro', 'Gabardina beige', 'Tiro alto, pierna ancha', 'Jean negro, corte slim', 'Lino, cintura elástica'] },
  { tipo: 'Vestido', prefijo: 'VES', min: 150, max: 380, tallas: LETRAS, peso: 4, detalles: ['Largo midi, corte en A', 'Fiesta, espalda descubierta', 'Algodón, con bolsillos', 'Camisero, a rayas', 'Punto acanalado'] },
  { tipo: 'Chaqueta', prefijo: 'CHA', min: 220, max: 520, tallas: LETRAS, peso: 3, detalles: ['Jean con corderito', 'Cuero sintético negro', 'Impermeable, capucha desmontable', 'Paño gris, doble botonadura'] },
  { tipo: 'Polera', prefijo: 'POL', min: 45, max: 95, tallas: LETRAS, peso: 6, detalles: ['Algodón peinado, blanca', 'Cuello redondo, negra', 'Corte oversize', 'Rayas marineras', 'Estampado al frente'] },
  { tipo: 'Falda', prefijo: 'FAL', min: 80, max: 190, tallas: LETRAS, peso: 3, detalles: ['Plisada, largo midi', 'Jean, con abertura', 'Tubo, color vino', 'Vuelo amplio, estampada'] },
  { tipo: 'Sudadera', prefijo: 'SUD', min: 110, max: 230, tallas: LETRAS, peso: 3, detalles: ['Capucha y canguro', 'Felpa gruesa, gris', 'Cierre completo', 'Cuello alto'] },
  { tipo: 'Camisa', prefijo: 'CAM', min: 90, max: 210, tallas: LETRAS, peso: 3, detalles: ['Oxford celeste', 'Franela a cuadros', 'Lino blanco, manga larga', 'Manga corta, estampada'] },
] as const;
const BOLSA = TIPOS.flatMap((t) => Array<(typeof TIPOS)[number]>(t.peso).fill(t));
const MARCAS = ['Alba', 'Norte', 'Brisa', 'Olmo', 'Costa', 'Nube', 'Lienzo', null];

/** El color que ya dicen los detalles. Si hay varios, se reparten según el número de la prenda. */
const DE_COLOR: Record<string, Color[]> = {
  'Algodón, manga larga': ['Blanco', 'Celeste', 'Lila'], 'Lino crudo, cuello redondo': ['Beige'], 'Seda, botones forrados': ['Vino', 'Verde', 'Negro'],
  'Estampado floral, manga corta': ['Varios colores'], 'Escote en V, gasa': ['Negro', 'Rojo', 'Blanco'],
  'Jean recto, azul oscuro': ['Azul'], 'Gabardina beige': ['Beige'], 'Tiro alto, pierna ancha': ['Café', 'Negro', 'Blanco'], 'Jean negro, corte slim': ['Negro'], 'Lino, cintura elástica': ['Beige', 'Verde', 'Blanco'],
  'Largo midi, corte en A': ['Rojo', 'Verde', 'Azul', 'Negro'], 'Fiesta, espalda descubierta': ['Vino', 'Negro', 'Dorado'], 'Algodón, con bolsillos': ['Amarillo', 'Celeste', 'Blanco'],
  'Camisero, a rayas': ['Varios colores'], 'Punto acanalado': ['Gris', 'Café', 'Negro'],
  'Jean con corderito': ['Azul'], 'Cuero sintético negro': ['Negro'], 'Impermeable, capucha desmontable': ['Verde', 'Amarillo', 'Azul'], 'Paño gris, doble botonadura': ['Gris'],
  'Algodón peinado, blanca': ['Blanco'], 'Cuello redondo, negra': ['Negro'], 'Corte oversize': ['Gris', 'Lila', 'Verde', 'Café'], 'Rayas marineras': ['Varios colores'], 'Estampado al frente': ['Blanco', 'Negro', 'Amarillo'],
  'Plisada, largo midi': ['Verde', 'Beige', 'Negro'], 'Jean, con abertura': ['Azul'], 'Tubo, color vino': ['Vino'], 'Vuelo amplio, estampada': ['Varios colores'],
  'Capucha y canguro': ['Gris', 'Negro', 'Morado'], 'Felpa gruesa, gris': ['Gris'], 'Cierre completo': ['Azul', 'Negro', 'Rojo'], 'Cuello alto': ['Blanco', 'Vino', 'Verde'],
  'Oxford celeste': ['Celeste'], 'Franela a cuadros': ['Varios colores'], 'Lino blanco, manga larga': ['Blanco'], 'Manga corta, estampada': ['Varios colores'],
};
const PARA_QUIEN: Record<string, ParaQuien[]> = {
  Blusa: ['MUJER'], Vestido: ['MUJER', 'MUJER', 'MUJER', 'NINA'], Falda: ['MUJER', 'MUJER', 'MUJER', 'NINA'],
  Pantalón: ['MUJER', 'HOMBRE'], Camisa: ['HOMBRE', 'MUJER', 'HOMBRE'], Chaqueta: ['MUJER', 'HOMBRE', 'UNISEX'],
  Polera: ['HOMBRE', 'MUJER', 'UNISEX', 'NINO', 'NINA'], Sudadera: ['UNISEX', 'HOMBRE', 'MUJER', 'NINO'],
};
/** Sale de lo que la prenda ya tiene: así las de ejemplo que se cargaron antes quedan igual que las nuevas. */
function describir(p: { codigo: string; tipo: string; marca?: string | null; talla?: string | null; detalles?: string | null }) {
  const n = Number(p.codigo.slice(4)) || 0;
  const colores = DE_COLOR[p.detalles ?? ''];
  const para = PARA_QUIEN[p.tipo];
  const d = { para: para ? para[n % para.length] : null, color: colores ? colores[n % colores.length] : null };
  return { ...d, busqueda: textoDeBusqueda({ ...p, ...d }) };
}

const hoy = hoyReloj();
const diaDe = (atras: number, hora = 12, minuto = 0) => desdeBolivia(new Date(hoy.getTime() - atras * 86400000 + hora * 3600000 + minuto * 60000));

let password = '';
const persona = (d: Omit<Prisma.UsuarioUncheckedCreateInput, 'password'> & { password?: string }) =>
  prisma.usuario.create({ data: { password, debeCambiarPass: false, emailVerificado: true, ...d } });

/** Inventa las prendas de una tienda, con su numeración corrida: sigue desde los códigos que ya tenga. */
function percheros(empresaId: string, usados: string[] = []) {
  const prendas: Prisma.PrendaCreateManyInput[] = [];
  const correlativo = new Map<string, number>();
  for (const codigo of usados) {
    const [, prefijo, n] = /^([A-Z]{3})-(\d+)$/.exec(codigo) ?? [];
    if (prefijo) correlativo.set(prefijo, Math.max(correlativo.get(prefijo) ?? 0, Number(n)));
  }
  const nueva = (sucursalId: string, creadoEn: Date, extra: Partial<Prisma.PrendaCreateManyInput> = {}) => {
    const t = uno(BOLSA);
    const n = (correlativo.get(t.prefijo) ?? 0) + 1;
    correlativo.set(t.prefijo, n);
    const precio = Math.round(entre(t.min, t.max) / 5) * 5;
    const conRebaja = azar() < 0.18;
    const rebaja = conRebaja ? Math.round((precio * uno([0.7, 0.8, 0.85])) / 5) * 5 : null;
    const p = {
      id: randomUUID(), codigo: `${t.prefijo}-${String(n).padStart(4, '0')}`, tipoCodigo: 'BARRAS' as const,
      tipo: t.tipo, marca: uno(MARCAS), talla: uno(t.tallas), detalles: uno(t.detalles),
      estado: uno<EstadoPrenda>(['NUEVO', 'NUEVO', 'NUEVO', 'NUEVO', 'NUEVO', 'SEMI_NUEVO', 'USADO']),
      precio, rebaja, precioFinal: precioFinal({ precio, rebaja }),
      empresaId, sucursalId, creadoEn, actualizadoEn: creadoEn, ...extra,
    };
    prendas.push({ ...p, ...describir(p) });
    return p;
  };
  return { prendas, nueva };
}

// ═══════════════════ La tienda principal ═══════════════════

async function boutiqueAlameda() {
  const empresa = await prisma.empresa.create({ data: { nombre: 'Boutique Alameda', enlace: await enlaceLibre('Boutique Alameda', prisma), planId: 'plan-crecimiento', cobro: 'PRUEBA', venceEl: sumarDias(hoy, -98), fechaRegistro: diaDe(128) } });
  const [matriz, centro, norte] = await Promise.all(
    [
      { nombre: 'Casa matriz', ciudad: 'Cochabamba', direccion: 'Calle Comercio 25', horarios: '09:00 - 20:00', telefono: '70000001', detalles: 'Entrada por la galería', maxAdministradores: 2 },
      { nombre: 'Sucursal Centro', ciudad: 'Cochabamba', direccion: 'Avenida Principal 120, planta baja', horarios: '10:00 - 21:00', telefono: '70000002', maxAdministradores: 1 },
      { nombre: 'Sucursal Norte', ciudad: 'Santa Cruz', direccion: 'Calle Los Pinos 48', horarios: '08:30 - 19:00', telefono: '70000003', maxAdministradores: 1 },
    ].map((s) => prisma.sucursal.create({ data: { ...s, empresaId: empresa.id } })),
  );

  const suya = { empresaId: empresa.id };
  const duena = await persona({ ...suya, nombreCompleto: 'Mariana Salas', ci: '4811200', correo: 'duena@demo.test', telefono: '70010001', edad: 41, rol: 'OWNER_PRINCIPAL', sucursalId: matriz.id, fechaIngreso: diaDe(128) });
  await persona({ ...suya, nombreCompleto: 'Rodrigo Antelo', ci: '4920311', correo: 'socio@demo.test', telefono: '70010002', edad: 44, rol: 'CO_OWNER', fechaIngreso: diaDe(126) });
  const admin = await persona({ ...suya, nombreCompleto: 'Lucía Medina', ci: '6033140', correo: 'admin@demo.test', telefono: '70010003', edad: 33, rol: 'ADMINISTRADOR', sucursalId: matriz.id, fechaIngreso: diaDe(120) });
  const adminCentro = await persona({ ...suya, nombreCompleto: 'Óscar Vidal', ci: '6120877', correo: 'admin.centro@demo.test', telefono: '70010004', edad: 38, rol: 'ADMINISTRADOR', sucursalId: centro.id, fechaIngreso: diaDe(118) });
  const empleado = await persona({ ...suya, nombreCompleto: 'Camila Rojas', ci: '8841002', correo: 'empleado@demo.test', telefono: '70010005', edad: 24, rol: 'EMPLEADO', sucursalId: matriz.id, fechaIngreso: diaDe(110) });
  const vendeCentro = await persona({ ...suya, nombreCompleto: 'Iván Campos', ci: '8790415', correo: 'ivan@demo.test', telefono: '70010006', edad: 27, rol: 'EMPLEADO', sucursalId: centro.id, permisoEditarPrendas: true, fechaIngreso: diaDe(95) });
  const vendeNorte = await persona({ ...suya, nombreCompleto: 'Noemí Castro', ci: '9022781', correo: 'noemi@demo.test', telefono: '70010007', edad: 29, rol: 'EMPLEADO', sucursalId: norte.id, permisoEditarPrendas: true, fechaIngreso: diaDe(90) });
  await persona({ ...suya, nombreCompleto: 'Daniel Suárez', ci: '9155320', correo: 'daniel@demo.test', edad: 22, rol: 'EMPLEADO', sucursalId: norte.id, estado: 'BLOQUEADO', fechaIngreso: diaDe(60) });
  // Todavía no entró: al hacerlo con su CI como contraseña, el sistema le pide cambiarla.
  await persona({ ...suya, nombreCompleto: 'Paola Flores', ci: '9400118', correo: 'nueva@demo.test', password: await hashPassword('9400118'), debeCambiarPass: true, emailVerificado: false, edad: 20, rol: 'EMPLEADO', sucursalId: centro.id, fechaIngreso: diaDe(0, 8) });

  const equipo = [
    { sucursal: matriz, vendedores: [admin, empleado, empleado, empleado, duena], peso: 5 },
    { sucursal: centro, vendedores: [adminCentro, vendeCentro, vendeCentro], peso: 3 },
    { sucursal: norte, vendedores: [vendeNorte], peso: 2 },
  ];
  const turnos = equipo.flatMap((e) => Array<(typeof equipo)[number]>(e.peso).fill(e));

  const { prendas, nueva: nuevaPrenda } = percheros(empresa.id);
  const ventas: Prisma.VentaCreateManyInput[] = [];
  const detalles: Prisma.DetalleVentaCreateManyInput[] = [];
  const pagos: Prisma.PagoVentaCreateManyInput[] = [];

  // ── Cuatro meses de ventas, con más movimiento los fines de semana ──
  const ahora = Date.now();
  for (let atras = 118; atras >= 0; atras--) {
    const diaSemana = new Date(hoy.getTime() - atras * 86400000).getUTCDay();
    const cuantas = atras === 0 ? 5 : entre(1, 4) + (diaSemana === 6 ? 3 : diaSemana === 5 ? 1 : 0) - (diaSemana === 0 ? 1 : 0);
    for (let i = 0; i < cuantas; i++) {
      const { sucursal, vendedores } = uno(turnos);
      let fecha = diaDe(atras, entre(9, 19), entre(0, 59));
      if (fecha.getTime() > ahora) fecha = new Date(ahora - entre(5, 90) * 60000);
      const lote = Array.from({ length: uno([1, 1, 1, 2, 2, 3]) }, () =>
        nuevaPrenda(sucursal.id, new Date(fecha.getTime() - entre(3, 25) * 86400000), { estadoVenta: 'VENDIDO' }));
      const total = redondear(lote.reduce((s, p) => s + p.precioFinal, 0));
      const id = randomUUID();
      ventas.push({ id, fecha, totalCobrado: total, empresaId: empresa.id, sucursalId: sucursal.id, vendedorId: uno(vendedores).id });
      for (const p of lote) detalles.push({ ventaId: id, prendaId: p.id, precioVendido: p.precioFinal });
      const metodo = uno<MetodoPago>(['EFECTIVO', 'EFECTIVO', 'EFECTIVO', 'QR', 'QR', 'QR', 'TARJETA']);
      if (total >= 200 && azar() < 0.15) {
        const efectivo = Math.round(total / 20) * 10;
        pagos.push({ ventaId: id, metodo: 'EFECTIVO', monto: efectivo }, { ventaId: id, metodo: 'QR', monto: redondear(total - efectivo) });
      } else pagos.push({ ventaId: id, metodo, monto: total });
    }
  }

  // ── Lo que hay hoy en los percheros ──
  for (let i = 0; i < 96; i++) {
    const { sucursal } = uno(turnos);
    const reservada = azar() < 0.07;
    nuevaPrenda(sucursal.id, diaDe(entre(0, 40), entre(9, 18), entre(0, 59)), {
      estadoVenta: reservada ? 'RESERVADO' : 'DISPONIBLE', publicadoWeb: !reservada && azar() < 0.45,
    });
  }

  await prisma.$transaction([
    prisma.prenda.createMany({ data: prendas.map((p) => ((p.creadoEn as Date).getTime() > ahora ? { ...p, creadoEn: new Date(ahora), actualizadoEn: new Date(ahora) } : p)) }),
    prisma.venta.createMany({ data: ventas }),
    prisma.detalleVenta.createMany({ data: detalles }),
    prisma.pagoVenta.createMany({ data: pagos }),
  ]);
  console.log(`Tienda de ejemplo cargada: ${empresa.nombre}, con ${prendas.length} prendas y ${ventas.length} ventas.`);
}

// ═══════════════════ El cobro, para ver en Super Admin ═══════════════════

/** Pagos seguidos desde que se acabaron los días gratis. La tienda queda pagada hasta donde llegue el último. */
async function pagar(empresa: { id: string; nombre: string; venceEl: Date | null }, pagos: { atras: number; meses: number; monto: number; nota?: string }[]) {
  let vence = empresa.venceEl!;
  for (const [i, { atras, ...p }] of pagos.entries()) {
    const hasta = sumarMeses(vence, p.meses);
    await prisma.pagoPlan.create({
      data: {
        ...p, fecha: diaDe(atras, entre(9, 18), entre(0, 59)), empresaId: empresa.id, tienda: empresa.nombre, plan: 'Plan Crecimiento',
        desde: sumarDias(vence, 1), hasta, registradoPor: 'Super Administrador',
        antes: { planId: 'plan-crecimiento', cobro: i ? 'PAGADO' : 'PRUEBA', venceEl: textoDia(vence) },
      },
    });
    vence = hasta;
  }
  await prisma.empresa.update({ where: { id: empresa.id }, data: { cobro: 'PAGADO', venceEl: vence } });
}

/** Una tienda chica, con su dueña y algunas prendas publicadas. */
async function tiendaChica(d: { nombre: string; duena: string; correo: string; telefono: string; ciudad: string; diasAbierta: number; prendas: number; empresa: Partial<Prisma.EmpresaUncheckedCreateInput> }) {
  const empresa = await prisma.empresa.create({ data: { nombre: d.nombre, enlace: await enlaceLibre(d.nombre, prisma), planId: 'plan-crecimiento', fechaRegistro: diaDe(d.diasAbierta), ...d.empresa } });
  const casa = await prisma.sucursal.create({ data: { nombre: 'Casa matriz', empresaId: empresa.id, telefono: d.telefono, ciudad: d.ciudad } });
  await persona({ nombreCompleto: d.duena, ci: `CLIENTE-${randomUUID()}`, correo: d.correo, telefono: d.telefono, rol: 'OWNER_PRINCIPAL', pruebaUsada: true, empresaId: empresa.id, sucursalId: casa.id, fechaIngreso: diaDe(d.diasAbierta) });
  const { prendas, nueva } = percheros(empresa.id);
  for (let i = 0; i < d.prendas; i++) nueva(casa.id, diaDe(entre(1, d.diasAbierta), entre(9, 18)), { publicadoWeb: azar() < 0.5 });
  await prisma.prenda.createMany({ data: prendas });
  return empresa;
}

async function cobros() {
  const alameda = await prisma.empresa.findFirst({ where: { nombre: 'Boutique Alameda', pagos: { none: {} } } });
  if (alameda) {
    await pagar({ ...alameda, venceEl: sumarDias(hoy, -98) }, [
      { atras: 99, meses: 1, monto: 100, nota: 'QR' }, { atras: 69, meses: 1, monto: 100, nota: 'QR' }, { atras: 39, meses: 3, monto: 270, nota: 'Transferencia' },
    ]);
  }

  // De cuando las tiendas esperaban aprobación, esta era la solicitud de ejemplo
  const aurora = await prisma.usuario.findFirst({ where: { correo: 'solicitud@demo.test' } });
  if (aurora?.empresaId) {
    await prisma.usuario.update({ where: { id: aurora.id }, data: { correo: 'gratis@demo.test', fechaIngreso: diaDe(28) } });
    await prisma.empresa.update({ where: { id: aurora.empresaId }, data: { cobro: 'PRUEBA', venceEl: sumarDias(hoy, 2), fechaRegistro: diaDe(28) } });
  }
  const falta = async (correo: string) => !(await prisma.usuario.count({ where: { correo } }));
  if (await falta('gratis@demo.test')) {
    await tiendaChica({ nombre: 'Modas Aurora', duena: 'Teresa Aguilar', correo: 'gratis@demo.test', telefono: '70020001', ciudad: 'Santa Cruz', diasAbierta: 28, prendas: 14, empresa: { cobro: 'PRUEBA', venceEl: sumarDias(hoy, 2) } });
  }
  if (await falta('vencida@demo.test')) {
    const percha = await tiendaChica({ nombre: 'Percha Norte', duena: 'Silvia Durán', correo: 'vencida@demo.test', telefono: '70020002', ciudad: 'La Paz', diasAbierta: 92, prendas: 22, empresa: { cobro: 'PRUEBA', venceEl: sumarMeses(sumarDias(hoy, -2), -2) } });
    await pagar(percha, [{ atras: 60, meses: 1, monto: 100, nota: 'Efectivo' }, { atras: 31, meses: 1, monto: 100, nota: 'QR' }]);
  }
  if (await falta('pausa@demo.test')) {
    await tiendaChica({ nombre: 'Doble Costura', duena: 'Elena Paz', correo: 'pausa@demo.test', telefono: '70020003', ciudad: 'Cochabamba', diasAbierta: 36, prendas: 9, empresa: { cobro: 'PRUEBA', venceEl: sumarDias(hoy, -6) } });
  }
  if (await falta('activar@demo.test')) {
    const lucero = await tiendaChica({ nombre: 'Casa Lucero', duena: 'Rosa Medina', correo: 'activar@demo.test', telefono: '70020004', ciudad: 'Sucre', diasAbierta: 1, prendas: 0, empresa: { cobro: 'SIN_ACTIVAR' } });
    await prisma.avisoPago.create({ data: { empresaId: lucero.id, planId: 'plan-crecimiento', meses: 3, monto: 270, quien: 'Rosa Medina' } });
  }
}

/** A las tiendas de ejemplo cargadas antes les faltan la ciudad, el color y para quién es cada prenda. */
async function completar() {
  const deEjemplo = { empresa: { usuarios: { some: { rol: 'OWNER_PRINCIPAL', correo: { endsWith: '@demo.test' } } } } } satisfies Prisma.PrendaWhereInput;
  const CIUDADES: Record<string, string> = { 'Sucursal Norte': 'Santa Cruz', 'Percha Norte': 'La Paz', 'Modas Aurora': 'Santa Cruz' };
  for (const s of await prisma.sucursal.findMany({ where: { ...deEjemplo, ciudad: null }, include: { empresa: { select: { nombre: true } } } })) {
    await prisma.sucursal.update({ where: { id: s.id }, data: { ciudad: CIUDADES[s.nombre] ?? CIUDADES[s.empresa.nombre] ?? 'Cochabamba' } });
  }
  const faltan = await prisma.prenda.findMany({ where: { ...deEjemplo, para: null, color: null, tipo: { in: Object.keys(PARA_QUIEN) }, detalles: { in: Object.keys(DE_COLOR) } } });
  await prisma.$transaction(faltan.map((p) => prisma.prenda.update({ where: { id: p.id }, data: { ...describir(p), actualizadoEn: p.actualizadoEn } })));
}

/**
 * Lo de cada día en el mostrador de la tienda principal: el cambio que se deja, los gastos que salen de ahí,
 * alguien que cubrió otra sucursal unos días y lo que se rebaja al vender, por una falla o por regateo.
 */
async function mostrador() {
  const empresa = await prisma.empresa.findFirst({
    where: { usuarios: { some: { correo: 'duena@demo.test', rol: 'OWNER_PRINCIPAL' } }, sucursales: { every: { cambios: { none: {} }, gastos: { none: {} } } } },
    include: { sucursales: true, usuarios: true, prendas: { select: { codigo: true } } },
  });
  const lugar = (nombre: string) => empresa?.sucursales.find((s) => s.nombre === nombre);
  const quien = (correo: string) => empresa?.usuarios.find((u) => u.correo === correo);
  const [matriz, centro, norte] = [lugar('Casa matriz'), lugar('Sucursal Centro'), lugar('Sucursal Norte')];
  const [duena, camila, ivan, noemi] = [quien('duena@demo.test'), quien('empleado@demo.test'), quien('ivan@demo.test'), quien('noemi@demo.test')];
  if (!empresa || !matriz || !centro || !norte || !duena || !camila || !noemi || ivan?.sucursalId !== centro.id) return; // ya la cambiaron: se queda como está

  const gastos: Prisma.GastoCreateManyInput[] = [];
  const gastar = (sucursal: { id: string }, persona: { id: string }, atras: number, hora: number, monto: number, motivo: string, factura?: string) => {
    const creadoEn = diaDe(atras, hora, entre(0, 59));
    if (creadoEn.getTime() < Date.now()) gastos.push({ empresaId: empresa.id, sucursalId: sucursal.id, usuarioId: persona.id, dia: sumarDias(hoy, -atras), creadoEn, monto, motivo, factura });
  };
  for (let atras = 44; atras >= 0; atras--) {
    for (const { sucursal, persona, comen } of [{ sucursal: matriz, persona: camila, comen: 2 }, { sucursal: centro, persona: ivan, comen: 2 }, { sucursal: norte, persona: noemi, comen: 1 }]) {
      if (azar() < 0.7) gastar(sucursal, persona, atras, entre(12, 13), uno([18, 20, 25]) * comen, 'Almuerzo');
      if (azar() < 0.25) gastar(sucursal, persona, atras, entre(15, 17), entre(8, 14), 'Refresco');
      if (azar() < 0.07) gastar(sucursal, persona, atras, entre(9, 11), 10, 'Pasajes');
      if (azar() < 0.05) gastar(sucursal, persona, atras, entre(9, 11), entre(18, 35), 'Bolsas', String(entre(1200, 9800)));
    }
  }

  const { prendas, nueva } = percheros(empresa.id, empresa.prendas.map((p) => p.codigo));
  const ventas: Prisma.VentaCreateManyInput[] = [];
  const detalles: Prisma.DetalleVentaCreateManyInput[] = [];
  const pagos: Prisma.PagoVentaCreateManyInput[] = [];
  for (const { vendedor, sucursal, atras, hora, bajas, motivo } of [
    { vendedor: ivan, sucursal: matriz, atras: 8, hora: 11, bajas: [20, 20, 20, 20, 20], motivo: 'Lleva varias' },
    { vendedor: ivan, sucursal: matriz, atras: 8, hora: 17, bajas: [0] },
    { vendedor: ivan, sucursal: matriz, atras: 7, hora: 16, bajas: [30], motivo: 'Mancha' },
    { vendedor: ivan, sucursal: matriz, atras: 6, hora: 12, bajas: [0, 0] },
    { vendedor: ivan, sucursal: matriz, atras: 6, hora: 18, bajas: [20], motivo: 'Regateo' },
    { vendedor: camila, sucursal: matriz, atras: 3, hora: 15, bajas: [40], motivo: 'Le falta un botón' },
    { vendedor: camila, sucursal: matriz, atras: 1, hora: 18, bajas: [20, 20], motivo: 'Regateo' },
    { vendedor: noemi, sucursal: norte, atras: 2, hora: 10, bajas: [20] },
  ]) {
    const id = randomUUID();
    const fecha = diaDe(atras, hora, entre(0, 59));
    const lote = bajas.map((rebaja) => {
      const precio = entre(24, 50) * 5; // que alcance para la rebaja
      const p = nueva(sucursal.id, new Date(fecha.getTime() - entre(5, 30) * 86400000), { precio, rebaja: null, precioFinal: precio, estadoVenta: 'VENDIDO' });
      return { ventaId: id, prendaId: p.id, precioVendido: precio - rebaja, rebaja, motivoRebaja: rebaja ? motivo : undefined };
    });
    const total = lote.reduce((s, d) => s + d.precioVendido, 0);
    ventas.push({ id, fecha, totalCobrado: total, empresaId: empresa.id, sucursalId: sucursal.id, vendedorId: vendedor.id });
    detalles.push(...lote);
    pagos.push({ ventaId: id, metodo: uno<MetodoPago>(['EFECTIVO', 'EFECTIVO', 'QR']), monto: total });
  }

  const cambio = (u: { id: string }, de: { id: string; nombre: string }, a: { id: string; nombre: string }, fecha: Date) => ({ usuarioId: u.id, fecha, deId: de.id, de: de.nombre, aId: a.id, a: a.nombre, movidoPor: duena.nombreCompleto });
  await prisma.$transaction([
    prisma.cambioCaja.createMany({ data: [matriz, centro, norte].map((s) => ({ sucursalId: s.id, dia: sumarDias(hoy, -45), monto: s === norte ? 50 : 100 })) }),
    prisma.gasto.createMany({ data: gastos }),
    prisma.traslado.createMany({ data: [cambio(ivan, centro, matriz, diaDe(9, 19, 40)), cambio(ivan, matriz, centro, diaDe(5, 8, 15))] }),
    prisma.prenda.createMany({ data: prendas }),
    prisma.venta.createMany({ data: ventas }),
    prisma.detalleVenta.createMany({ data: detalles }),
    prisma.pagoVenta.createMany({ data: pagos }),
  ]);
}

/** Quienes se registraron para comprar. Noemí trabaja en Boutique Alameda y es clienta de otras tiendas con el mismo correo. */
async function clientes() {
  for (const c of [
    { nombreCompleto: 'Andrea Salinas', correo: 'cliente@demo.test', ci: 'CLIENTE-DEMO', fechaIngreso: diaDe(12, 21, 6) },
    { nombreCompleto: 'Noemí Castro', correo: 'noemi@demo.test', ci: 'CLIENTE-DEMO-2', fechaIngreso: diaDe(4, 20, 14) },
    { nombreCompleto: 'Gabriel Rocha', correo: 'gabriel@demo.test', ci: 'CLIENTE-DEMO-3', fechaIngreso: diaDe(1, 19, 42), emailVerificado: false },
  ]) if (!(await prisma.usuario.count({ where: { rol: 'CLIENTE', correo: c.correo } }))) await persona({ ...c, rol: 'CLIENTE' });
}

async function main() {
  if (esProduccion || !baseLocal) throw new Error('Los datos de ejemplo solo se cargan en la base de tu computadora: sus contraseñas las conoce cualquiera.');
  await sembrar();
  password = await hashPassword(CLAVE);
  if (!(await prisma.usuario.count({ where: { correo: 'duena@demo.test' } }))) await boutiqueAlameda();
  await cobros();
  await completar();
  await mostrador();
  await clientes();

  console.log(`Cuentas de ejemplo (contraseña ${CLAVE}): duena@demo.test, admin@demo.test, empleado@demo.test, cliente@demo.test`);
  console.log('Tiendas por cobrar: gratis@demo.test (días gratis), vencida@demo.test (plan vencido), pausa@demo.test (en pausa)');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
