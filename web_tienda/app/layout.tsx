import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Avisos } from "@/components/ui/avisos";
import { ProveedorConfirmar } from "@/components/ui/confirmar";
import { TemaInicial } from "@/components/ui/tema";
import { BARRA_FONDO } from "@/lib/colores";
import { origen } from "@/lib/servidor";
import "./globals.css";

const archivo = localFont({
  src: "./fuentes/archivo-latin.woff2",
  weight: "100 900",
  variable: "--fuente-archivo",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await origen()), // lo que se comparte lleva la dirección completa, en cualquier dominio
    title: { default: "ClickModa: inventario, ventas y tienda web para tu ropa", template: "%s | ClickModa" },
    description: "Sistema para tiendas de ropa: inventario con código de barras, ventas, sucursales, personal y catálogo en la web.",
    applicationName: "ClickModa",
    openGraph: { siteName: "ClickModa", locale: "es_BO", type: "website" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  ...BARRA_FONDO,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-BO" data-tema="claro" className={archivo.variable} suppressHydrationWarning>
      <head>
        <TemaInicial />
      </head>
      {/* Hay extensiones del navegador que le agregan atributos antes de que cargue la página */}
      <body className="font-sans" suppressHydrationWarning>
        <ProveedorConfirmar>{children}</ProveedorConfirmar>
        <Avisos />
      </body>
    </html>
  );
}
