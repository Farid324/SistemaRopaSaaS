// Formas de los datos que entrega el backend.

export type Rol = "SUPER_ADMIN" | "OWNER_PRINCIPAL" | "CO_OWNER" | "ADMINISTRADOR" | "EMPLEADO" | "CLIENTE";
export type EstadoGeneral = "ACTIVO" | "BLOQUEADO" | "CERRADO" | "PENDIENTE";
export type EstadoVenta = "DISPONIBLE" | "RESERVADO" | "VENDIDO";
export type Condicion = "NUEVO" | "SEMI_NUEVO" | "USADO";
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
  empresa: { nombre: string; estado: EstadoGeneral; plan: { id: string; nombre: string; accesoWeb: boolean }; suscripcion: Suscripcion } | null;
}

export interface Prenda {
  id: string;
  codigo: string;
  tipoCodigo: TipoCodigo;
  marca: string | null;
  tipo: string;
  talla: string | null;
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
    prenda: Pick<Prenda, "id" | "codigo" | "marca" | "tipo" | "talla" | "detalles" | "foto" | "precio">;
  }[];
  metodosDePago: { metodo: Metodo; monto: number }[];
}

export interface ResumenVentas { transacciones: number; ingresos: number; prendas: number }

export interface Sucursal {
  id: string;
  nombre: string;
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
export interface MiPlan {
  plan: Plan;
  uso: Record<Recurso, number>;
  /** null = sin límite */
  limites: Record<Recurso, number | null>;
  suscripcion: Suscripcion;
  pagos: PagoPlan[];
}

export interface ResumenInicio {
  inventario: Record<EstadoVenta, number> & { total: number; valor: number };
  totales: { ingresos: number; ventas: number; prendas: number };
  hoy: ResumenVentas & { fecha: string; ventas: Venta[] };
}

export interface Tramo { desde: string; ingresos: number; ventas: number; prendas: number }

export interface Reporte {
  desde: string | null;
  hasta: string | null;
  empresa: string;
  sucursal: string | null;
  resumen: ResumenVentas & { porMetodo: Record<Metodo, number> };
  ventas: Venta[];
  inventario: Record<EstadoVenta, number>;
}

/** Prenda tal como la ve cualquiera en la tienda web. */
export interface PrendaPublica {
  id: string;
  codigo: string;
  tipo: string;
  marca: string | null;
  talla: string | null;
  estado: Condicion;
  precio: number;
  rebaja: number | null;
  foto: string | null;
  empresa: { id: string; nombre: string };
}

export interface CatalogoPublico extends Pagina<PrendaPublica> {
  /** Cuántas prendas hay en cada tramo de precio: el tramo i llega hasta (i + 1) × paso. */
  precios: { paso: number; tramos: number[] };
}

export interface FichaPublica extends PrendaPublica {
  detalles: string | null;
  sucursal: { nombre: string; direccion: string | null; horarios: string | null; telefono: string | null };
  parecidas: PrendaPublica[];
}

export interface EmpresaAdmin {
  id: string;
  nombre: string;
  fechaRegistro: string;
  /** BLOQUEADO si la suspendió el Super Admin. */
  estado: EstadoGeneral;
  plan: Pick<Plan, "id" | "nombre" | "limitePrendas" | "limiteSucursal" | "limiteEmpleados">;
  suscripcion: Suscripcion;
  dueno: Pick<Persona, "id" | "nombreCompleto" | "correo" | "telefono" | "ci" | "estado"> | null;
  tiene: { sucursales: number; empleados: number; prendas: number; ventas: number; pagos: number };
}

export interface PagoAdmin extends PagoPlan { nota: string | null; registradoPor: string }

export interface PersonaAdmin extends Pick<Persona, "id" | "nombreCompleto" | "correo" | "ci" | "telefono" | "fechaIngreso" | "fotoPerfil" | "estado" | "rol"> {
  conGoogle: boolean;
  emailVerificado: boolean;
  empresa: { nombre: string } | null;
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
}
