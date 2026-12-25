"use client";
/* eslint-disable @next/next/no-img-element -- es una vista previa local */

import { type ReactNode, useId, useState } from "react";
import { CameraIcon, CircleNotchIcon, ImageIcon, UploadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";
import { mensajeDe } from "@/lib/api";
import { unir } from "@/lib/formato";
import { comprimir } from "@/lib/foto";
import { useMedia } from "@/lib/ganchos";
import { Boton, claseBoton } from "./boton";
import { TomarFoto } from "./tomar-foto";

/** Recibe una foto de donde venga y la entrega ya comprimida. */
function useFoto(alCambiar: (foto: string) => void | Promise<void>, lado?: number) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState("");
  async function recibir(archivo: Blob | undefined) {
    if (!archivo) return;
    setOcupado(true);
    setFallo("");
    try {
      await alCambiar(await comprimir(archivo, lado));
    } catch (e) {
      setFallo(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }
  return { ocupado, fallo, recibir, limpiar: () => setFallo("") };
}

/** En el celular, elegir un archivo ya ofrece la cámara. En la PC hace falta un botón aparte. */
const useConRaton = () => useMedia("(hover: hover) and (pointer: fine)");

/** Foto que se elige, se arrastra encima o se toma con la cámara. */
export function CampoFoto({ etiqueta, ayuda, error, valor, alCambiar, lado, forma = "aspect-square", encaje = "object-cover", invitacion = "Subir foto", quitar = "Quitar foto", sinCamara, className }: {
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  valor: string | null;
  alCambiar: (foto: string | null) => void;
  /** Lado mayor con que se guarda, en píxeles. */
  lado?: number;
  forma?: string;
  encaje?: string;
  invitacion?: string;
  quitar?: string;
  sinCamara?: boolean;
  className?: string;
}) {
  const id = useId();
  const [encima, setEncima] = useState(false);
  const [camara, setCamara] = useState(false);
  const { ocupado, fallo, recibir } = useFoto(alCambiar, lado);
  const conRaton = useConRaton();
  const problema = fallo || error;

  return (
    <div className={unir("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{etiqueta}</label>
      <div
        className={unir(
          "relative overflow-clip rounded-control border transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco", forma,
          valor ? "border-linea bg-superficie-2" : "border-dashed border-control hover:bg-superficie-2", encima && "border-solid border-foco bg-info-suave", problema && "border-peligro",
        )}
        onDragEnter={() => setEncima(true)} onDragLeave={() => setEncima(false)} onDrop={() => setEncima(false)}
      >
        {/* El propio campo cubre todo el recuadro: así recibe el clic y también los archivos que se sueltan encima */}
        <input
          id={id} type="file" accept="image/*" aria-invalid={problema ? true : undefined} aria-describedby={problema || ayuda ? `${id}-nota` : undefined}
          className="absolute inset-0 z-10 size-full cursor-pointer opacity-0" onChange={(e) => { void recibir(e.target.files?.[0]); e.target.value = ""; }}
        />
        {valor ? <img src={valor} alt="" className={unir("absolute inset-0 size-full", encaje)} /> : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-sm text-tinta-2">
            <ImageIcon size={26} aria-hidden />{encima ? "Suéltala aquí" : invitacion}
          </span>
        )}
        {ocupado && <span className="absolute inset-0 flex items-center justify-center bg-superficie/80"><CircleNotchIcon size={26} className="animate-[girar_700ms_linear_infinite]" aria-label="Preparando la foto" /></span>}
      </div>
      {problema ? (
        <p id={`${id}-nota`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-peligro"><WarningCircleIcon size={17} weight="fill" className="mt-px shrink-0" aria-hidden />{problema}</p>
      ) : ayuda && <p id={`${id}-nota`} className="mt-1.5 text-sm text-tinta-2">{ayuda}</p>}
      <div className="mt-1 -ml-2.5 flex flex-wrap empty:hidden">
        {valor ? <Boton tamano="chico" variante="neutro" onClick={() => alCambiar(null)}>{quitar}</Boton> : conRaton && !sinCamara && <Boton tamano="chico" variante="neutro" icono={<CameraIcon size={17} aria-hidden />} onClick={() => setCamara(true)}>Usar la cámara</Boton>}
      </div>
      <TomarFoto abierta={camara} alCerrar={() => setCamara(false)} alTomar={(f) => void recibir(f)} />
    </div>
  );
}

/** Lo mismo, para cuando la foto se ve en otro lado: solo los botones. */
export function BotonesFoto({ tiene, alCambiar, lado, className }: { tiene: boolean; alCambiar: (foto: string | null) => Promise<void>; lado?: number; className?: string }) {
  const [camara, setCamara] = useState(false);
  const { ocupado, fallo, recibir } = useFoto(alCambiar, lado);
  const conRaton = useConRaton();
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <label className={unir(claseBoton(), "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco", ocupado && "pointer-events-none opacity-55")}>
          {ocupado ? <CircleNotchIcon size={18} className="animate-[girar_700ms_linear_infinite]" aria-hidden /> : <UploadSimpleIcon size={18} aria-hidden />}{tiene ? "Cambiar foto" : "Subir foto"}
          <input type="file" accept="image/*" className="sr-only" disabled={ocupado} onChange={(e) => { void recibir(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {conRaton && <Boton icono={<CameraIcon size={18} aria-hidden />} disabled={ocupado} onClick={() => setCamara(true)}>Usar la cámara</Boton>}
        {tiene && <Boton variante="borrar" disabled={ocupado} onClick={() => void alCambiar(null)}>Quitar foto</Boton>}
      </div>
      {fallo && <p role="alert" className="mt-2 text-center text-sm text-peligro">{fallo}</p>}
      <TomarFoto frontal abierta={camara} alCerrar={() => setCamara(false)} alTomar={(f) => void recibir(f)} />
    </div>
  );
}
