import type { ReactNode } from "react";
import { BookmarkSimpleIcon, CheckCircleIcon, ClockIcon, GiftIcon, HeartIcon, PauseCircleIcon, ProhibitIcon, ReceiptIcon, WarningCircleIcon, XCircleIcon } from "@phosphor-icons/react/ssr";
import { NOMBRE_ESTADO, unir } from "@/lib/formato";
import { type EstadoTienda, NOMBRE_ESTADO_TIENDA } from "@/lib/planes";
import type { EstadoGeneral, EstadoVenta } from "@/lib/tipos";

const TONOS = {
  exito: "bg-exito-suave text-exito",
  aviso: "bg-aviso-suave text-aviso",
  peligro: "bg-peligro-suave text-peligro",
  info: "bg-info-suave text-info",
  neutro: "bg-superficie-2 text-tinta-2",
  reservada: "bg-primario-suave text-reservada", // el mismo vino que en el gráfico del inventario
};

export function Insignia({ tono = "neutro", icono, children, className }: { tono?: keyof typeof TONOS; icono?: ReactNode; children: ReactNode; className?: string }) {
  return <span className={unir("inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-semibold whitespace-nowrap", TONOS[tono], className)}>{icono}{children}</span>;
}

const VENTA = {
  DISPONIBLE: { tono: "exito", Icono: CheckCircleIcon },
  RESERVADO: { tono: "reservada", Icono: BookmarkSimpleIcon },
  VENDIDO: { tono: "neutro", Icono: ReceiptIcon },
} as const;

export function InsigniaVenta({ estado }: { estado: EstadoVenta }) {
  const { tono, Icono } = VENTA[estado];
  return <Insignia tono={tono} icono={<Icono size={14} weight="fill" aria-hidden />}>{NOMBRE_ESTADO[estado]}</Insignia>;
}

const GENERAL = {
  ACTIVO: { tono: "exito", Icono: CheckCircleIcon, texto: "Activa" },
  BLOQUEADO: { tono: "peligro", Icono: ProhibitIcon, texto: "Bloqueada" },
  PENDIENTE: { tono: "aviso", Icono: ClockIcon, texto: "Pendiente" },
  CERRADO: { tono: "neutro", Icono: XCircleIcon, texto: "Cerrada" },
} as const;

const TIENDA = {
  ACTIVA: { tono: "exito", Icono: CheckCircleIcon },
  PRUEBA: { tono: "info", Icono: GiftIcon },
  GRACIA: { tono: "aviso", Icono: WarningCircleIcon },
  PAUSA: { tono: "peligro", Icono: PauseCircleIcon },
  SIN_ACTIVAR: { tono: "neutro", Icono: ClockIcon },
  CORTESIA: { tono: "neutro", Icono: HeartIcon },
  SUSPENDIDA: { tono: "peligro", Icono: ProhibitIcon },
} as const;

/** Cómo va una tienda con su plan. */
export function InsigniaTienda({ estado }: { estado: EstadoTienda }) {
  const { tono, Icono } = TIENDA[estado];
  return <Insignia tono={tono} icono={<Icono size={14} weight="fill" aria-hidden />}>{NOMBRE_ESTADO_TIENDA[estado][0]}</Insignia>;
}

export function InsigniaEstado({ estado, texto }: { estado: EstadoGeneral; texto?: string }) {
  const { tono, Icono, texto: propio } = GENERAL[estado];
  return <Insignia tono={tono} icono={<Icono size={14} weight="fill" aria-hidden />}>{texto ?? propio}</Insignia>;
}
