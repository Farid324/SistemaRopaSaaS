import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { anchoDe, enLista, enRenglones } from "@/lib/formato";
import { azar, camino, type Forma, lineasDe } from "@/lib/huella";
import { buscar } from "@/lib/servidor";
import type { TiendaPublica } from "@/lib/tipos";

// Lo que se ve al pasar el enlace de una tienda por WhatsApp o Facebook: el mismo encabezado de su página,
// quieto. Aquí no llegan las variables de globals.css ni la fuente variable, así que van aparte.
const [NEGRO, CREMA, CREMA_2, HUELLA, CINTA, TINTA, DECENA] = ["#0b0b0b", "#faf3e3", "#bdb5a8", "#3a3351", "#cdbbff", "#14110d", "#8a0f4e"];
const [ANCHO, ALTO, SEPARACION, TRAZO] = [1200, 630, 29, 11.6];
const GROSOR = SEPARACION + TRAZO;
const MM = 7.8;

const fuente = (archivo: string) => readFile(join(process.cwd(), "app/fuentes", archivo));
const fuentes = Promise.all([fuente("archivo-ancha.ttf"), fuente("archivo-normal.ttf"), fuente("archivo-cifras.ttf")]);

export async function GET(_: Request, { params }: RouteContext<"/tiendas/[enlace]/tarjeta">) {
  const { enlace } = await params;
  const t = /^[a-z0-9-]{1,60}$/.test(enlace) ? await buscar<TiendaPublica>(`/tienda/tiendas/${enlace}`) : null;
  if (!t) return new Response(null, { status: 404 });

  const renglones = enRenglones(t.nombre);
  const letras = Math.max(...renglones.map(anchoDe)) * 0.76; // lo que mide el nombre por cada punto de letra
  const letra = Math.min(116, 800 / letras);
  const ciudades = [...new Set(t.sucursales.flatMap((s) => s.ciudad ?? []))];
  const alto = renglones.length * letra * 0.98 + 60;
  const arriba = ALTO - 70 - alto;

  // La primera línea deja libre el nombre y la cinta ocupa el lugar de las dos que siguen, igual que en HuellaViva
  const suerte = azar(`${t.enlace}#`);
  const hombro = 2.4 + suerte() * 0.4;
  const mitad = Math.max((letras * letra) / 2, 240);
  const medio = mitad + SEPARACION + 30;
  const baja = alto * 0.62;
  const forma: Forma = {
    centro: [ANCHO / 2, arriba + baja], primera: [medio, TRAZO + baja / (1 - (mitad / medio) ** hombro) ** (1 / hombro)],
    separacion: SEPARACION, hombro, fondo: ALTO + TRAZO, paso: 12, abre: 0.05 + suerte() * 0.1, ladea: (suerte() - 0.5) * 0.12,
  };
  const lineas = lineasDe(t.enlace, forma, { cuantas: 26, corte: TRAZO * 2.2, cada: SEPARACION * 17 });
  lineas[1] = lineas[2] = [];
  const cinta = camino(forma, 1.5);
  const trazo = (puntos: readonly (readonly number[])[]) => puntos.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

  // Milímetros y centímetros a lo largo de la cinta, contados desde lo más alto
  const [desde, primero] = [cinta[0][2], 30 + Math.floor(suerte() * 200)];
  const marcas: string[] = [];
  const cifras: { n: number; x: number; y: number; giro: number }[] = [];
  let j = 1;
  for (let k = Math.ceil(desde / MM); k * MM < cinta.at(-1)![2]; k++) {
    while (cinta[j][2] < k * MM) j++;
    const [p, q] = [cinta[j - 1], cinta[j]];
    const largo = q[2] - p[2];
    const [tx, ty] = [(q[0] - p[0]) / largo, (q[1] - p[1]) / largo];
    const [x, y] = [p[0] + tx * (k * MM - p[2]), p[1] + ty * (k * MM - p[2])];
    const [a, b] = [GROSOR / 2, GROSOR * (0.5 - (k % 10 === 0 ? 0.3 : k % 5 === 0 ? 0.22 : 0.14))];
    marcas.push(trazo([[x + ty * a, y - tx * a], [x + ty * b, y - tx * b]]));
    if (k % 10 === 0) cifras.push({ n: primero + k / 10, x: x - ty * GROSOR * 0.16, y: y + tx * GROSOR * 0.16, giro: (Math.atan2(ty, tx) * 180) / Math.PI });
  }

  const [ancha, normal, numeros] = await fuentes;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: NEGRO, color: CREMA }}>
      <svg width={ANCHO} height={ALTO} viewBox={`0 0 ${ANCHO} ${ALTO}`} fill="none" style={{ position: "absolute", inset: 0 }}>
        <path d={lineas.flat().map(trazo).join("")} stroke={HUELLA} strokeWidth={TRAZO} strokeLinecap="round" strokeLinejoin="round" />
        <path d={trazo(cinta)} stroke={CINTA} strokeWidth={GROSOR} />
        <path d={marcas.join("")} stroke={TINTA} strokeWidth={1.6} />
      </svg>
      {cifras.map(({ n, x, y, giro }) => (
        <div key={n} style={{ position: "absolute", left: x - 30, top: y - 20, width: 60, height: 40, display: "flex", alignItems: "center", justifyContent: "center", transform: `rotate(${giro}deg)`, fontFamily: "Cifras", fontSize: GROSOR * 0.58, color: n % 10 ? TINTA : DECENA }}>{n}</div>
      ))}
      <div style={{ position: "absolute", left: 0, top: arriba, width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        {renglones.map((r) => <div key={r} style={{ fontFamily: "Ancha", fontSize: letra, lineHeight: 0.98, letterSpacing: "-0.03em" }}>{r}</div>)}
        <div style={{ marginTop: 18, fontFamily: "Normal", fontSize: 30, color: CREMA_2 }}>{`Tienda de ropa${ciudades.length ? ` en ${enLista(ciudades)}` : ""}`}</div>
      </div>
    </div>,
    {
      width: ANCHO, height: ALTO, headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
      fonts: [{ name: "Ancha", data: ancha, weight: 800 }, { name: "Normal", data: normal, weight: 600 }, { name: "Cifras", data: numeros, weight: 800 }],
    },
  );
}
