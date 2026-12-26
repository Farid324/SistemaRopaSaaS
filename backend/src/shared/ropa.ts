// backend/src/shared/ropa.ts
//
// Cómo se describe la ropa y cómo se la busca. Cada prenda guarda en `busqueda` las palabras con las
// que alguien la buscaría, sin tildes ni mayúsculas. Al buscar, cada palabra se compara con el comienzo
// de esas, en cualquier orden y sin importar si está en plural o en femenino.

import type { ParaQuien, Prenda, Prisma } from '@prisma/client';

/** Los colores que se pueden elegir, con las otras formas de decirlos. */
export const COLORES = {
  Negro: 'negra',
  Blanco: 'blanca crudo hueso',
  Gris: 'plomo ploma',
  Beige: 'crema arena camel nude',
  Café: 'marron chocolate',
  Rojo: 'roja',
  Vino: 'guindo guinda bordo burdeos',
  Rosado: 'rosada rosa fucsia',
  Naranja: 'anaranjado anaranjada',
  Amarillo: 'amarilla mostaza',
  Verde: 'oliva',
  Celeste: 'turquesa',
  Azul: 'marino',
  Lila: 'lavanda',
  Morado: 'morada violeta purpura',
  Dorado: 'dorada',
  Plateado: 'plateada',
  'Varios colores': 'estampado estampada multicolor',
} as const;
export type Color = keyof typeof COLORES;

const PARA: Record<ParaQuien, string> = {
  MUJER: 'mujer dama femenino',
  HOMBRE: 'hombre caballero varon masculino',
  UNISEX: 'unisex mujer dama hombre caballero varon',
  NINA: 'nina infantil',
  NINO: 'nino infantil',
  BEBE: 'bebe infantil',
};

/** La misma prenda cambia de nombre de un lugar a otro. */
const MISMA_PRENDA = [
  'polera camiseta remera playera',
  'chaqueta chamarra campera casaca',
  'sudadera poleron canguro hoodie',
  'chompa sueter jersey pulover',
  'abrigo tapado sobretodo',
  'pijama piyama',
  'calza leggins',
  'gorra jockey',
  'zapatilla deportivo',
  'medias calcetines',
];

/** "Pantalón  Niña" → "pantalon nina" */
export const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const singular = (p: string) => (p.length > 4 && /[^aeiou]es$/.test(p) ? p.slice(0, -2) : p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p);

/** Lo que tienen en común "Pantalón", "pantalon" y "Pantalones": cada tienda escribe a su manera. */
export const clave = (t: string) => simple(t).split(' ').map((p) => (p.length > 3 ? singular(p).replace(/e$/, '') : p)).join(' ');

/** Las palabras con las que se encuentra una prenda, cada una con un espacio a cada lado. */
export function textoDeBusqueda(p: Pick<Prenda, 'codigo' | 'tipo'> & Partial<Pick<Prenda, 'marca' | 'talla' | 'detalles' | 'color' | 'para'>>) {
  const tipo = clave(p.tipo).split(' ');
  const partes = [
    p.tipo, ...MISMA_PRENDA.filter((grupo) => grupo.split(' ').some((n) => tipo.includes(clave(n)))),
    p.marca, p.color, p.color && COLORES[p.color as Color], p.para && PARA[p.para], p.talla && `talla ${p.talla}`, p.detalles, p.codigo,
  ];
  return ` ${simple(partes.filter(Boolean).join(' '))} `;
}

const VACIAS = new Set('a al con de del el en la las lo los o para por que sin un una unas unos y'.split(' '));

/** Cómo puede estar escrita una palabra: "negras" → " negra" o " negro". */
function formas(p: string): string[] {
  if (p.length < 3 || /^\d/.test(p)) return [` ${p} `]; // una talla o un número: entero, tal cual
  if (p === 'ninos') return [' nino', ' nina'];
  const s = singular(p);
  return s.length > 3 && /[ao]$/.test(s) && s !== 'nina' && s !== 'nino' ? [` ${s.slice(0, -1)}a`, ` ${s.slice(0, -1)}o`] : [` ${s}`];
}

/** Lo que se escribió en el buscador, palabra por palabra. */
export const palabrasDe = (buscado = '') => simple(buscado).split(' ').filter((p) => p && !VACIAS.has(p)).slice(0, 8).map(formas);

/** ¿Están todas las palabras en este texto? */
export function tieneTodas(texto: string, palabras: string[][]) {
  const donde = ` ${simple(texto)} `;
  return palabras.every((p) => p.some((forma) => donde.includes(forma)));
}

/** Una condición por palabra: la prenda las cumple todas. `tambien` suma otros lugares donde mirar cada una. */
export const conPalabras = (palabras: string[][], tambien: (palabra: string[]) => Prisma.PrendaWhereInput[] = () => []): Prisma.PrendaWhereInput[] =>
  palabras.map((p) => ({ OR: [...p.map((contains) => ({ busqueda: { contains } })), ...tambien(p)] }));

/** Lo que llega escrito a mano en un archivo: "azul marino" → "Azul", "Damas" → "MUJER". Si no se reconoce, null. */
function reconocer<T extends string>(lista: Record<T, string>, escrito: string): T | null {
  for (const p of palabrasDe(escrito)) {
    const cual = (Object.keys(lista) as T[]).find((k) => simple(`${k} ${lista[k]}`).split(' ').some((n) => formas(n).some((forma) => p.includes(forma))));
    if (cual) return cual;
  }
  return null;
}
export const reconocerColor = (escrito: string) => reconocer(COLORES, escrito);
export const reconocerPara = (escrito: string) => reconocer(PARA, simple(escrito).replace('ninos', 'nino').replace('infantil', '')); // "infantil" no dice cuál

const CIUDADES = ['La Paz', 'El Alto', 'Santa Cruz', 'Cochabamba', 'Oruro', 'Potosí', 'Sucre', 'Tarija', 'Trinidad', 'Cobija', 'Montero', 'Quillacollo', 'Sacaba', 'Warnes', 'Yacuiba', 'Riberalta'];
const APODOS: Record<string, string> = { 'santa cruz de la sierra': 'Santa Cruz', scz: 'Santa Cruz', cbba: 'Cochabamba', cocha: 'Cochabamba', lpz: 'La Paz' };

/** Que la misma ciudad se guarde siempre igual: "cochabamba", "CBBA" y "Cochabamba " son una sola. */
export function nombreCiudad(escrita: string) {
  const s = simple(escrita);
  return APODOS[s] ?? CIUDADES.find((c) => simple(c) === s)
    ?? escrita.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toUpperCase()).replace(/(?<= )(De|Del|La|Las|Los|Y)(?= )/g, (t) => t.toLowerCase());
}

/** "m" y "M" son la misma talla. */
export const nombreTalla = (t: string) => (/^(x{0,4}[sl]|m|[2-6]xl)$/i.test(t) ? t.toUpperCase() : t);
