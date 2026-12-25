// backend/scripts/db-local.mjs
//
// PostgreSQL de verdad en tu computadora sin instalar nada: el programa viene en
// node_modules y los datos quedan en backend/.datos. Es solo para desarrollo.
//   npm run db   → la enciende sola (npm run dev, en la raíz, ya lo hace por ti)

import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

export const LOCAL = { puerto: 5433, usuario: 'clickmoda', clave: 'clickmoda', base: 'clickmoda' };
export const URL_LOCAL = `postgresql://${LOCAL.usuario}:${LOCAL.clave}@localhost:${LOCAL.puerto}/${LOCAL.base}`;
export const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.datos');

const ocupado = (puerto) =>
  new Promise((listo) => {
    const s = net.connect({ port: puerto, host: '127.0.0.1' });
    s.once('connect', () => { s.destroy(); listo(true); });
    s.once('error', () => listo(false));
  });

/** Enciende la base y devuelve { nueva, apagar }. Si ya estaba encendida, la reutiliza. */
export async function encender({ puerto = LOCAL.puerto, carpeta = CARPETA, base = LOCAL.base, persistente = true } = {}) {
  if (await ocupado(puerto)) return { nueva: false, yaEncendida: true, apagar: async () => {} };

  const errores = [];
  const pg = new EmbeddedPostgres({
    databaseDir: carpeta, user: LOCAL.usuario, password: LOCAL.clave, port: puerto, persistent: persistente,
    // ICU en español: "árbol" se ordena antes que "nube" y buscar "ñandú" encuentra "ÑANDÚ".
    initdbFlags: ['--encoding=UTF8', '--locale=C', '--locale-provider=icu', '--icu-locale=es-BO'],
    postgresFlags: ['-c', 'timezone=UTC'],
    onLog: () => {},
    onError: (m) => errores.push(String(m)),
  });

  const nueva = !existsSync(path.join(carpeta, 'PG_VERSION'));
  try {
    if (nueva) await pg.initialise();
    await pg.start();
    if (nueva) await pg.createDatabase(base);
  } catch (e) {
    throw new Error(`No se pudo encender la base de datos local.\n${errores.slice(-6).join('\n')}\n${e?.message ?? e ?? ''}`);
  }
  return { nueva, yaEncendida: false, apagar: () => pg.stop() };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { yaEncendida, apagar } = await encender();
  if (yaEncendida) {
    console.log(`La base local ya estaba encendida (puerto ${LOCAL.puerto}).`);
  } else {
    console.log(`Base local encendida: ${URL_LOCAL}\nDéjala abierta. Ctrl+C para apagarla.`);
    const latido = setInterval(() => {}, 1 << 30);
    process.once('SIGINT', async () => { clearInterval(latido); await apagar(); process.exit(0); });
  }
}
