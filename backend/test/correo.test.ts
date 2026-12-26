// backend/test/correo.test.ts
//
// Lo que dicen los correos. Se guardan en lugar de enviarse.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import nodemailer from 'nodemailer';

test('el código llega también en la versión sin formato', async () => {
  const enviados: { text: string }[] = [];
  process.env.SMTP_USER = 'prueba@demo.test';
  process.env.SMTP_PASS = 'x';
  nodemailer.createTransport = (() => ({ sendMail: async (m: { text: string }) => void enviados.push(m) })) as never;
  const { correoService } = await import('../src/services/correo.service');

  await correoService.pinVerificacion('ana@demo.test', '482913', 'Ana');
  await correoService.pinRecuperacion('ana@demo.test', '073518');
  assert.deepEqual(enviados.map((m) => m.text.match(/\d{6}/g)), [['482913'], ['073518']]);
});
