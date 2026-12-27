import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CintaTirada } from "@/components/cinta/cinta-tirada";
import { whatsapp } from "@/lib/enlaces";
import { cuantas, fechaCompleta } from "@/lib/formato";
import { leer } from "@/lib/servidor";
import type { Ajustes } from "@/lib/tipos";

// Cada frase describe lo que el sistema hace hoy. Si cambia cómo se guarda o se muestra un dato,
// hay que cambiarla aquí, junto con la fecha.
const ACTUALIZADO = "2026-12-27T12:00:00-04:00";

export const metadata: Metadata = {
  title: "Términos y privacidad",
  description: "Qué hace Wearti, qué datos guarda, quién puede verlos y cómo pedir que se corrijan o se borren.",
};

interface Seccion { id: string; titulo: string; texto: ReactNode[] }

const secciones = (chat: string | null, dias: number, gracia: number): Seccion[] => [
  { id: "que-es", titulo: "Qué es Wearti", texto: [
    "Wearti es un sistema para tiendas de ropa: lleva su inventario, sus ventas, su personal y sus sucursales. También muestra, en un catálogo público, las prendas que cada tienda decide publicar.",
    "Wearti no vende ropa. El precio, la entrega y los cambios los acuerdas con la tienda que publicó la prenda.",
  ] },
  { id: "cuenta", titulo: "Tu cuenta", texto: [
    "Para abrirla pedimos tu nombre y tu correo, y te enviamos un código para confirmar que el correo es tuyo. Si entras con Google, nos entrega tu nombre, tu correo y tu foto. Es la misma cuenta con la que después puedes crear tu negocio.",
    "Si trabajas en una tienda, tu cuenta la crea quien la administra, con tu nombre, tu carnet, tu correo y tu teléfono. Con el mismo correo puedes abrir aparte tu cuenta de cliente: la tienda donde trabajas no la ve.",
    "No guardamos tu contraseña, sino una huella que solo sirve para comprobarla: nadie puede leerla. Lo que se hace con tu cuenta queda a tu nombre, así que no la compartas.",
  ] },
  { id: "tienda", titulo: "Si creas un negocio", texto: [
    "Pedimos el nombre de tu tienda y tu WhatsApp. Ese número aparece en las prendas que publiques, para que te escriban tus clientes, y ahí te contactamos por tu plan. Puedes cambiarlo en Sucursales.",
    "Para crear un negocio debes tener 18 años o más.",
    "Las prendas, las ventas, la caja y los datos de tu personal son de tu tienda. Quien administra Wearti ve en su panel los datos de contacto de las cuentas, cuándo se crearon y en qué tienda trabaja cada persona. De cada tienda ve cuántas prendas, ventas y sucursales tiene, pero no el detalle.",
    "Puedes descargar tus ventas, tus gastos, tu inventario y un respaldo completo de cada sucursal cuando quieras.",
    "Tú respondes por lo que publicas y por tener permiso para registrar los datos de tu personal.",
  ] },
  { id: "publico", titulo: "Qué puede ver cualquiera", texto: [
    "En el catálogo aparecen solo las prendas que la tienda publica, con su foto, precio, marca, talla y detalles, junto al nombre de la tienda y la dirección, el horario y el teléfono de la sucursal. Cuando una prenda se vende o se reserva, sale del catálogo.",
    "El inventario sin publicar, las ventas, la caja y el personal no aparecen en ninguna página pública.",
  ] },
  { id: "planes", titulo: "Planes y pagos", texto: [
    <>Los precios y los límites de cada plan están en <Link href="/#planes" className="enlace">la página de inicio</Link>.{dias > 0 && ` Una tienda nueva empieza con ${cuantas(dias, "día")} gratis, una sola vez por persona y por número de WhatsApp. Elegir un plan en ese tiempo no te cobra nada.`}</>,
    "Después se paga por adelantado, por 1 mes, 3 meses o 1 año. No hay cobros automáticos: pagas tú, desde tu panel, y el tiempo empieza a contar cuando confirmamos que el dinero llegó. Si pagas antes de que se acabe, los días que te quedaban se suman.",
    `Si se acaba el tiempo y no pagas, la tienda queda en pausa${gracia > 0 ? `; si ya habías pagado alguna vez, funciona ${cuantas(gracia, "día")} más antes de eso` : ""}. En pausa puedes entrar, ver y descargar todo, pero no vender, agregar ni publicar, y tus prendas salen del catálogo. Al pagar, todo vuelve como estaba.`,
    "Si cambia el precio de un plan, el nuevo vale para tu siguiente pago, nunca para el tiempo que ya pagaste.",
    "Si llegas al límite de tu plan no se borra nada. Solo no podrás agregar más hasta cambiar de plan.",
    "Si una tienda se suspende, su equipo no puede entrar, pero sus datos se conservan. Si se da de baja, se borran, menos el registro de los pagos que hizo.",
  ] },
  { id: "navegador", titulo: "Qué queda en tu navegador", texto: [
    "Dos cookies. Una, wearti_sesion, te mantiene dentro: dura 30 días si marcas “Mantener la sesión abierta” y, si no, termina al cerrar el navegador o a las 12 horas. La otra, sucursal, recuerda qué sucursal elegiste en el panel.",
    "En ese equipo se recuerdan también el tema claro u oscuro, el sonido del lector, el nombre de tu tienda, la venta que estás armando y la última lista de prendas que miraste.",
    "Cuando lees códigos con la cámara, la imagen no sale de tu equipo.",
    "No usamos cookies de publicidad ni de estadísticas. Si entras con Google, Google puede usar las suyas.",
  ] },
  { id: "borrar", titulo: "Corregir o borrar tus datos", texto: [
    <>Tus datos y tu foto los corriges tú, en <Link href="/cuenta" className="enlace">tu cuenta</Link>.</>,
    <>Para borrar tu cuenta o tu tienda, {chat ? <a href={chat} target="_blank" rel="noreferrer" className="enlace">escríbenos por WhatsApp</a> : "responde a cualquiera de los correos que te enviamos"}. Si creaste un negocio, borrar tu cuenta borra también tu tienda con todo lo que tiene, menos el registro de los pagos que hizo.</>,
    "Si trabajas en una tienda, quien la administra puede quitarte el acceso. Si además quieres que se borren tus datos, pídelo igual: solo queda tu nombre en las ventas y los gastos que anotaste, porque son de esa tienda.",
    "Si algo de esto cambia, lo verás en esta página, con la fecha nueva.",
  ] },
];

