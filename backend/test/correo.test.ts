// backend/test/correo.test.ts
//
// Lo que dicen los correos. Se guardan en lugar de enviarse.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';

const enviados: { to: string; text: string }[] = [];
process.env.SMTP_USER = 'wearti@gmail.com';
process.env.SMTP_PASS = 'x';
nodemailer.createTransport = (() => ({ sendMail: async (m: { to: string; text: string }) => void enviados.push(m) })) as never;
const servicio = import('../src/services/correo.service');

test('el código llega también en la versión sin formato', async () => {
  const { correoService } = await servicio;
  enviados.length = 0;
  await correoService.pinVerificacion('ana@gmail.com', '482913', 'Ana');
  await correoService.pinRecuperacion('ana@gmail.com', '073518');
  assert.deepEqual(enviados.map((m) => m.text.match(/\d{6}/g)), [['482913'], ['073518']]);
});

test('a las direcciones de ejemplo no se les escribe', async () => {
  const { correoService } = await servicio;
  enviados.length = 0;
  for (const para of ['duena@demo.test', 'admin@sistema.com', 'Admin@Sistema.com', 'ana@misistema.com']) {
    await correoService.pinRecuperacion(para, '073518');
  }
  assert.deepEqual(enviados.map((m) => m.to), ['ana@misistema.com']);
});
