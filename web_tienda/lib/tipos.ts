// Formas de los datos que entrega el backend.

export type Rol = "SUPER_ADMIN" | "OWNER_PRINCIPAL" | "CO_OWNER" | "ADMINISTRADOR" | "EMPLEADO" | "CLIENTE";
export type EstadoGeneral = "ACTIVO" | "BLOQUEADO" | "CERRADO" | "PENDIENTE";
export type EstadoVenta = "DISPONIBLE" | "RESERVADO" | "VENDIDO";
export type Condicion = "NUEVO" | "SEMI_NUEVO" | "USADO";
export type ParaQuien = "MUJER" | "HOMBRE" | "UNISEX" | "NINA" | "NINO" | "BEBE";
export type Metodo = "EFECTIVO" | "QR" | "TARJETA";
export type TipoCodigo = "BARRAS" | "QR" | "MANUAL";

/** Cómo va una tienda con su plan. GRACIA: venció, pero aún funciona. PAUSA y SIN_ACTIVAR: solo mirar, exportar y pagar. */
export type Situacion = "CORTESIA" | "PRUEBA" | "ACTIVA" | "GRACIA" | "PAUSA" | "SIN_ACTIVAR";

export interface Suscripcion {
  situacion: Situacion;
  /** Puede vender, agregar y publicar. */
  alDia: boolean;
  /** Último día gratis o pagado, incluido: "AAAA-MM-DD". Las fechas y los días solo llegan a los dueños. */
  venceEl: string | null;
  /** Último día en que la tienda funciona, contando los días de gracia. */
  cortaEl: string | null;
  /** Días hasta venceEl, o hasta cortaEl si ya está en gracia. 0 = hoy es el último; negativo = ya pasó. */
  quedan: number | null;
}

export interface Perfil {
  id: string;
  nombreCompleto: string;
  /** Vacío hasta que lo escribe: las cuentas de clientes no lo piden. */
  ci: string | null;
  correo: string;
  telefono: string | null;
  edad: number | null;
  fechaIngreso: string;
  fotoPerfil: string | null;
  rol: Rol;
  estado: EstadoGeneral;
  debeCambiarPass: boolean;
  permisoEditarPrendas: boolean;
  /** Ya tuvo sus días gratis: si crea otro negocio, no vuelve a tenerlos. */
  pruebaUsada: boolean;
  empresaId: string | null;
  sucursalId: string | null;
  sucursal: { nombre: string } | null;
  /** `enlace` es el nombre de la tienda en la dirección de su página: "boutique-alameda". */
  empresa: { nombre: string; enlace: string | null; estado: EstadoGeneral; plan: { id: string; nombre: string; accesoWeb: boolean }; suscripcion: Suscripcion; aviso: Pick<AvisoPago, "monto" | "noLlego"> | null } | null;
}

export interface Prenda {
  id: string;
  codigo: string;
  tipoCodigo: TipoCodigo;
  marca: string | null;
  tipo: string;
  talla: string | null;
  /** Uno de los de lib/ropa.ts. */
  color: string | null;
  para: ParaQuien | null;
  detalles: string | null;
  estado: Condicion;
  foto: string | null;
  precio: number;
  /** Precio final rebajado, no el monto que se descuenta. */
  rebaja: number | null;
  estadoVenta: EstadoVenta;
  publicadoWeb: boolean;
  creadoEn: string;
  sucursalId: string;
  sucursal: { nombre: string };
}

/** Una prenda puesta en la venta en curso. `menos` es lo que se le baja ahí mismo, además de la rebaja que ya traiga. */
export interface EnVenta extends Prenda { menos?: number; motivo?: string }

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface Venta {
  id: string;
  fecha: string;
  totalCobrado: number;
  sucursalId: string;
  vendedorId: string;
  vendedor: { nombreCompleto: string; rol: Rol };
  sucursal: { nombre: string; direccion: string | null };
  detallesPrendas: {
    id: string;
    precioVendido: number;
    /** Lo que se le bajó al venderla, además de la rebaja que ya tenía. */
    rebaja: number;
    motivoRebaja: string | null;
    prenda: Pick<Prenda, "id" | "codigo" | "marca" | "tipo" | "talla" | "detalles" | "foto" | "precio">;
  }[];
  metodosDePago: { metodo: Metodo; monto: number }[];
}

export interface EnSucursal { sucursalId: string; sucursal: string; ventas: number; ingresos: number }
export interface ResumenVentas {
  transacciones: number; ingresos: number; prendas: number;
  /** Lo que se bajó en el mostrador. */
  rebajado: number;
  /** De la que más vendió a la que menos. */
  porSucursal: EnSucursal[];
}

export interface Sucursal {
  id: string;
  nombre: string;
  ciudad: string | null;
  direccion: string | null;
  detalles: string | null;
  horarios: string | null;
  telefono: string | null;
  maxAdministradores: number;
  estado: EstadoGeneral;
  /** Lo que vendió en lo que va del mes. */
  ingresosMes: number;
  _count: { usuarios: number; prendas: number; ventas: number };
}

