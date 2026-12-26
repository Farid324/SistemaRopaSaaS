import type { Escena } from "@/components/cinta/cinta-viva";
import type { Nudo, Recorrido } from "@/components/cinta/motor";

type Punto = readonly [x: number, y: number, z: number, ax: number, ay: number, az: number];

const RECTA = [0.04, 1, 0.24] as const;

/** Pone a cada punto la altura de lectura en que la punta pasa por él, repartida desde una hasta otra. */
const entre = (desde: number, hasta: number, puntos: Punto[]): Nudo[] => puntos.map((p, i) => [...p, desde + ((hasta - desde) * i) / Math.max(puntos.length - 1, 1)]);

/**
 * Camino de la cinta por la portada: rodea el titular, sale, cruza por detrás de la caja, sostiene la
 * credencial y las etiquetas de los planes y termina enrollada junto a las preguntas.
 */
export function recorrer({ ancho: W, alto: H, de }: Escena): Recorrido {
  const nada = { x: 0, y: H, ancho: W, alto: 0 };
  const uno = de('[data-cinta="linea-1"]') ?? nada;
  const dos = de('[data-cinta="linea-2"]') ?? nada;
  const entrada = de('[data-cinta="entrada"]') ?? nada;
  const filas = de('[data-cinta="prendas"]') ?? nada;
  const carta = de('[data-cinta="prendas"] [data-foto]') ?? nada;
  const credencial = de('[data-cuelga="credencial"]') ?? nada;
  const cargos = de('[data-cinta="cargos"]') ?? nada;
  const cordel = de('[data-cinta="cordel"]') ?? nada;
  const rollo = de('[data-cinta="rollo"]') ?? nada;
  const fuera = 260;
  const enColumna = W < 1024; // todo va uno debajo del otro

  // ── Titular: por detrás del primer renglón (por encima, si no hay lugar), vuelta a la derecha y regreso por delante, debajo del segundo ──
  const fin = dos.x + dos.ancho;
  const libre = W - fin;
  const holgado = libre > 190;
  const y1 = holgado ? uno.y + uno.alto * 0.56 : uno.y - 34;
  const y2 = (dos.y + dos.alto + entrada.y) / 2;
  const r = holgado ? Math.min(libre * 0.36, 150) : 74;
  const cx = holgado ? fin + libre * 0.5 : W - 26;
  const vueltas = holgado ? 540 : 180;
  const espiral: Punto[] = [];
  for (let g = 12; g < vueltas; g += 24) {
    const t = (g * Math.PI) / 180;
    espiral.push([cx + r * Math.sin(t), y1 + (y2 - y1) * (g / vueltas) ** (holgado ? 1 : 1.8), -r * 1.1 * Math.cos(t) - 12, ...RECTA]);
  }
  const titular = entre(0, 0, [
    [-440, y1 - 60, -150, ...RECTA], [-220, y1 - 44, -150, ...RECTA], [-60, y1 - 28, -150, ...RECTA], [W * 0.2, y1 - 12, -150, ...RECTA], [W * 0.44, y1 - 2, -150, ...RECTA], [Math.min(W * 0.66, cx - r * 1.7), y1 + 2, -150, ...RECTA],
    ...espiral,
    [cx - r * 1.5, y2 + 4, 120, ...RECTA], [W * 0.52, y2 + 8, 84, ...RECTA], [W * 0.26, y2 + 2, 70, ...RECTA], [0, y2 - 6, 70, ...RECTA], [-fuera, y2 + 20, 40, ...RECTA], [-fuera - 160, y2 + 150, -40, ...RECTA],
  ]);

  // ── Caja: cruza por detrás de las prendas y del comprobante ──
  const fila = (parte: number) => (enColumna ? carta.y + carta.alto * (0.36 + parte * 0.5) : filas.y + filas.alto * parte);
  const porCaja = entre(filas.y - 120, filas.y + 420, [
    [-fuera - 160, filas.y - 200, -150, ...RECTA], [-fuera, filas.y - 40, -150, ...RECTA], [W * 0.02, fila(0.2), -150, ...RECTA], [W * 0.24, fila(0.46), -150, ...RECTA], [W * 0.48, fila(0.36), -150, ...RECTA],
    [W * 0.7, fila(0.02), -150, ...RECTA], [W * 0.9, fila(-0.1), -150, ...RECTA], [W + fuera, fila(0.2), -120, ...RECTA], [W + fuera + 160, fila(0.7), -60, ...RECTA],
  ]);

  // ── Cargos: vuelve hacia la izquierda y sostiene la credencial ──
  const yc = credencial.y;
  const xc = credencial.x + credencial.ancho / 2;
  const porCargos = entre(yc - 60, yc + 300, [
    [W + fuera + 160, yc - 170, 0, ...RECTA], [W + fuera, yc - 76, 10, ...RECTA], [W * 0.86, yc - 34, 14, ...RECTA], [(W * 0.86 + xc) / 2, yc - 8, 16, ...RECTA],
    [xc + 90, yc + 4, 16, ...RECTA], [xc - 90, yc + 2, 16, ...RECTA], [xc / 2 - 40, yc - 16, 14, ...RECTA], [-fuera, yc - 40, 0, ...RECTA], [-fuera - 160, yc + 120, -60, ...RECTA],
  ]);

  // ── De cargos a planes: cruza por el espacio que queda entre las dos secciones ──
  const y3 = cargos.y + cargos.alto;
  const y4 = cordel.y;
  const paso = enColumna ? 84 : 112; // la mitad del espacio libre
  const cruce = entre(y3 - paso, y4, [
    [-fuera - 160, y3 - paso * 2.6, -130, ...RECTA], [-fuera, y3 - paso * 1.7, -140, ...RECTA], [W * 0.16, y3 - paso * 0.98, -150, ...RECTA], [W * 0.42, y3 - paso * 0.8, -150, ...RECTA], [W * 0.68, y3 - paso, -150, ...RECTA],
    [W * 0.92, y3 - paso * 1.1, -140, ...RECTA], [W + fuera, y3 - paso * 0.5, -100, ...RECTA], [W + fuera + 160, (y3 + y4) / 2, -40, ...RECTA],
  ]);

  // ── Planes: un cordel con un poco de caída, donde cuelgan las etiquetas ──
  const caida = Math.min(W * 0.03, 34);
  const cordelEn = (u: number): Punto => [cordel.x + cordel.ancho * u, y4 + caida * (1 - (2 * u - 1) ** 2), 12, ...RECTA];
  const porPlanes = entre(y4 + 40, y4 + 420, [
    [W + fuera + 160, y4 - 120, 0, ...RECTA], [W + fuera, y4 - 50, 10, ...RECTA], cordelEn(1), cordelEn(0.8), cordelEn(0.6), cordelEn(0.4), cordelEn(0.2), cordelEn(0), [-fuera, y4 - 40, 0, ...RECTA], [-fuera - 160, y4 + 160, -60, ...RECTA],
  ]);

  // ── Preguntas: entra por la izquierda y se enrolla sola ──
  const [rx, ry] = [rollo.x + rollo.ancho / 2, rollo.y + rollo.alto / 2];
  const radio = Math.min(rollo.ancho, rollo.alto) * 0.4;
  const [cos, sen] = [Math.cos(0.92), Math.sin(0.92)];
  const enrollada: Punto[] = [];
  const giros = 4.25 * 360;
  for (let g = 0; g <= giros; g += 26) {
    const t = (g * Math.PI) / 180;
    const rr = radio * (1 - 0.6 * (g / giros));
    enrollada.push([rx + rr * Math.sin(t), ry - rr * sen * Math.cos(t), -rr * cos * Math.cos(t) - 6, 0, cos, -sen]);
  }
  const y5 = ry - radio * sen;
  // En dos columnas baja por encima de las preguntas; en una, entra por debajo de ellas
  const llegada: Punto[] = enColumna
    ? [[-fuera - 160, y5 - 170, -120, ...RECTA], [-fuera, y5 - 110, -130, ...RECTA], [0, y5 - 66, -140, ...RECTA], [rx * 0.5, y5 - 30, -140, 0.04, 1, 0]]
    : [[-fuera - 160, y5 - 420, -120, ...RECTA], [-fuera, y5 - 310, -130, ...RECTA], [W * 0.1, y5 - 226, -140, ...RECTA], [W * 0.27, y5 - 172, -140, ...RECTA], [W * 0.43, y5 - 96, -140, 0.04, 1, 0], [(W * 0.43 + rx) / 2, y5 - 26, -120, 0.02, 0.8, -0.4]];
  const alRollo = entre(rollo.y + (enColumna ? -60 : 20), rollo.y + rollo.alto + 330, [...llegada, ...enrollada]);

  return { nombreEn: [W * (holgado ? 0.36 : 0.44), y2], guia: [...titular, ...porCaja, ...porCargos, ...cruce, ...porPlanes, ...alRollo] };
}
