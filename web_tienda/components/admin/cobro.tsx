"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Boton } from "@/components/ui/boton";
import { Entrada } from "@/components/ui/campos";
import { ErrorCarga, Nota } from "@/components/ui/estados";
import { CampoFoto } from "@/components/ui/foto";
import { api, mensajeDe } from "@/lib/api";
import { useEnvio } from "@/lib/ganchos";
import type { Ajustes } from "@/lib/tipos";

type Guardar = (cambios: Partial<Ajustes>) => Promise<unknown>;

function Datos({ ajustes: a, alGuardar }: { ajustes: Ajustes; alGuardar: Guardar }) {
  const { enviando, errores, corregir, enviar } = useEnvio();
  const inicial = { whatsapp: a.whatsapp ?? "", diasPrueba: String(a.diasPrueba), diasGracia: String(a.diasGracia) };
  const [c, setC] = useState(inicial);
  const texto = (campo: keyof typeof c) => ({ value: c[campo], alCambiar: (t: string) => { setC((x) => ({ ...x, [campo]: campo === "whatsapp" ? t : t.replace(/\D/g, "") })); corregir(campo); }, error: errores[campo] });
  async function guardar() {
    const r = await enviar(() => alGuardar({ whatsapp: c.whatsapp.trim(), diasPrueba: Number(c.diasPrueba), diasGracia: Number(c.diasGracia) }));
    if (r.ok) toast.success("Cambios guardados");
  }
  return (
    <form noValidate className="max-w-2xl space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      {errores.general && <Nota tono="peligro">{errores.general}</Nota>}
      <Entrada etiqueta="Tu WhatsApp" opcional type="tel" inputMode="tel" autoComplete="tel" maxLength={25} className="max-w-72" {...texto("whatsapp")} ayuda="Aquí te mandan los comprobantes. También aparece al pie de la web." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Entrada id="dias-gratis" etiqueta="Días gratis" inputMode="numeric" maxLength={3} {...texto("diasPrueba")} ayuda="Para cada tienda nueva. Las que ya empezaron conservan los suyos. Con 0, se activan al pagar." />
        <Entrada etiqueta="Días de espera" inputMode="numeric" maxLength={2} {...texto("diasGracia")} ayuda="Lo que una tienda sigue funcionando después de vencer su plan, antes de quedar en pausa." />
      </div>
      <Boton type="submit" variante="primario" cargando={enviando} disabled={JSON.stringify(c) === JSON.stringify(inicial)}>Guardar</Boton>
    </form>
  );
}

/** Cómo te pagan las tiendas y cuánto se las espera. */
export function Cobro() {
  const { data, error, mutate } = useSWR<Ajustes>("/tienda/ajustes");
  const guardar: Guardar = (cambios) => mutate(api<Ajustes>("/superadmin/ajustes", "PUT", cambios), { revalidate: false });
  async function cambiarQr(qr: string | null) {
    try {
      await guardar({ qr });
      toast.success(qr ? "QR guardado" : "QR quitado");
    } catch (e) {
      toast.error(mensajeDe(e));
    }
  }
  return (
    <section id="cobro" className="mt-14 scroll-mt-6" aria-labelledby="titulo-cobro">
      <h2 id="titulo-cobro" className="text-xl font-bold">Cómo te pagan</h2>
      <p className="mt-1 mb-4 max-w-[68ch] text-tinta-2">Cada dueño ve este QR en Suscripción, paga desde su banco y te manda el comprobante. La tienda aparece en “Por activar”, en Resumen: cuando el dinero esté en tu cuenta, la activas ahí.</p>
      <div className="panel p-5 sm:p-6">
        {data ? (
          <div className="grid gap-8 md:grid-cols-[13rem_minmax(0,1fr)]">
            <CampoFoto etiqueta="QR de tu banco" sinCamara encaje="object-contain bg-white p-2" invitacion="Subir QR" quitar="Quitar QR" className="max-w-52" valor={data.qr} alCambiar={(f) => void cambiarQr(f)} />
            <Datos key={JSON.stringify([data.whatsapp, data.diasPrueba, data.diasGracia])} ajustes={data} alGuardar={guardar} />
          </div>
        ) : error ? <ErrorCarga error={error} reintentar={() => void mutate()} /> : <div className="hueso h-64" />}
      </div>
    </section>
  );
}