export interface Persona {
  id: string;
  nombreCompleto: string;
  ci: string | null;
  correo: string;
  telefono: string | null;
  edad: number | null;
  fechaIngreso: string;
  fotoPerfil: string | null;
  rol: Rol;
  estado: EstadoGeneral;
  debeCambiarPass: boolean;
  permisoEditarPrendas: boolean;
  sucursalId: string | null;
  sucursal: { nombre: string } | null;
}

/** Por dónde pasó alguien del equipo y lo que vendió en cada lugar. */
export interface Recorrido {
  /** Este mes, de la sucursal en que más vendió a la que menos. */
  mes: EnSucursal[];
  /** Desde que trabaja en la tienda. */
  total: { ventas: number; ingresos: number };
  /** Del más nuevo al más antiguo. */
  traslados: { id: string; fecha: string; de: string | null; a: string; movidoPor: string }[];
}

export interface Gasto {
  id: string;
  /** "AAAA-MM-DD" */
  dia: string;
  creadoEn: string;
  monto: number;
  motivo: string;
  /** N.º de factura o recibo. */
  factura: string | null;
  sucursalId: string;
  usuarioId: string;
  sucursal: { nombre: string };
  usuario: { nombreCompleto: string };
}

/** Lo que tiene que haber en el cajón: el cambio que se dejó, más lo cobrado en efectivo, menos los gastos. */
export interface CajaDeSucursal {
  sucursalId: string;
  sucursal: string;
  abierta: boolean;
  cambio: number;
  efectivo: number;
  gastado: number;
  queda: number;
}
export interface CajaDelDia { dia: string; cajas: CajaDeSucursal[]; gastos: Gasto[] }
export interface CajaDelMes {
  desde: string;
  hasta: string;
  gastado: number;
  gastos: Gasto[];
  /** Solo los días en que hubo algo, del más nuevo al más antiguo. */
  dias: { dia: string; efectivo: number; gastado: number }[];
}

/** Los tiempos en que se vende un plan, en meses. */
export type Meses = 1 | 3 | 12;

export interface Plan {
  id: string;
  nombre: string;
  /** Se ofrece en la portada y en Suscripción. */
  visible: boolean;
  /** Lo nuevo del plan, en una línea. */
  novedad: string | null;
  /** Sin contar las vendidas. */
  limitePrendas: number;
  limiteSucursal: number;
  limiteEmpleados: number;
  accesoWeb: boolean;
  /** Solo los tiempos que tienen precio. "final" ya trae la rebaja. */
  precios: { meses: Meses; lista: number; final: number }[];
  /** La rebaja que corre hoy. Sin fecha dura hasta que se quite. */
  rebaja: { pct: number; hasta: string | null } | null;
}

/** El mismo plan con lo que edita el Super Admin. */
export interface PlanAdmin extends Plan {
  precioBsMensual: number;
  precioBsTrimestral: number | null;
  precioBsAnual: number | null;
  rebajaPct: number;
  rebajaHasta: string | null;
  tiendas: number;
}

/** Lo que configura el Super Admin para toda la plataforma. */
export interface Ajustes { qr: string | null; whatsapp: string | null; diasPrueba: number; diasGracia: number }

export type Recurso = "sucursales" | "empleados" | "prendas";

export interface PagoPlan {
  id: string;
  fecha: string;
  plan: string;
  meses: number;
  monto: number;
  /** Primer y último día que cubre: "AAAA-MM-DD". */
  desde: string;
  hasta: string;
}

/** El plan de la tienda: cuánto usa, hasta cuándo le alcanza y lo que pagó. Solo para dueños. */
/** Una tienda dijo que ya pagó. Se borra cuando el Super Admin la activa. */
export interface AvisoPago {
  fecha: string;
  planId: string;
  plan: string;
  meses: number;
  monto: number;
  quien: string;
  /** El Super Admin buscó el dinero y no estaba. */
  noLlego: boolean;
}

export interface MiPlan {
  plan: Plan;
  uso: Record<Recurso, number>;
  /** null = sin límite */
  limites: Record<Recurso, number | null>;
  suscripcion: Suscripcion;
  aviso: AvisoPago | null;
  pagos: PagoPlan[];
}

export interface ResumenInicio {
  inventario: Record<EstadoVenta, number> & { total: number; valor: number };
  totales: { ingresos: number; ventas: number; prendas: number };
  hoy: Pick<ResumenVentas, "transacciones" | "ingresos" | "prendas"> & { fecha: string; ventas: Venta[] };
}

export interface Tramo { desde: string; ingresos: number; ventas: number; prendas: number }

export interface Reporte {
  desde: string | null;
  hasta: string | null;
  empresa: string;
  sucursal: string | null;
  /** De quién son las ventas, si se pidieron las de una sola persona. */
  persona: string | null;
  resumen: ResumenVentas & { porMetodo: Record<Metodo, number> };
  ventas: Venta[];
  /** null si el reporte es de una sola persona. */
  gastos: Gasto[] | null;
  inventario: Record<EstadoVenta, number>;
}

