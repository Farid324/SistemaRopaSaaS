import { type ReactNode, useId } from "react";
import { CoatHangerIcon } from "@phosphor-icons/react/ssr";
import { numeroDe } from "@/lib/colores";

/** Telas estampadas: un cuadro que se repite, del color del fondo. */
const ESTAMPAS = {
  rayas: { lado: 4.4, dibujo: <path d="M1 0V5" strokeWidth="1" strokeOpacity=".55" /> },
  marinera: { lado: 6.4, dibujo: <path d="M0 2H7" strokeWidth="1.9" strokeOpacity=".7" /> },
  lunares: { lado: 8, dibujo: <path d="M2 2h.01M6 6h.01" strokeWidth="2.5" strokeOpacity=".8" /> },
  vichy: { lado: 6, dibujo: <><path d="M1.5 0V6" strokeWidth="3" strokeOpacity=".3" /><path d="M0 1.5H6" strokeWidth="3" strokeOpacity=".3" /></> },
  cuadros: { lado: 11, dibujo: <><path d="M2 0V11M0 2H11" strokeWidth="2.6" strokeOpacity=".28" /><path d="M7.5 0V11M0 7.5H11" strokeWidth=".7" strokeOpacity=".7" /></> },
  flores: {
    lado: 13,
    dibujo: <>
      <path d="M3.5 2.05h.01M4.9 3.05h.01M4.35 4.7h.01M2.65 4.7h.01M2.1 3.05h.01M10 8.55h.01M11.4 9.55h.01M10.85 11.2h.01M9.15 11.2h.01M8.6 9.55h.01" strokeWidth="1.75" strokeOpacity=".85" />
      <path d="M3.5 3.5h.01M10 10h.01" stroke="currentColor" strokeWidth="1.15" />
    </>,
  },
} satisfies Record<string, { lado: number; dibujo: ReactNode }>;
type Estampa = keyof typeof ESTAMPAS;

/** Para las prendas de varios colores: lunares de cada uno, sobre el color del molde. */
const LUNARES = { lado: 15, dibujo: ([["#c0271d", 2.5, 3], ["#264a85", 10, 1.8], ["#e0a21b", 6.3, 8], ["#6739a3", 13.2, 7.3], ["#2d6843", 3, 12.8], ["#cf560e", 10.4, 12.4]] as const).map(([c, x, y]) => <circle key={c} cx={x} cy={y} r="1.45" fill={c} stroke="none" />) };

/**
 * Moldes propios de cada tipo de prenda, para cuando no hay foto: la tela en un color y encima,
 * del color del fondo (--tela), los bordes, el pespunte y los botones. Dibujados sobre 64 × 64.
 */
interface Dibujo { tela: string; hueco?: string; borde: string; pespunte?: string; botones?: [number, number][]; estampas: (Estampa | null)[] }

