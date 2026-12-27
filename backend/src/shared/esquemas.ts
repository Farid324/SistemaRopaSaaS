// backend/src/shared/esquemas.ts
//
// Piezas de validación que se repiten. Zod descarta los campos que no están en el
// esquema: nadie puede colar empresaId, rol o estadoVenta en el cuerpo de la petición.

import { z } from 'zod';
import { nombreCiudad } from './ropa';

const vacioANulo = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

export const texto = (campo: string, min = 1, max = 120) =>
  z.string({ error: `${campo} es obligatorio` })
    .trim()
    .min(min, min === 1 ? `${campo} es obligatorio` : `${campo} debe tener al menos ${min} caracteres`)
    .max(max, `${campo} no puede pasar de ${max} caracteres`);

export const textoOpcional = (campo: string, max = 300) =>
  z.preprocess(
    vacioANulo,
    z.string({ error: `${campo} no es válido` }).trim().max(max, `${campo} no puede pasar de ${max} caracteres`).nullish(),
  );

export const ciudad = textoOpcional('La ciudad', 60).transform((c) => c && nombreCiudad(c));

export const correo = z
  .string({ error: 'El correo es obligatorio' })
  .trim()
  .toLowerCase()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'El correo no parece válido. Ejemplo: nombre@correo.com')
  .max(160, 'El correo es demasiado largo');

/** Un WhatsApp que hay que dar sí o sí: el de una tienda. */
export const celular = z.string({ error: 'Escribe el WhatsApp' }).trim().max(20, 'Ese número es demasiado largo')
  .refine((t) => /^\+?[\d\s()-]+$/.test(t) && t.replace(/\D/g, '').length >= 8, 'Escribe un número de celular. Ejemplo: 70000000');

/** Las que prueban primero los robots: no se aceptan aunque lleguen a 8 caracteres. */
const CLAVES_FACILES = new Set([
  '12345678', '123456789', '1234567890', '11111111', '00000000', 'qwertyui', 'qwerty123',
  'password', 'password1', 'contrasena', 'aaaaaaaa', 'abcdefgh', 'iloveyou', 'admin123',
]);

export const contrasena = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(200, 'La contraseña es demasiado larga')
  .refine((p) => !CLAVES_FACILES.has(p.toLowerCase()) && !/^(.)\1+$/.test(p), 'Esa contraseña es muy fácil de adivinar. Elige una menos obvia.');

export const pin = z.string({ error: 'Escribe el código de 6 dígitos' }).trim().regex(/^\d{6}$/, 'El código tiene 6 dígitos');

export const dinero = (campo: string) =>
  z.coerce
    .number({ error: `${campo} debe ser un número` })
    .positive(`${campo} debe ser mayor a 0`)
    .max(1_000_000, `${campo} es demasiado alto`)
    .transform(redondear);

export const edad = z.preprocess(
  vacioANulo,
  z.coerce.number({ error: 'La edad debe ser un número' }).int('La edad debe ser un número entero').min(14, 'Revisa la edad').max(110, 'Revisa la edad').nullish(),
);

export const dia = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato AAAA-MM-DD')
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'Esa fecha no existe')
  .optional();

/** Redondea a centavos para que las sumas con decimales no arrastren error. */
export function redondear(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
