import type { Escena } from "./cinta-viva";
import type { Nudo, Recorrido } from "./motor";

const RECTA = [0.04, 1, 0.24] as const;

/**
 * Camino para una página con dos cosas: la que se rodea (`data-cinta="rodea"`) y la que cuelga a su
 * derecha (`data-cuelga`). Entra por la derecha, sostiene lo que cuelga, se enrula si hay lugar y sale
 * por detrás de lo otro. En el celular da la vuelta por el borde de lo que rodea y cruza por debajo.
 */
export function rodear({ ancho: W, alto: H, de }: Escena): Recorrido {
  const nada = { x: 0, y: H, ancho: W, alto: 0 };
  const cosa = de('[data-cinta="rodea"]') ?? nada;
  const colgada = de("[data-cuelga]") ?? nada;
  const borde = cosa.x + cosa.ancho;
  const x = colgada.x + colgada.ancho / 2;
  const y = colgada.y;
  const p = (px: number, py: number, pz: number): Nudo => [px, py, pz, ...RECTA];

  if (W < 1024) {
    const vuelta = cosa.y + cosa.alto - 96;
    return {
      nombreEn: [x, y],
      guia: [
        p(W * 0.02, vuelta - 74, -150), p(W * 0.2, vuelta - 58, -150), p(W * 0.45, vuelta - 40, -150), p(W * 0.75, vuelta - 20, -140), p(W + 6, vuelta + 8, -70), p(W + 24, vuelta + 48, 4),
        p(W * 0.88, y - 12, 62), p(x + 60, y + 2, 24), p(x - 60, y + 2, 18), p(W * 0.1, y - 8, 14), p(-160, y - 34, 0), p(-340, y + 30, -40),
      ],
    };
  }

  const hueco = colgada.x - borde;
  const r = Math.min(hueco * 0.34, 84);
  const centro = borde + hueco * 0.52;
  const baja = y + 124; // a esta altura pasa por detrás
  const rulo: Nudo[] = [];
  if (hueco > 150) {
    for (let g = 0; g <= 390; g += 26) {
      const t = ((180 + g) * Math.PI) / 180;
      rulo.push(p(centro + r * Math.sin(t), y + 16 + (baja - y - 16) * (g / 390), -r * 1.1 * Math.cos(t)));
    }
  } else rulo.push(p(colgada.x - 4, y + 22, 4), p(borde + hueco * 0.3, y + 48, -60));
  return {
    nombreEn: [x, y],
    guia: [
      p(W + 420, y - 120, -20), p(W + 240, y - 74, 0), p((W + x) / 2 + 60, y - 20, 14), p(x + 92, y + 3, 16), p(x - 92, y + 4, 16), ...rulo,
      p(borde - 30, baja + 12, -130), p(cosa.x + cosa.ancho * 0.6, baja + 30, -150), p(cosa.x + cosa.ancho * 0.2, baja + 48, -150), p(cosa.x - 70, baja + 66, -140), p(-200, baja + 96, -110), p(-420, baja + 150, -60),
    ],
  };
}
