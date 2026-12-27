// backend/src/config/auth.ts

import crypto from 'crypto';
import { promisify } from 'util';
import jwt from 'jsonwebtoken';
import { env } from './env';

// ═══════════════════ Sesión ═══════════════════

export interface TokenPayload {
  userId: string;
  /** Versión de sesión del usuario: si cambia su contraseña, los tokens viejos dejan de servir. */
  v: number;
}

export const DIAS_SESION = 30;

export function generateToken(payload: TokenPayload, recordar: boolean): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: recordar ? `${DIAS_SESION}d` : '12h' });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtSecret) as TokenPayload;
}

// ═══════════════════ Contraseñas ═══════════════════
// Formato guardado: scrypt$<sal>$<hash>, con una sal distinta por persona.

const scrypt = promisify(crypto.scrypt) as (clave: string, sal: Buffer, largo: number) => Promise<Buffer>;

export async function hashPassword(plain: string): Promise<string> {
  const sal = crypto.randomBytes(16);
  const hash = await scrypt(plain, sal, 32);
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`;
}

/** Hash que usaba la primera versión del sistema. Solo se usa para reconocer cuentas antiguas. */
function hashAntiguo(plain: string): string {
  return crypto.createHmac('sha256', 'boutique-salt-2025').update(plain).digest('hex');
}

export function esHashAntiguo(hashed: string): boolean {
  return !hashed.startsWith('scrypt$');
}

export async function comparePassword(plain: string, hashed: string): Promise<boolean> {
  if (esHashAntiguo(hashed)) return iguales(hashAntiguo(plain), hashed);
  const [, sal, hash] = hashed.split('$');
  const calculado = await scrypt(plain, Buffer.from(sal, 'hex'), 32);
  return iguales(calculado.toString('hex'), hash);
}

/** Compara en tiempo constante, para no filtrar información por la demora. */
export function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** PIN de 6 dígitos para verificar correos y recuperar contraseñas. */
export function generarPin(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/** Contraseña inicial para entregarle a alguien. Sin letras ni números que se confundan al leerlos, como la o y el cero. */
export function generarClave(): string {
  const claras = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 8 }, () => claras[crypto.randomInt(claras.length)]).join('');
}