export default async function Terminos() {
  const ajustes = await leer<Ajustes>("/tienda/ajustes");
  const lista = secciones(whatsapp(ajustes?.whatsapp, "Hola, les escribo por mis datos en Wearti."), ajustes?.diasPrueba ?? 0, ajustes?.diasGracia ?? 0);
  return (
    <main id="contenido" className="contenedor pt-28 pb-28 lg:pt-36 lg:pb-40">
      <div className="relative pl-6 lg:pl-68 xl:grid xl:grid-cols-[minmax(0,64ch)_minmax(0,1fr)] xl:gap-x-20">
        <CintaTirada />
        <article>
          <h1 className="titular text-[clamp(2.25rem,5vw,4.5rem)]">Términos y privacidad</h1>
          <p className="mt-6 text-xl/snug">Qué hace Wearti, qué guarda de ti y quién puede verlo.</p>
          <p className="mt-2 text-tinta-2">Actualizado el <time dateTime={ACTUALIZADO.slice(0, 10)}>{fechaCompleta(ACTUALIZADO)}</time></p>
          {lista.map((s) => (
            <section key={s.id} aria-labelledby={s.id} className="mt-14">
              <h2 id={s.id} className="scroll-mt-10 text-2xl font-extrabold tracking-[-0.02em] [font-stretch:112%]">{s.titulo}</h2>
              {s.texto.map((t, i) => <p key={i} className="mt-4 text-lg leading-relaxed">{t}</p>)}
            </section>
          ))}
        </article>
        <nav aria-label="En esta página" className="sticky top-10 mt-3 self-start justify-self-end max-xl:hidden">
          <ul>
            {lista.map((s) => <li key={s.id}><a href={`#${s.id}`} className="inline-flex min-h-9 items-center text-tinta-2 underline-offset-4 hover:text-tinta hover:underline">{s.titulo}</a></li>)}
          </ul>
        </nav>
      </div>
    </main>
  );
}
