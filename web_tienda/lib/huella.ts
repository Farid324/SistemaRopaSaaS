import { numeroDe } from "./colores";

// Las líneas de una huella, como en el logo: salen de adentro hacia afuera y rodean algo. El mismo
// texto da siempre las mismas, así que cada prenda y cada tienda tiene la suya.

/** Un punto de una línea y cuánto hay hasta él desde lo más alto, siguiéndola: negativo hacia la izquierda. */
export type Punto = [x: number, y: number, recorre: number];
/** Una línea son varios tramos, porque una huella tiene cortes. */
export type Linea = Punto[][];

export interface Forma {
  /** Donde termina la curva de arriba. De ahí para abajo, los costados siguen casi derechos. */
  centro: [x: number, y: number];
  /** Medio ancho y alto de la línea de más adentro. */
  primera: [ancho: number, alto: number];
  separacion: number;
  /** Hasta qué altura bajan los costados. */
  fondo: number;
  /** Qué tan cuadrados son los hombros: 2 es una elipse. */
  hombro?: number;
  /** Cuánto se abren los costados al bajar, y hacia qué lado se van. */
  abre?: number;
  ladea?: number;
  /** Las líneas dan la vuelta entera en vez de bajar. */
  cerrada?: boolean;
  /** De un punto al siguiente. */
  paso: number;
}

/** Números al azar que salen siempre iguales para el mismo texto. */
export function azar(semilla: string) {
  let n = numeroDe(semilla);
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Por dónde va la línea número `i`, de la punta izquierda a la derecha. */
export function camino(f: Forma, i: number): Punto[] {
  const { centro: [cx, cy], hombro = 2, abre = 0, ladea = 0, paso } = f;
  const [a, b] = [f.primera[0] + i * f.separacion, f.primera[1] + i * f.separacion];
  const curva = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / hombro);
  const puntos: Punto[] = [];
  const poner = (x: number, y: number) => {
    const baja = f.cerrada ? 0 : Math.max(y - cy, 0);
    const px = cx + x + ((Math.sign(x) * abre + ladea) * baja * baja) / (baja + 6 * f.separacion);
    const antes = puntos.at(-1);
    puntos.push([px, y, antes ? antes[2] + Math.hypot(px - antes[0], y - antes[1]) : 0]);
  };

  const giros = Math.max(Math.ceil((Math.PI * Math.max(a, b)) / paso / 2), 6) * 2; // par, para que haya un punto justo arriba
  const costado = f.cerrada ? 0 : Math.max(f.fondo - cy, 0);
  const bajadas = Math.ceil(costado / paso);
  const [desde, hasta] = f.cerrada ? [-giros / 2, giros * 1.5] : [0, giros];
  for (let k = bajadas; k > 0; k--) poner(-a, cy + (costado * k) / bajadas);
  for (let g = Math.floor(desde); g <= hasta; g++) {
    const t = (g / giros) * Math.PI;
    poner(-a * curva(Math.cos(t)), cy - b * curva(Math.sin(t)));
  }
  for (let k = 1; k <= bajadas; k++) poner(a, cy + (costado * k) / bajadas);

  const arriba = puntos.reduce((m, p) => (p[1] < m[1] ? p : m))[2];
  for (const p of puntos) p[2] -= arriba;
  return puntos;
}

