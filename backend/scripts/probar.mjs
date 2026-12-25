// backend/scripts/probar.mjs
//
// npm test: enciende una base temporal, crea las tablas, corre las pruebas y borra todo.
// Usa otro puerto y otra carpeta que la base de desarrollo: no toca tus datos.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encender } from './db-local.mjs';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const puerto = 5434;
const temporal = mkdtempSync(path.join(os.tmpdir(), 'clickmoda-pruebas-'));
const carpeta = path.join(temporal, 'datos');
const url = `postgresql://clickmoda:clickmoda@localhost:${puerto}/pruebas`;
const env = {
  ...process.env, DATABASE_URL: url, DIRECT_URL: url, JWT_SECRET: 'secreto-solo-para-pruebas', NODE_ENV: 'test',
  SMTP_USER: '', SMTP_PASS: '', GOOGLE_CLIENT_ID: '',
};

const correr = (...args) =>
  new Promise((listo) => spawn(process.execPath, args, { cwd: raiz, env, stdio: 'inherit' }).on('exit', (codigo) => listo(codigo ?? 1)));

const { yaEncendida, apagar } = await encender({ puerto, carpeta, base: 'pruebas', persistente: false });
if (yaEncendida) {
  console.error(`El puerto ${puerto} está ocupado: ¿quedó otra prueba corriendo?`);
  process.exit(1);
}
let codigo = 1;
try {
  codigo = await correr('node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate');
  if (codigo === 0) codigo = await correr('--import', 'tsx', '--test', '--test-concurrency=1', ...(process.argv.length > 2 ? process.argv.slice(2) : ['test/**/*.test.ts']));
} finally {
  await apagar();
  rmSync(temporal, { recursive: true, force: true });
}
process.exitCode = codigo;
