import { PlusIcon } from "@phosphor-icons/react/ssr";

const preguntas = (dias: number) => [
  ["¿Tengo que instalar algo?", "No. Funciona en el navegador de tu computadora, tu tablet o tu celular. Entras con tu correo desde cualquiera."],
  ["¿Qué lector de códigos necesito?", "Cualquiera que se conecte por USB o Bluetooth y escriba como un teclado. Si no tienes, usa la cámara."],
  ["¿Mi tienda tiene su propia página?", "Sí, con tu nombre, las prendas que publicas y tus sucursales. Compartes el enlace y te escriben a tu WhatsApp. Tus prendas salen también en el catálogo de todas las tiendas, donde se busca por talla, color, precio o ciudad."],
  ["¿Puedo traer mi inventario de Excel?", "Sí. Copias las filas, las pegas en Inventario y revisas cómo quedaron antes de guardarlas."],
  ...(dias > 0 ? [["¿Qué pasa cuando terminan los días gratis?", "Eliges un plan y pagas para seguir. Si no pagas, tu tienda queda en pausa: entras, ves y descargas todo, pero no vendes ni agregas prendas. Nada se borra y nadie te cobra."]] : []),
  ["¿Cómo se paga un plan?", "Desde tu panel, en Suscripción. Eliges 1 mes, 3 meses o 1 año, pagas con QR y nos avisas por WhatsApp. No hay cobros automáticos."],
  ["¿Puedo llevarme mis datos?", "Sí. Descargas tus ventas y tu inventario en CSV o PDF, y un respaldo completo de cada sucursal."],
];

export function Preguntas({ dias }: { dias: number }) {
  return (
    <section className="relative py-28 lg:py-44" aria-labelledby="preguntas">
      <div className="contenedor relative z-10 grid grid-cols-1 items-center gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div>
          <h2 id="preguntas" className="titular text-[clamp(2.25rem,4.6vw,4.25rem)]">Antes de empezar</h2>
          <div className="mt-8 border-t border-linea">
            {preguntas(dias).map(([p, r]) => (
              <details key={p} name="preguntas" className="desplegable group border-b border-linea">
                <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {p}<PlusIcon size={20} weight="bold" className="shrink-0 transition-transform duration-300 ease-resorte-vivo group-open:rotate-135" aria-hidden />
                </summary>
                <p className="max-w-[58ch] pb-6 text-lg text-tinta-2">{r}</p>
              </details>
            ))}
          </div>
        </div>
        <div data-cinta="rollo" aria-hidden className="h-72 lg:h-[30rem]" />
      </div>
    </section>
  );
}
