import type { MetadataRoute } from "next";

/** Para instalar la web en el celular o la computadora: icono propio y sin la barra del navegador. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ClickModa",
    short_name: "ClickModa",
    description: "Inventario, ventas, personal y sucursales de tu tienda de ropa.",
    lang: "es-BO",
    start_url: "/entrar", // con la sesión abierta, lleva directo a lo de cada quien
    scope: "/",
    display: "standalone",
    background_color: "#faf6ea",
    theme_color: "#000000",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-recortable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Vender", url: "/panel/vender" },
      { name: "Inventario", url: "/panel/inventario" },
    ],
  };
}
