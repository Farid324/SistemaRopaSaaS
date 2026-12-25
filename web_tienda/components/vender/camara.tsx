"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CameraSlashIcon, ImageIcon, XIcon } from "@phosphor-icons/react";
import { Boton, BotonIcono, claseBoton } from "@/components/ui/boton";
import { motivoCamara } from "@/lib/camara";
import { animar } from "@/lib/movimiento";

const FORMATOS = ["ean_13", "ean_8", "code_128", "code_39", "upc_a", "upc_e", "codabar", "itf", "qr_code"] as const;
interface Detector { detect(imagen: ImageBitmapSource): Promise<{ rawValue: string; format: string }[]> }
let detector: Promise<Detector> | undefined;

/** Usa el lector del propio navegador si lo tiene (Android) y si no, uno que viaja con la web. */
function obtenerDetector(): Promise<Detector> {
  return (detector ??= (async () => {
    const Nativo = (globalThis as { BarcodeDetector?: { new (o: { formats: readonly string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    const admite = (await Nativo?.getSupportedFormats().catch((): string[] => [])) ?? [];
    if (Nativo && FORMATOS.every((f) => admite.includes(f))) return new Nativo({ formats: FORMATOS });
    const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
    // zxing-wasm llega con barcode-detector: se sirve desde aquí y no desde un sitio ajeno
    prepareZXingModule({ overrides: { locateFile: () => new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href } });
    return new BarcodeDetector({ formats: [...FORMATOS] });
  })());
}

/** Lee códigos con la cámara, uno tras otro. El mismo código no se repite hasta que sale de la imagen. */
export function Camara({ alLeer, alCerrar }: { alLeer: (codigo: string) => void; alCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const laser = useRef<HTMLSpanElement>(null);
  const [fallo, setFallo] = useState("");
  const [lista, setLista] = useState(false);
  const leer = useEffectEvent((codigo: string) => {
    animar(laser.current, [{ opacity: 1, transform: "scaleY(5)" }, { opacity: 0.75, transform: "none" }], { duration: 300, easing: "ease-out" });
    navigator.vibrate?.(40);
    alLeer(codigo);
  });

  useEffect(() => {
    let viva = true;
    let flujo: MediaStream | undefined;
    let espera: ReturnType<typeof setTimeout>;
    let ultimo = "";
    let vistoEn = 0;

    async function mirar(d: Detector) {
      const v = video.current;
      if (!viva || !v) return;
      if (v.readyState >= 2) {
        const codigo = (await d.detect(v).catch(() => []))[0]?.rawValue.trim();
        if (codigo && viva) {
          if (codigo !== ultimo || performance.now() - vistoEn > 1500) leer(codigo);
          ultimo = codigo;
          vistoEn = performance.now();
        }
      }
      espera = setTimeout(() => void mirar(d), 110);
    }

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("sin cámara");
        const [f, d] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } }),
          obtenerDetector(),
        ]);
        if (!viva) return f.getTracks().forEach((t) => t.stop());
        flujo = f;
        video.current!.srcObject = f;
        await video.current!.play();
        setLista(true);
        void mirar(d);
      } catch (e) {
        if (viva) setFallo(motivoCamara(e, "Usa el lector, escribe el código o sube una foto."));
      }
    })();
    return () => {
      viva = false;
      clearTimeout(espera);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function deFoto(archivo: File | undefined) {
    if (!archivo) return;
    try {
      const d = await obtenerDetector();
      const codigo = (await d.detect(await createImageBitmap(archivo)))[0]?.rawValue.trim();
      if (codigo) alLeer(codigo);
      else setFallo("No se ve ningún código en esa foto. Acércate más y que esté bien iluminado.");
    } catch {
      setFallo("No se pudo leer esa foto. Prueba con otra o escribe el código.");
    }
  }

  return (
    <div className="relative overflow-clip rounded-panel bg-barra text-barra-tinta" data-sobre-barra>
      {fallo ? (
        <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
          <CameraSlashIcon size={32} aria-hidden className="text-barra-tinta-2" />
          <p role="alert" className="max-w-[44ch]">{fallo}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <label className={claseBoton({ variante: "primario" })}>
              <ImageIcon size={18} aria-hidden />Usar una foto
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void deFoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <Boton variante="barra" onClick={alCerrar}>Cerrar cámara</Boton>
          </div>
        </div>
      ) : (
        <>
          <video ref={video} muted playsInline className="aspect-video max-h-[42dvh] w-full object-cover" />
          <span ref={laser} aria-hidden className={`laser absolute inset-x-[8%] top-1/2 h-0.5 ${lista ? "opacity-75" : "opacity-0"}`} />
          <p className="absolute inset-x-0 bottom-0 bg-barra/75 px-4 py-2 text-center text-sm" aria-live="polite">{lista ? "Pon el código sobre la línea roja" : "Abriendo la cámara…"}</p>
          <BotonIcono etiqueta="Cerrar cámara" variante="barra" onClick={alCerrar} className="absolute top-2 right-2 bg-barra/75"><XIcon size={20} aria-hidden /></BotonIcono>
        </>
      )}
    </div>
  );
}
