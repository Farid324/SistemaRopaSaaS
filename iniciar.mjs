// iniciar.mjs
//
// Enciende todo el proyecto:  npm run dev
//   1. instala lo que falte            4. crea o actualiza las tablas
//   2. crea backend/.env si no existe  5. enciende la API (4000) y la web (3000)
//   3. enciende la base de datos local
// Ctrl+C apaga todo.

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const API = path.join(RAIZ, 'backend');
const WEB = path.join(RAIZ, 'web_tienda');
const color = (n, t) => (process.stdout.isTTY ? `\x1b[${n}m${t}\x1b[0m` : t);
const paso = (t) => console.log(`${color(33, '›')} ${t}`);
const fallar = (t) => {
  console.error(`\n${color(31, 'No se pudo iniciar.')} ${t}\n`);
  process.exit(1);
};

const libre = (puerto) =>
  new Promise((listo) => {
    const s = net.connect({ port: puerto, host: '127.0.0.1' });
    s.once('connect', () => { s.destroy(); listo(false); });
    s.once('error', () => listo(true));
  });

/** Ejecuta un programa de node_modules con el mismo Node, sin pasar por npm ni npx. */
const node = (carpeta, args, opciones = {}) => spawnSync(process.execPath, args, { cwd: carpeta, encoding: 'utf8', ...opciones });

// ── 1. Dependencias ──
const [mayor, menor] = process.versions.node.split('.').map(Number);
if (mayor < 20 || (mayor === 20 && menor < 9)) fallar(`Necesitas Node 20.9 o más nuevo y tienes ${process.versions.node}. Descárgalo de https://nodejs.org`);

for (const [nombre, carpeta] of [['backend', API], ['web_tienda', WEB]]) {
  if (existsSync(path.join(carpeta, 'node_modules'))) continue;
  paso(`Instalando dependencias de ${nombre} (solo la primera vez)…`);
  const r = spawnSync('npm install --no-fund --no-audit', { cwd: carpeta, stdio: 'inherit', shell: true });
  if (r.status !== 0) fallar(`Falló "npm install" en ${nombre}.`);
}

// ── 2. Configuración ──
const rutaEnv = path.join(API, '.env');
if (!existsSync(rutaEnv)) {
  const plantilla = readFileSync(path.join(API, '.env.example'), 'utf8');
  writeFileSync(rutaEnv, plantilla.replace('JWT_SECRET=""', `JWT_SECRET="${randomBytes(32).toString('hex')}"`));
  paso('Creé backend/.env con una clave de sesión nueva y la base de datos local.');
}
const env = Object.fromEntries(
  readFileSync(rutaEnv, 'utf8').split(/\r?\n/).map((l) => /^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/.exec(l)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const puertoApi = Number(env.PORT) || 4000;
for (const [puerto, quien] of [[puertoApi, 'la API'], [3000, 'la web']]) {
  if (!(await libre(puerto))) fallar(`El puerto ${puerto} (${quien}) está ocupado. ¿Ya tienes el proyecto abierto en otra terminal?`);
}

const generar = node(API, ['node_modules/prisma/build/index.js', 'generate']);
if (generar.status !== 0) fallar(`Prisma no pudo generar su cliente.\n${generar.stderr || generar.stdout}`);

// ── 3 y 4. Base de datos ──
const { encender, URL_LOCAL } = await import(pathToFileURL(path.join(API, 'scripts/db-local.mjs')).href);
let apagarBase = async () => {};
let conDemo = false;
if (env.DATABASE_URL === URL_LOCAL) {
  paso('Encendiendo la base de datos local…');
  const bd = await encender().catch((e) => fallar(e.message));
  apagarBase = bd.apagar;
  const push = node(API, ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate']);
  if (push.status !== 0) {
    await apagarBase();
    fallar(`No se pudieron crear las tablas.\n${push.stderr || push.stdout}`);
  }
  conDemo = bd.nueva && !process.argv.includes('--vacia');
} else {
  paso('Usando la base de datos de backend/.env (no toco sus tablas).');
}
const semilla = node(API, ['node_modules/tsx/dist/cli.mjs', conDemo ? 'prisma/demo.ts' : 'prisma/seed.ts']);
for (const linea of (semilla.stdout + semilla.stderr).split('\n').filter(Boolean)) paso(linea);
if (semilla.status !== 0) {
  await apagarBase();
  fallar(env.DATABASE_URL === URL_LOCAL ? 'Falló la carga de datos iniciales.' : 'Si es una base que ya tenías, actualiza sus tablas: cd backend, npm run db:push');
}

// ── 5. API y web ──
const hijos = new Map(); // nombre → proceso
let cerrando = false;
async function apagar(codigo = 0) {
  if (cerrando) return;
  cerrando = true;
  for (const h of hijos.values()) {
    if (h.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(h.pid), '/T', '/F'], { stdio: 'ignore' });
    else h.kill('SIGTERM');
  }
  await apagarBase().catch(() => {});
  process.exit(codigo);
}
process.on('SIGINT', () => apagar());
process.on('SIGTERM', () => apagar());

/** Enciende la API o la web. Si se cae sola, la vuelve a encender; si se cae tres veces en un minuto, apaga todo. */
function lanzar(nombre, tono, carpeta, args, extra = {}, caidas = []) {
  const h = spawn(process.execPath, args, { cwd: carpeta, env: { ...process.env, FORCE_COLOR: process.stdout.isTTY ? '1' : '0', ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const flujo of [h.stdout, h.stderr]) {
    let resto = '';
    flujo.setEncoding('utf8').on('data', (t) => {
      const lineas = (resto + t).split('\n');
      resto = lineas.pop();
      for (const l of lineas) if (l.trim()) console.log(`${color(tono, nombre)}  ${l}`);
    });
  }
  h.on('exit', (codigo) => {
    if (cerrando) return;
    const recientes = [...caidas.filter((t) => Date.now() - t < 60000), Date.now()];
    if (recientes.length >= 3) {
      console.error(`\n${nombre} se cayó tres veces seguidas (código ${codigo}). Apago todo: arriba está el motivo.`);
      apagar(1);
      return;
    }
    console.error(`\n${nombre} se cayó (código ${codigo}). La vuelvo a encender.`);
    setTimeout(() => { if (!cerrando) lanzar(nombre, tono, carpeta, args, extra, recientes); }, 1000);
  });
  hijos.set(nombre, h);
}
lanzar('api', 36, API, ['node_modules/tsx/dist/cli.mjs', 'watch', '--clear-screen=false', 'server.ts']);
lanzar('web', 33, WEB, ['node_modules/next/dist/bin/next', 'dev', '--port', '3000'], { BACKEND_URL: `http://localhost:${puertoApi}` });

const responde = (url) => fetch(url).then((r) => r.ok || r.status < 500, () => false);
while (!(await responde(`http://localhost:${puertoApi}/health`)) || (await libre(3000))) await new Promise((r) => setTimeout(r, 400));

const ip = Object.values(os.networkInterfaces()).flat().find((i) => i?.family === 'IPv4' && !i.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(i.address))?.address;
console.log(`
  ${color(1, 'ClickModa está listo')}
  En esta computadora   http://localhost:3000
  ${ip ? `En el celular (wifi)  http://${ip}:3000` : ''}
  ${conDemo ? `
  Tiendas de ejemplo, contraseña demo1234:
    duena@demo.test    admin@demo.test     empleado@demo.test   cliente@demo.test
    gratis@demo.test   vencida@demo.test   pausa@demo.test      (para ver cada momento del cobro)
  Super administrador: admin@sistema.com / admin123
` : ''}
  Ctrl+C apaga todo.
`);
