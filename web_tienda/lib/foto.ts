// Fotos del celular o de la cámara: se achican en el navegador antes de subirlas.

import { descargar } from "./archivos";

/** Descarga una imagen como PNG: las apps de los bancos no siempre abren un QR en WebP. */
export async function guardarPng(url: string, nombre: string) {
  try {
    const imagen = await createImageBitmap(await (await fetch(url)).blob());
    const lienzo = document.createElement("canvas");
    lienzo.width = imagen.width;
    lienzo.height = imagen.height;
    lienzo.getContext("2d")!.drawImage(imagen, 0, 0);
    imagen.close();
    const png = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/png"));
    descargar(`${nombre}.png`, png!, "image/png");
  } catch {
    window.open(url, "_blank", "noreferrer"); // está en otro sitio que no deja copiarla: al menos se abre
  }
}

/** Devuelve la imagen como data URL, con el lado mayor en `lado` píxeles y fondo blanco si era transparente. */
export async function comprimir(archivo: Blob, lado = 900): Promise<string> {
  const imagen = await createImageBitmap(archivo).catch(() => {
    throw new Error("No se pudo abrir esa imagen. Usa una foto JPG, PNG o WebP.");
  });
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const pincel = lienzo.getContext("2d")!;
  pincel.fillStyle = "#fff";
  pincel.fillRect(0, 0, lienzo.width, lienzo.height);
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const webp = lienzo.toDataURL("image/webp", 0.82);
  return webp.startsWith("data:image/webp") ? webp : lienzo.toDataURL("image/jpeg", 0.84); // Safari no sabe guardar WebP
}