const MOLDES: [RegExp, Dibujo][] = [
  [/vestido/, {
    tela: "M21 4H25.5C26 12.5 38 12.5 38.5 4H43C43 11 44.5 15.5 46.5 19L42.5 31L55 56C45 61 19 61 9 56L21.5 31L17.5 19C19.5 15.5 21 11 21 4Z",
    borde: "M21.5 31C27 33 37 33 42.5 31",
    pespunte: "M27 36L21.5 57M32 36.5V58.5M37 36L42.5 57",
    estampas: ["flores", "lunares", null, "vichy"],
  }],
  [/enterizo|overol|jardinero/, {
    tela: "M21 4H25.5C26 11.5 38 11.5 38.5 4H43C43 9.5 44.5 13 46.5 16L43 27L50 60H37L32 37L27 60H14L21 27L17.5 16C19.5 13 21 9.5 21 4Z",
    borde: "M21 27C27 29 37 29 43 27M32 28.5V35",
    pespunte: "M26 33L20.5 56M38 33L43.5 56",
    estampas: [null, "rayas", "flores"],
  }],
  [/falda|pollera/, {
    tela: "M22 9H42L55 52C46 58 18 58 9 52Z",
    borde: "M20.5 14.5H43.5",
    pespunte: "M27 18L21.5 54M32 18V55.5M37 18L42.5 54",
    estampas: ["vichy", "flores", null, "cuadros"],
  }],
  [/short|bermuda/, {
    tela: "M17 13H47L56 45L37 49.5L32 34L27 49.5L8 45Z",
    borde: "M15.6 18.5H48.4M29.5 18.5L28 26M34.5 18.5L36 26M17 19C18.5 24 17 27 14 28.5M47 19C45.5 24 47 27 50 28.5",
    pespunte: "M9.2 41.2L28 45.7M54.8 41.2L36 45.7",
    estampas: [null, "rayas", "lunares"],
  }],
  [/pantal|jean|calza|buzo|leggin/, {
    tela: "M19 6H45L50 58H36.5L32 26L27.5 58H14Z",
    borde: "M18.5 11.5H45.5M32 11.5V21C32 22.5 31 23.5 29.5 23.5M19 12C20.5 17 19.5 19 17.3 20.5M45 12C43.5 17 44.5 19 46.7 20.5",
    pespunte: "M25 27L21 54M39 27L43 54",
    estampas: [null, null, "rayas"],
  }],
  [/chaqueta|campera|chamarra|casaca|abrigo|saco|blazer/, {
    tela: "M23 7H41L50 11C54 13 56 16.5 57 21L61 49L52.5 51L49 32V56H15V32L11.5 51L3 49L7 21C8 16.5 10 13 14 11Z",
    borde: "M23 7L18 12L22 17.5L19.5 20L32 35L44.5 20L42 17.5L46 12L41 7M23 7L32 19L41 7M32 19V56M20.5 41.5L26 38.5M43.5 41.5L38 38.5M15 51H49",
    pespunte: "M53.8 45.5L59.7 44.2M10.2 45.5L4.3 44.2",
    estampas: [null, "cuadros"],
  }],
  [/sudadera|canguro|hoodie/, {
    tela: "M21 15C20 5 44 5 43 15L50 17.5C54 19 56 22 57 26L61 49L52.5 51L48 34V57H16V34L11.5 51L3 49L7 26C8 22 10 19 14 17.5Z",
    hueco: "M26 14.5C26 9.5 38 9.5 38 14.5C38 18 35 21 32 23C29 21 26 18 26 14.5Z",
    borde: "M21 15C22 21 27 25 32 27C37 25 42 21 43 15M23.5 40H40.5L45 50H19Z",
    pespunte: "M16 53.5H48M54 46.5L59.8 45.2M10 46.5L4.2 45.2",
    estampas: [null, "marinera", null],
  }],
  [/chompa|su[eé]ter|c[aá]rdigan/, {
    tela: "M23 8C26 13 38 13 41 8L50 11.5C54 13 56 16.5 57 21L61 49L52.5 51L48 31V57H16V31L11.5 51L3 49L7 21C8 16.5 10 13 14 11.5Z",
    borde: "M19.8 9.4C23.5 18 40.5 18 44.2 9.4M16 51.5H48M53.5 45L59.6 43.6M10.5 45L4.4 43.6M20 27L24 31L28 27L32 31L36 27L40 31L44 27M20 35L24 39L28 35L32 39L36 35L40 39L44 35",
    estampas: [null, "marinera"],
  }],
  [/camisa/, {
    tela: "M23 7H41L49 11C53 13 55 16.5 56 21L61 49L52.5 51L47.5 31V57H16.5V31L11.5 51L3 49L8 21C9 16.5 11 13 15 11Z",
    borde: "M23 7L18.5 13.5L26.5 21L32 13.5L37.5 21L45.5 13.5L41 7M23 7C26 10.5 38 10.5 41 7M32 13.5V57M38 27H44.5V33.5L41.25 35.5L38 33.5Z",
    pespunte: "M54.5 45.5L60 44.3M9.5 45.5L4 44.3",
    botones: [[29.2, 26], [29.2, 34], [29.2, 42], [29.2, 50]],
    estampas: ["rayas", "cuadros", null, "vichy"],
  }],
  [/blusa|\btop\b/, {
    tela: "M25 8L32 20L39 8L46 10C54 13 59 20 61 29C57 32.5 53 33.5 49.5 33C48 31 47 29 46.5 27C46 32 45.2 35.5 44 38.5C46.5 44 48.5 50 49.5 56C39 59 25 59 14.5 56C15.5 50 17.5 44 20 38.5C18.8 35.5 18 32 17.5 27C17 29 16 31 14.5 33C11 33.5 7 32.5 3 29C5 20 10 13 18 10Z",
    borde: "M22 9L32 25.5L42 9M32 25.5V38",
    pespunte: "M20 38.5C26 40.5 38 40.5 44 38.5M26 43L24.5 53M38 43L39.5 53M32 43.5V54",
    estampas: ["lunares", "flores", null],
  }],
  [/polera|remera|camiseta|polo/, {
    tela: "M24 8C26.5 14 37.5 14 40 8L48 11L61 22.5L53.5 32L48 28.5V56H16V28.5L10.5 32L3 22.5L16 11Z",
    borde: "M20.8 9.4C24 18.4 40 18.4 43.2 9.4",
    pespunte: "M16 52H48M58.6 25.4L51.6 34M5.4 25.4L12.4 34",
    estampas: ["marinera", null, "lunares"],
  }],
];

/** El molde de un tipo de prenda, o una percha si es de otro tipo. Con `de` (el id de la prenda) lleva una tela estampada, siempre la misma. */
export function Molde({ tipo, de, color, className }: { tipo: string; de?: string; color?: string | null; className?: string }) {
  const trama = useId();
  const m = MOLDES.find(([patron]) => patron.test(tipo.toLowerCase()))?.[1];
  if (!m) return <CoatHangerIcon weight="fill" className={className} aria-hidden />;
  const cual = de && m.estampas[(numeroDe(de) >>> 3) % m.estampas.length];
  const estampa = color === "Varios colores" ? LUNARES : cual ? ESTAMPAS[cual] : null;
  return (
    <svg viewBox="0 0 64 64" fill="none" strokeLinejoin="round" strokeLinecap="round" className={className} aria-hidden>
      <path d={m.tela} fill="currentColor" stroke="currentColor" strokeWidth="2" />
      {estampa && <><pattern id={trama} width={estampa.lado} height={estampa.lado} patternUnits="userSpaceOnUse" stroke="var(--tela)">{estampa.dibujo}</pattern><path d={m.tela} fill={`url(#${trama})`} /></>}
      {m.hueco && <path d={m.hueco} fill="var(--tela)" />}
      <path d={m.borde} stroke="var(--tela)" strokeWidth="1.5" />
      {m.pespunte && <path d={m.pespunte} stroke="var(--tela)" strokeWidth="1.2" strokeDasharray="2.4 2.2" />}
      {m.botones?.map(([x, y]) => <circle key={y} cx={x} cy={y} r="1.1" fill="var(--tela)" />)}
    </svg>
  );
}
