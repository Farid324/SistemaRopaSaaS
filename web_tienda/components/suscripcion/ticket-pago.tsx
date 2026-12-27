"use client";
/* eslint-disable @next/next/no-img-element -- el QR lo entrega el backend o el banco, tal cual */

import { useLayoutEffect, useRef, useState } from "react";
import { DownloadSimpleIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import { Ranura } from "@/components/panel/impresora";
import { Boton, claseBoton } from "@/components/ui/boton";
import { paraArchivo } from "@/lib/archivos";
import { whatsapp } from "@/lib/enlaces";
import { bs, fechaCompleta, mediodia } from "@/lib/formato";
import { guardarPng } from "@/lib/foto";
import { animar } from "@/lib/movimiento";
import { tiempo } from "@/lib/planes";
import type { Ajustes, AvisoPago, Plan } from "@/lib/tipos";

const mensajePago = (p: { monto: number; meses: number; plan: string }, tienda: string, quien: string) =>
  `Hola, soy ${quien}, de ${tienda}. Pagué ${bs(p.monto)} por ${tiempo(p.meses)} de ${p.plan}. Te envío el comprobante.`;

/** El mismo papel cuando ya avisó que pagó: sellado, mientras el Super Admin busca el dinero. */
export function TicketRevision({ aviso, tienda, quien, numero, retirando, alRetirar }: { aviso: AvisoPago; tienda: string; quien: string; numero: string | null; retirando: boolean; alRetirar: () => void }) {
  const chat = whatsapp(numero, mensajePago(aviso, tienda, quien));
  return (
    <>
      <div className="flex min-h-0 flex-col">
        <Ranura />
        <div className="-mt-3 flex min-h-0 flex-1 flex-col overflow-clip px-4 drop-shadow-papel">
          <div className="papel px-6 pt-8 pb-9 text-sm leading-snug [font-stretch:88%]">
            <p className="flex items-baseline justify-between gap-3 border-b border-dashed border-current/40 pb-2.5"><span className="font-bold">{tienda}</span><span>Suscripción</span></p>
            <p className="py-2.5 font-semibold">{aviso.plan}, {tiempo(aviso.meses)}</p>
            <p className="flex items-baseline justify-between border-t border-dashed border-current/40 pt-2.5 text-2xl font-extrabold"><span>Total</span><span className="tabular-nums">{bs(aviso.monto)}</span></p>
            <p className="mt-6 mb-1 text-center"><span className="inline-block -rotate-6 animate-[sellar_340ms_200ms_var(--salir)_backwards] rounded-sm border-[3px] border-decena px-3 py-1 text-xl leading-tight font-extrabold text-decena">En revisión</span></p>
          </div>
        </div>
      </div>
      <div className="panel mt-4 shrink-0 p-5 md:max-xl:mt-0">
        <p>{chat ? "Si todavía no enviaste el comprobante, mándalo por WhatsApp: con eso encontramos tu pago." : "Estamos buscando tu pago en la cuenta."}</p>
        <div className="mt-4 space-y-2">
          {chat && <a href={chat} target="_blank" rel="noreferrer" className={claseBoton({ tamano: "grande", ancho: true })}><WhatsappLogoIcon size={20} aria-hidden />Abrir WhatsApp otra vez</a>}
          <Boton variante="neutro" ancho cargando={retirando} onClick={alRetirar}>Cambiar o cancelar</Boton>
        </div>
      </div>
    </>
  );
}

/** Lo que cuesta seguir y cómo pagarlo: un papel que vuelve a salir de la impresora con cada plan o tiempo que se elige. */
export function TicketPago({ plan, precio, hasta, tienda, quien, ajustes: { qr, whatsapp: numero }, avisando, alAvisar }: {
  plan: Plan;
  precio: Plan["precios"][number];
  /** Hasta qué día queda pagada la tienda: "AAAA-MM-DD". */
  hasta: string;
  tienda: string;
  /** Quien paga, para que el mensaje se presente solo. */
  quien: string;
  ajustes: Pick<Ajustes, "qr" | "whatsapp">;
  avisando: boolean;
  /** Dice que ya pagó. Se anota a la vez que se abre WhatsApp. */
  alAvisar: () => void;
}) {
  const papel = useRef<HTMLDivElement>(null);
  const [guardando, setGuardando] = useState(false);
  useLayoutEffect(() => {
    papel.current?.scrollTo({ top: 0 });
    animar(papel.current, [{ transform: "translateY(-100%)" }, { transform: "none" }], { duration: 700, easing: "steps(28, end)" });
  }, [plan.id, precio.meses]);

  const guardarQr = () => { setGuardando(true); void guardarPng(qr!, `qr-${paraArchivo(plan.nombre)}`).finally(() => setGuardando(false)); };
  const comprobante = whatsapp(numero, mensajePago({ monto: precio.final, meses: precio.meses, plan: plan.nombre }, tienda, quien));
  const pedir = whatsapp(numero, `Hola, soy ${quien}, de ${tienda}. Quiero pagar ${bs(precio.final)} por ${tiempo(precio.meses)} de ${plan.nombre}. ¿Me pasas los datos?`);

  return (
    <>
      <div className="flex min-h-0 flex-col">
        <Ranura />
        <div className="-mt-3 flex min-h-0 flex-1 flex-col overflow-clip px-4 drop-shadow-papel">
          <div ref={papel} className="papel max-h-full overflow-y-auto overscroll-contain" tabIndex={0} role="region" aria-label="Lo que vas a pagar">
            <div className="px-6 pt-8 pb-9 text-sm leading-snug [font-stretch:88%]">
              <p className="flex items-baseline justify-between gap-3 border-b border-dashed border-current/40 pb-2.5"><span className="font-bold">{tienda}</span><span>Suscripción</span></p>
              <div className="space-y-1 py-2.5">
                <p className="flex justify-between gap-4"><span className="font-semibold">{plan.nombre}, {tiempo(precio.meses)}</span><span className="shrink-0 tabular-nums">{bs(precio.lista)}</span></p>
                {plan.rebaja && <p className="flex justify-between gap-4"><span>Rebaja del {plan.rebaja.pct} %</span><span className="shrink-0 tabular-nums">-{bs(precio.lista - precio.final)}</span></p>}
              </div>
              <p className="flex items-baseline justify-between border-t border-dashed border-current/40 pt-2.5 text-2xl font-extrabold"><span>Total</span><span className="tabular-nums">{bs(precio.final)}</span></p>
              {qr && (
                <>
                  {/* En una ventana baja se achica: cortado no se puede escanear */}
                  <img src={qr} alt="QR para pagar" width={192} height={192} className="mx-auto mt-5 size-48 bg-white object-contain xl:size-[min(12rem,29vh)]" />
                  <p className="mt-3 text-center">
                    <span className="tactil:hidden">Escanéalo con la app de tu banco o <button type="button" className="enlace" disabled={guardando} onClick={guardarQr}>guárdalo</button></span>
                    <span className="hidden tactil:inline">Guárdalo y ábrelo en la app de tu banco</span>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="panel mt-4 shrink-0 p-5 md:max-xl:mt-0">
        <p>
          {qr ? `Paga con el QR y ${comprobante ? "envíanos el comprobante" : "avísanos"}. Cuando confirmemos el dinero, tu tienda queda pagada ` : pedir ? "Escríbenos y te pasamos los datos para pagar. Tu tienda quedará pagada " : "Estamos preparando el QR para pagar: aparecerá aquí. Tu tienda quedará pagada "}
          <b className="whitespace-nowrap">hasta el {fechaCompleta(mediodia(hasta))}</b>.
        </p>
        <div className="mt-4 space-y-2 empty:hidden">
          {/* Nadie puede escanear la pantalla que tiene en la mano */}
          {qr && <div className="hidden tactil:block"><Boton ancho cargando={guardando} icono={<DownloadSimpleIcon size={18} aria-hidden />} onClick={guardarQr}>Guardar QR</Boton></div>}
          {!qr && pedir && <a href={pedir} target="_blank" rel="noreferrer" className={claseBoton({ variante: "primario", tamano: "grande", ancho: true })}><WhatsappLogoIcon size={20} aria-hidden />Pedir los datos</a>}
          {comprobante ? (
            <a href={comprobante} target="_blank" rel="noreferrer" onClick={alAvisar} className={claseBoton(qr ? { variante: "primario", tamano: "grande", ancho: true } : { ancho: true })}>{qr && <WhatsappLogoIcon size={20} aria-hidden />}{qr ? "Enviar comprobante" : "Ya pagué, enviar comprobante"}</a>
          ) : qr && <Boton variante="primario" tamano="grande" ancho cargando={avisando} onClick={alAvisar}>Avisar que ya pagué</Boton>}
        </div>
      </div>
    </>
  );
}
