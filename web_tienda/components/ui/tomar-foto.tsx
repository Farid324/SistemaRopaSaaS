"use client";
/* eslint-disable @next/next/no-img-element -- es la foto que se acaba de sacar */

import { useEffect, useRef, useState } from "react";
import { CameraIcon, CameraSlashIcon } from "@phosphor-icons/react/ssr";
import { motivoCamara } from "@/lib/camara";
import { unir } from "@/lib/formato";
import { animar, mostrar } from "@/lib/movimiento";
import { Boton } from "./boton";

/** Saca una foto con la cámara del equipo: se mira, se dispara y se acepta o se repite. */
export function TomarFoto({ abierta, frontal, alCerrar, alTomar }: { abierta: boolean; /** Cámara del lado de la pantalla, para retratos. */ frontal?: boolean; alCerrar: () => void; alTomar: (foto: Blob) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current!;
    if (abierta) mostrar(d);
    else d.close();
  }, [abierta]);
  return (
    <dialog ref={dialogo} aria-label="Tomar foto" className="dialogo w-[min(100%-2rem,40rem)]! overflow-clip p-0!" onClose={(e) => { e.stopPropagation(); alCerrar(); }}>
      {abierta && <Visor frontal={frontal} alCerrar={alCerrar} alTomar={alTomar} />}
    </dialog>
  );
}

function Visor({ frontal, alCerrar, alTomar }: { frontal?: boolean; alCerrar: () => void; alTomar: (foto: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const destello = useRef<HTMLSpanElement>(null);
  const [fallo, setFallo] = useState("");
  const [lista, setLista] = useState(false);
  const [toma, setToma] = useState<{ foto: Blob; vista: string } | null>(null);

  useEffect(() => {
    let viva = true;
    let flujo: MediaStream | undefined;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("sin cámara");
        const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: frontal ? "user" : "environment", width: { ideal: 1600 }, height: { ideal: 1200 } } });
        if (!viva) return f.getTracks().forEach((t) => t.stop());
        flujo = f;
        video.current!.srcObject = f;
        await video.current!.play();
        setLista(true);
      } catch (e) {
        if (viva) setFallo(motivoCamara(e, "Puedes subir una foto que ya tengas."));
      }
    })();
    return () => { viva = false; flujo?.getTracks().forEach((t) => t.stop()); };
  }, [frontal]);
  useEffect(() => () => { if (toma) URL.revokeObjectURL(toma.vista); }, [toma]);

  function disparar() {
    const v = video.current!;
    const lienzo = document.createElement("canvas");
    lienzo.width = v.videoWidth;
    lienzo.height = v.videoHeight;
    lienzo.getContext("2d")!.drawImage(v, 0, 0);
    animar(destello.current, [{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: "ease-out" });
    lienzo.toBlob((foto) => foto && setToma({ foto, vista: URL.createObjectURL(foto) }), "image/jpeg", 0.92);
  }

  if (fallo) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <CameraSlashIcon size={36} className="text-control" aria-hidden />
        <p role="alert" className="max-w-[44ch]">{fallo}</p>
        <Boton className="mt-2" onClick={alCerrar}>Cerrar</Boton>
      </div>
    );
  }
  return (
    <>
      <div className="relative aspect-[4/3] bg-barra">
        <video ref={video} muted playsInline className={unir("size-full object-cover", frontal && "-scale-x-100")} />
        {toma && <img src={toma.vista} alt="Foto que acabas de tomar" className="absolute inset-0 size-full object-cover" />}
        <span ref={destello} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />
        {!lista && <p className="absolute inset-0 flex items-center justify-center text-barra-tinta" role="status">Abriendo la cámara…</p>}
      </div>
      <div className="flex justify-end gap-2 p-4">
        {toma ? (
          <>
            <Boton onClick={() => setToma(null)}>Repetir</Boton>
            <Boton variante="primario" autoFocus onClick={() => { alTomar(toma.foto); alCerrar(); }}>Usar esta foto</Boton>
          </>
        ) : (
          <>
            <Boton onClick={alCerrar}>Cancelar</Boton>
            <Boton variante="primario" autoFocus disabled={!lista} icono={<CameraIcon size={18} weight="fill" aria-hidden />} onClick={disparar}>Tomar foto</Boton>
          </>
        )}
      </div>
    </>
  );
}
