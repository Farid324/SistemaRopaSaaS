"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, type RefObject, use, useEffect, useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { CintaViva, type ControlCinta, type Escena } from "@/components/cinta/cinta-viva";
import { HuellaViva } from "@/components/cinta/huella-viva";
import { MarcaViva } from "@/components/cinta/marca";
import type { Nudo, Recorrido } from "@/components/cinta/motor";
import { useEnvio } from "@/lib/ganchos";
import { inicioDe } from "@/lib/rutas";
import type { Perfil } from "@/lib/tipos";

interface Acceso {
  cinta: RefObject<ControlCinta | null>;
  /** Cambia lo que lleva impreso la cinta. */
  rotular: (texto: string | null) => void;
}
const Contexto = createContext<Acceso | null>(null);
function useAcceso() {
  const a = use(Contexto);
  if (!a) throw new Error("useAcceso solo funciona en las pantallas de acceso");
  return a;
}
export const useRotulo = () => useAcceso().rotular;

const ULTIMA = "ultima-tienda";
const leerUltima = () => { try { return localStorage.getItem(ULTIMA); } catch { return null; } };

/** Como useEnvio, pero si algo falla la cinta se sacude. */
export function useEnvioAcceso() {
  const { cinta } = useAcceso();
  const { marcar, enviar, ...resto } = useEnvio();
  return {
    ...resto,
    marcar(errores: Record<string, string>) { cinta.current?.sacudir(); marcar(errores); },
    async enviar<T>(tarea: () => Promise<T>) {
      const r = await enviar(tarea);
      if (!r.ok) cinta.current?.sacudir();
      return r;
    },
  };
}

/** Lo que pasa al entrar: se recuerda la tienda, la cinta se recoge y se abre su página. */
export function useEntrada() {
  const { cinta } = useAcceso();
  const router = useRouter();
  return (perfil: Perfil, destino?: string | null) => {
    try { if (perfil.empresa) localStorage.setItem(ULTIMA, perfil.empresa.nombre); } catch { /* sin almacenamiento: no se recuerda */ }
    void cinta.current?.recoger();
    router.replace(perfil.debeCambiarPass ? inicioDe(perfil) : (destino ?? inicioDe(perfil)));
  };
}

/** La cinta rodea el formulario como cuando se toma una medida: pasa por detrás, vuelve por delante y sigue. */
function rodear({ ancho, alto, de }: Escena): Recorrido {
  const hoja = de("[data-mesa]") ?? { x: ancho / 2 - 210, y: 96, ancho: 420, alto: 500 };
  const cx = hoja.x + hoja.ancho / 2;
  const y = hoja.y + 60; // por donde pasa delante del formulario
  const radio = hoja.ancho / 2 + 62;
  const baja = 128; // lo que desciende en cada vuelta
  const vuelta: Nudo[] = [];
  for (let g = 110; g <= 455; g += 23) {
    const t = (g * Math.PI) / 180;
    vuelta.push([cx - radio * Math.cos(t), y + (baja * (g - 270)) / 360, -150 * Math.sin(t), 0.05, 1, 0.24]);
  }
  // Al salir por la derecha se enrosca una vez en el espacio libre, si lo hay
  const libre = ancho - (hoja.x + hoja.ancho);
  const rizo: Nudo[] = [];
  if (libre > 300) {
    const [rx, ry, r] = [hoja.x + hoja.ancho + libre * 0.56, y + 250, Math.min(libre * 0.24, 118)];
    for (let g = -70; g <= 400; g += 30) {
      const t = (g * Math.PI) / 180;
      rizo.push([rx + r * Math.sin(t), ry - r * 0.62 * Math.cos(t) + g * 0.12, -40 + r * 0.8 * Math.cos(t), 0.1, 0.78, 0.62]);
    }
  }
  const x = Math.max(hoja.x, 60);
  return {
    nombreEn: [cx, y],
    guia: [
      // Sube desde abajo a la izquierda y pasa por detrás
      [-420, alto * 0.98, -150, 0.5, 1, 0.3], [-200, alto * 0.86, -150, 0.5, 1, 0.3], [x * 0.16, alto * 0.66, -150, 0.55, 1, 0.3], [x * 0.42, y + 110, -150, 0.45, 1, 0.3], [x * 0.72, y - 30, -160, 0.25, 1, 0.24],
      ...vuelta, ...rizo,
      [ancho + 160, Math.min(y + 330, alto + 40), -120, 0.1, 1, 0.3], [ancho + 420, y + 380, -120, 0.1, 1, 0.3], [ancho + 640, y + 420, -120, 0.1, 1, 0.3],
    ],
  };
}

export function MarcoAcceso({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const cinta = useRef<ControlCinta>(null);
  const [rotulo, rotular] = useState<string | null>(null);
  const ultima = useSyncExternalStore(() => () => {}, leerUltima, () => null);
  const nombre = rotulo || ultima || "Wearti";
  useEffect(() => { cinta.current?.desplegar(); }, [ruta]); // al pasar a otra pantalla de acceso, vuelve a salir

  return (
    <Contexto value={{ cinta, rotular }}>
      <div className="relative isolate min-h-dvh overflow-clip">
        <ViewTransition name="barra" share="barra" default="none"><div className="absolute inset-0 -z-10 bg-barra oscuro:bg-fondo" /></ViewTransition>
        <HuellaViva semilla={nombre} />
        <CintaViva control={cinta} trazo={rodear} nombre={nombre} mesa="[data-mesa]" />
        <header data-sobre-barra className="relative z-10 px-5 pt-[calc(1rem+env(safe-area-inset-top,0px))] text-barra-tinta sm:px-8 sm:pt-[calc(0.5rem+env(safe-area-inset-top,0px))]">
          <Link href="/" data-hueco className="flex h-11 w-fit items-center sm:h-14"><MarcaViva /></Link>
        </header>
        <main className="relative z-10 grid min-h-[calc(100dvh-4rem)] content-center justify-items-center px-4 pt-6 pb-16">
          <div data-mesa data-huella="tapa" className="relative w-full max-w-[27rem] rounded-dialogo border border-transparent bg-superficie px-5 pt-32 pb-7 has-data-ancha:max-w-[46rem] has-data-ancha:pt-28 has-data-ancha:pb-6 sm:px-8 oscuro:border-linea" onInput={() => cinta.current?.tirar(-230)}>
            {/* Solo se ve si no hay cinta 3D: es la misma, plana */}
            <p aria-hidden className="cinta-plana absolute inset-x-0 top-9 -rotate-2 bg-cinta py-2.5 text-center text-xl font-extrabold text-impresion">{nombre}<span className="marcas absolute inset-x-0 bottom-0 h-2 [--mm:7px]" /></p>
            <div key={ruta} className="animate-[asomar_320ms_var(--salir)]">{children}</div>
          </div>
        </main>
      </div>
    </Contexto>
  );
}

/** Título de cada pantalla de acceso. */
export function Titulo({ children, detalle }: { children: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="titular text-2xl">{children}</h1>
      {detalle && <p className="mt-2.5 text-tinta-2">{detalle}</p>}
    </div>
  );
}