/** Prenda tal como la ve cualquiera en la tienda web. */
export interface PrendaPublica {
  id: string;
  codigo: string;
  tipo: string;
  marca: string | null;
  talla: string | null;
  color: string | null;
  estado: Condicion;
  precio: number;
  rebaja: number | null;
  foto: string | null;
  empresa: { nombre: string; enlace: string };
}

/** De cada uno de estos filtros del catálogo se pueden elegir varias opciones a la vez. */
export type FiltroLista = "para" | "tipo" | "talla" | "color" | "marca" | "estado" | "ciudad" | "tienda";
/** `nombre` llega solo si el valor no se puede mostrar tal cual. `cantidad`: las prendas que habría al elegirla, con lo demás igual. */
export interface OpcionFiltro { valor: string; nombre?: string; cantidad: number }

export interface CatalogoPublico extends Pagina<PrendaPublica> {
  /** Cuántas prendas hay en cada tramo de precio: el tramo i llega hasta (i + 1) × paso. */
  precios: { paso: number; tramos: number[] };
  opciones: Record<FiltroLista, OpcionFiltro[]>;
  /** Las tiendas que se llaman como lo que se buscó. */
  tiendas: TiendaResumen[];
}

export interface SucursalPublica { nombre: string; ciudad: string | null; direccion: string | null; horarios: string | null; telefono: string | null }

export interface FichaPublica extends PrendaPublica {
  para: ParaQuien | null;
  detalles: string | null;
  sucursal: SucursalPublica;
  parecidas: PrendaPublica[];
}

export interface TiendaResumen { nombre: string; enlace: string; ciudades: string[]; sucursales: number; /** Las publicadas. */ prendas: number }

export interface ListaTiendas extends Pagina<TiendaResumen & { muestras: Pick<PrendaPublica, "id" | "codigo" | "tipo" | "color" | "foto">[] }> { ciudades: OpcionFiltro[] }

export interface TiendaPublica { nombre: string; enlace: string; sucursales: SucursalPublica[]; prendas: number }

export interface EmpresaAdmin {
  id: string;
  nombre: string;
  fechaRegistro: string;
  /** BLOQUEADO si la suspendió el Super Admin. */
  estado: EstadoGeneral;
  plan: Pick<Plan, "id" | "nombre" | "limitePrendas" | "limiteSucursal" | "limiteEmpleados">;
  suscripcion: Suscripcion;
  aviso: AvisoPago | null;
  /** `sinEntrar`: todavía tiene la contraseña inicial de una tienda regalada. */
  dueno: (Pick<Persona, "id" | "nombreCompleto" | "correo" | "telefono" | "ci" | "estado"> & { sinEntrar: boolean }) | null;
  tiene: { sucursales: number; empleados: number; prendas: number; ventas: number; pagos: number };
}

/** De quién es un correo al que se le quiere dar una tienda. */
export interface CuentaRegalo {
  estado: "NUEVA" | "CON_CUENTA" | "CON_TIENDA" | "BLOQUEADA";
  nombre: string | null;
  telefono: string | null;
  tienda: { id: string; nombre: string } | null;
}

export interface PagoAdmin extends PagoPlan { nota: string | null; registradoPor: string }

/** Cómo llegó alguien a Wearti: abrió una tienda, creó su cuenta de cliente, o una tienda lo agregó a su equipo. */
export type TipoCuenta = "NEGOCIO" | "CLIENTE" | "PERSONAL";

export interface PersonaAdmin extends Pick<Persona, "id" | "nombreCompleto" | "correo" | "ci" | "telefono" | "fechaIngreso" | "fotoPerfil" | "estado" | "rol"> {
  conGoogle: boolean;
  emailVerificado: boolean;
  empresa: { nombre: string } | null;
  /** Desde cuándo está. Un negocio, desde el día en que abrió su tienda. */
  registro: string;
  /** Sus otras cuentas, con el mismo correo: quien trabaja en una tienda puede ser cliente de las demás. */
  otras: { rol: Rol; empresa: string | null }[];
}

export interface ResumenAdmin {
  tiendas: Record<Situacion | "SUSPENDIDA", number>;
  personal: number;
  clientes: number;
  prendas: number;
  ultimosPagos: (Pick<PagoPlan, "id" | "fecha" | "plan" | "meses" | "monto"> & { tienda: string; empresaId: string | null })[];
  /** Los últimos 12 meses, del más antiguo al actual. "desde" es el día 1 de cada mes. */
  cobros: { desde: string; monto: number; pagos: number }[];
  planes: { id: string; nombre: string; tiendas: number }[];
  /** Los que llegaron por su cuenta: al personal lo agrega cada tienda. */
  registros: Record<"hoy" | "semana" | "mes", { negocios: number; clientes: number }> & {
    ultimos: { id: string; nombre: string; tienda: string | null; tipo: TipoCuenta; registro: string }[];
  };
}
