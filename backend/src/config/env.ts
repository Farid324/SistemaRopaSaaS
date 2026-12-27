// backend/src/config/env.ts
//
// Se importa primero en cada punto de entrada: carga el .env antes de que
// cualquier otro módulo (Prisma, JWT, correo) lea process.env.

import { config } from 'dotenv';
import crypto from 'crypto';

config({ quiet: true });

export const esProduccion = process.env.NODE_ENV === 'production';
/** La base está en esta computadora, no en internet. */
export const baseLocal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.DATABASE_URL ?? '');

function secretoJwt(): string {
  const secreto = process.env.JWT_SECRET?.trim();
  if (secreto && secreto.length >= 16) return secreto;
  if (esProduccion) {
    throw new Error('Falta JWT_SECRET en el .env (mínimo 16 caracteres). Sin él, cualquiera podría falsificar sesiones.');
  }
  console.warn('Aviso: no hay JWT_SECRET en el .env. Uso uno temporal: las sesiones se cerrarán cada vez que reinicies.');
  return crypto.randomBytes(32).toString('hex');
}

export const env = {
  puerto: Number(process.env.PORT) || 4000,
  /** Cuántos proxies hay entre el visitante y la API (la web, y en el VPS también Traefik y Cloudflare). Sin esto bien puesto, la API no sabe de qué conexión viene cada petición. */
  trustProxy: Number(process.env.TRUST_PROXY) || 1,
  jwtSecret: secretoJwt(),
  /** Dirección pública de la web: se usa en los enlaces de los correos. */
  webUrl: (process.env.WEB_URL || 'http://localhost:3000').replace(/\/$/, ''),
  /** Solo hace falta si otro dominio llama a la API directo (sin pasar por la web). */
  corsOrigenes: (process.env.CORS_ORIGENES || '').split(',').map((o) => o.trim()).filter(Boolean),
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
  smtp: {
    usuario: process.env.SMTP_USER?.trim() || '',
    clave: process.env.SMTP_PASS?.trim() || '',
    remitente: process.env.SMTP_FROM_NAME?.trim() || 'Wearti',
  },
};