/** Las primeras `cuantas` líneas, con sus cortes: cada uno mide `corte` y hay uno más o menos cada `cada`. */
export function lineasDe(semilla: string, f: Forma, { cuantas, corte, cada, entera, dentro }: {
  cuantas: number;
  corte: number;
  cada: number;
  /** Una que va sin cortes. */
  entera?: number;
  /** Lo que queda afuera no se dibuja. */
  dentro?: (x: number, y: number) => boolean;
}): Linea[] {
  const suerte = azar(semilla);
  let vecinos: Punto[] = []; // los cortes de la línea anterior

  return Array.from({ length: cuantas }, (_, i) => {
    const puntos = camino(f, i);
    const [desde, hasta] = [puntos[0][2], puntos.at(-1)![2]];
    const en = (r: number): Punto => {
      const j = Math.max(puntos.findIndex((p) => p[2] >= r), 1);
      const [p, q] = [puntos[j - 1], puntos[j]];
      const t = (r - p[2]) / (q[2] - p[2] || 1);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, r];
    };

    // Un corte no va al lado del de la línea vecina: de varios lugares, el que quede más lejos
    const n = i === entera ? 0 : Math.max(Math.round((hasta - desde) / cada), 1);
    const cortes = Array.from({ length: n }, (_, k) => {
      const lugares = Array.from({ length: 5 }, () => en(desde + ((k + 0.1 + 0.8 * suerte()) / n) * (hasta - desde)));
      const lejos = ([x, y]: Punto) => Math.min(...vecinos.map((v) => Math.hypot(v[0] - x, v[1] - y)), 1e6);
      return lugares.reduce((mejor, l) => (lejos(l) > lejos(mejor) ? l : mejor));
    });
    vecinos = cortes;

    const linea: Linea = [];
    let r = desde;
    for (const fin of [...cortes.map((c) => c[2] - corte / 2), hasta]) {
      let tramo: Punto[] = [];
      const cerrar = () => { if (tramo.length > 1 && tramo.at(-1)![2] - tramo[0][2] > corte * 0.6) linea.push(tramo); tramo = []; };
      for (const p of fin > r ? [en(r), ...puntos.filter((q) => q[2] > r && q[2] < fin), en(fin)] : []) {
        if (!dentro || dentro(p[0], p[1])) tramo.push(p);
        else cerrar();
      }
      cerrar();
      r = fin + corte;
    }
    return linea;
  });
}

const hechas = new Map<string, { tinta: string; lila: string }>();

/** La huella de un texto en un dibujo de 100 × 116, lista para un <path>. Una de sus líneas es la lila. */
export function huellaDe(texto: string) {
  const ya = hechas.get(texto);
  if (ya) return ya;
  const suerte = azar(`${texto}*`);
  const familia = Math.floor(suerte() * 3); // arco, lazo o remolino
  const lado = suerte() < 0.5 ? -1 : 1;
  const forma: Forma = {
    centro: [50 - (familia === 1 ? lado * 5 : 0), (familia === 2 ? 56 : 47) + suerte() * 7],
    primera: familia === 2 ? [3.5 + suerte() * 2, 10 + suerte() * 5] : [5 + suerte() * 3, 6 + suerte() * 4],
    separacion: 8.6, fondo: 116, paso: 3, cerrada: familia === 2,
    abre: 0.2 + suerte() * 0.3, ladea: familia === 1 ? lado * (0.5 + suerte() * 0.5) : 0,
  };
  const lila = 1 + Math.floor(suerte() * 2);
  const lineas = lineasDe(texto, forma, { cuantas: 9, corte: 8.6, cada: 62, entera: lila, dentro: (x, y) => ((x - 50) / 42) ** 2 + ((y - 58) / 54) ** 2 < 1 });
  // Cada punto se escribe como lo que se avanza desde el anterior: ocupa la mitad
  const trazo = (linea: Linea) => linea.map((tramo) => {
    let [x, y] = [0, 0];
    return tramo.map((p, i) => {
      const [dx, dy] = [Math.round((p[0] - x) * 10), Math.round((p[1] - y) * 10)];
      x += dx / 10; y += dy / 10;
      return `${i ? "l" : "M"}${dx / 10} ${dy / 10}`;
    }).join("");
  }).join("");
  const huella = { tinta: lineas.filter((_, i) => i !== lila).map(trazo).join(""), lila: trazo(lineas[lila]) };
  if (hechas.size > 300) hechas.clear();
  hechas.set(texto, huella);
  return huella;
}
