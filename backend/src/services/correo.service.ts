// backend/src/services/correo.service.ts

import nodemailer from 'nodemailer';
import { Rol } from '@prisma/client';
import { env, esProduccion } from '../config/env';
import { aDia, Suscripcion } from '../shared/suscripcion';

const configurado = Boolean(env.smtp.usuario && env.smtp.clave);

const transporte = configurado
  ? nodemailer.createTransport({ service: 'gmail', auth: { user: env.smtp.usuario, pass: env.smtp.clave } })
  : null;

export const NOMBRE_ROL: Record<Rol, string> = {
  SUPER_ADMIN: 'Super administrador',
  OWNER_PRINCIPAL: 'Dueña/o principal',
  CO_OWNER: 'Co-dueña/o',
  ADMINISTRADOR: 'Administrador/a',
  EMPLEADO: 'Empleada/o',
  CLIENTE: 'Cliente',
};

/** Los nombres los escribe la gente: se escapan para que no puedan meter HTML en un correo. */
function e(valor: string | number): string {
  return String(valor)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ═══════════════════ Plantilla única ═══════════════════
// Los programas de correo solo entienden tablas y estilos en línea: la cinta métrica está hecha con celdas.

const CINTA = '#CDBBFF';
const REVES = '#FFD966';
const NEGRO = '#0B0B0B';
const IMPRESION = '#14110D';
const DECENA = '#8A0F4E';
const TINTA = '#14110D';
const TINTA_2 = '#5C554B';
const CREMA = '#FAF3E3';
const LINEA = '#E6DCC9';

const CM = 13; // centímetros que se ven
const marca = (alto: number, ancho: number) =>
  `<td colspan="${ancho}" height="${alto}" style="height:${alto}px;font-size:0;line-height:0;border-left:1px solid ${IMPRESION}">&nbsp;</td>`;
const cinta = (centro: string) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${CINTA}" style="table-layout:fixed;background:${CINTA};color:${IMPRESION}">` +
  `<tr>${marca(6, 1).repeat(CM * 4)}</tr><tr>${marca(5, 4).repeat(CM)}</tr><tr>${centro}</tr></table>`;

const NUMEROS = Array.from({ length: CM }, (_, i) => i + 24)
  .map((n) => `<td colspan="4" align="center" style="padding:0 0 6px;font-size:15px;line-height:18px;font-weight:800;color:${n % 10 ? IMPRESION : DECENA}">${n}</td>`)
  .join('');

function plantilla(titulo: string, cuerpo: string): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(titulo)}</title></head>
<body style="margin:0;padding:0;background:${CREMA};font-family:Archivo,'Segoe UI',Helvetica,Arial,sans-serif;color:${TINTA}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="520" cellspacing="0" cellpadding="0" style="max-width:520px;width:100%;background:#FFFFFF">
<tr><td style="background:${NEGRO};padding:22px 32px;color:${CREMA};font-size:22px;font-weight:800;letter-spacing:-0.5px"><img src="${env.webUrl}/icono-192.png" width="40" height="40" alt="" style="vertical-align:middle;margin-right:12px;border-radius:9px">Wearti</td></tr>
<tr><td>${cinta(NUMEROS)}</td></tr>
<tr><td style="padding:32px;font-size:16px;line-height:1.55">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-0.5px">${e(titulo)}</h1>
${cuerpo}
</td></tr>
<tr><td height="12" bgcolor="${REVES}" style="height:12px;font-size:0;line-height:0;background:${REVES}">&nbsp;</td></tr></table>
</td></tr></table></body></html>`;
}

const parrafo = (html: string) => `<p style="margin:0 0 16px">${html}</p>`;
const nota = (html: string) => `<p style="margin:24px 0 0;font-size:14px;color:${TINTA_2}">${html}</p>`;
const boton = (texto: string, ruta: string) =>
  `<p style="margin:24px 0"><a href="${env.webUrl}${ruta}" style="display:inline-block;background:${CINTA};color:${IMPRESION};text-decoration:none;font-weight:700;padding:13px 22px;border-radius:8px">${e(texto)}</a></p>`;
const dia = new Intl.DateTimeFormat('es-BO', { dateStyle: 'long', timeZone: 'UTC' });
/** "2027-01-24" → "24 de enero de 2027" */
const fecha = (texto: string) => dia.format(aDia(texto));
const bs = (monto: number) => `Bs ${new Intl.NumberFormat('es-BO', { minimumFractionDigits: Number.isInteger(monto) ? 0 : 2 }).format(monto)}`;
const tiempo = (meses: number) => (meses === 1 ? '1 mes' : `${meses} meses`);
/** Va en un solo texto para que se copie entero con doble clic. */
const codigo = (pin: string) =>
  cinta(`<td colspan="${CM * 4}" align="center" style="padding:6px 0 18px 10px;font-size:38px;line-height:44px;font-weight:800;letter-spacing:10px">${e(pin)}</td>`);
const datos = (filas: [string, string][]) =>
  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 16px">${filas
    .map(([k, v]) => `<tr><td style="padding:9px 0;border-top:1px solid ${LINEA};color:${TINTA_2};width:150px">${e(k)}</td><td style="padding:9px 0;border-top:1px solid ${LINEA};font-weight:600;word-break:break-word">${e(v)}</td></tr>`)
    .join('')}</table>`;

/** Versión sin formato: la leen algunos programas y ayuda a no caer en la carpeta de no deseados. */
const enTexto = (html: string) =>
  html
    .replace(/<head>[\s\S]*?<\/head>/, '')
    // De la cinta solo interesa el código. Se busca sin las etiquetas: un color como #110000 también son seis cifras
    .replace(/<table[^>]*table-layout[\s\S]*?<\/table>/g, (t) => (t.replace(/<[^>]+>/g, ' ').match(/\b\d{6}\b/)?.[0] ?? '') + '</p>')
    .replace(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g, '$2: $1')
    .replace(/<\/?strong>/g, '')
    .replace(/<\/(p|h1|tr)>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n\n').trim();

// ═══════════════════ Envío ═══════════════════

/** Las cuentas de demostración no existen, y el sistema.com del super admin de fábrica es de otra empresa. */
const esDeEjemplo = (correo: string) => /(\.test|@sistema\.com)$/i.test(correo);

/** Nunca hace fallar la operación principal: si el correo no sale, queda en la consola. */
async function enviar(para: string, asunto: string, html: string, paraConsola?: string) {
  if (!transporte || esDeEjemplo(para)) {
    console.warn(`Correo sin enviar (${transporte ? 'es una dirección de ejemplo' : 'falta SMTP en el .env'}): "${asunto}" para ${para}`);
    if (!esProduccion && paraConsola) console.warn(`   ${paraConsola}`);
    return;
  }
  try {
    await transporte.sendMail({ from: { name: env.smtp.remitente, address: env.smtp.usuario }, to: para, subject: asunto, html, text: enTexto(html) });
  } catch (error) {
    console.error(`No se pudo enviar "${asunto}" a ${para}:`, error);
  }
}

export const correoService = {
  bienvenida(d: { correo: string; nombre: string; rol: Rol; empresa: string; sucursal?: string | null; ci: string; registradoPor: string }) {
    return enviar(
      d.correo,
      `Tu acceso a ${d.empresa}`,
      plantilla(
        `Hola, ${d.nombre}`,
        parrafo(`${e(d.registradoPor)} te agregó al equipo de <strong>${e(d.empresa)}</strong>. Con estos datos entras al sistema desde cualquier computadora o celular:`) +
          datos([
            ['Correo', d.correo],
            ['Contraseña inicial', d.ci],
            ['Cargo', NOMBRE_ROL[d.rol]],
            ...(d.sucursal ? ([['Sucursal', d.sucursal]] as [string, string][]) : []),
          ]) +
          boton('Entrar a Wearti', '/entrar') +
          nota('La contraseña inicial es tu número de CI. El sistema te pedirá cambiarla la primera vez que entres.'),
      ),
    );
  },

  pinRecuperacion(correo: string, pin: string) {
    return enviar(
      correo,
      `${pin} es tu código para cambiar la contraseña`,
      plantilla(
        'Cambia tu contraseña',
        parrafo('Escribe este código en la página donde lo pediste:') + codigo(pin) + nota('Vence en 15 minutos. Si no pediste cambiar tu contraseña, ignora este correo: nadie puede entrar sin el código.'),
      ),
      `Código de recuperación: ${pin}`,
    );
  },

  pinVerificacion(correo: string, pin: string, nombre: string) {
    return enviar(
      correo,
      `${pin} es tu código de Wearti`,
      plantilla(
        `Confirma tu correo, ${nombre}`,
        parrafo('Escribe este código para terminar de crear tu cuenta:') + codigo(pin) + nota('Vence en 15 minutos. Si no creaste una cuenta, ignora este correo.'),
      ),
      `Código de verificación: ${pin}`,
    );
  },

  // ═══════════════════ La tienda y su plan ═══════════════════

  negocioCreado(correo: string, d: { nombre: string; tienda: string; venceEl: string | null }) {
    return enviar(
      correo,
      `${d.tienda} ya está en Wearti`,
      plantilla(
        `${d.nombre}, tu tienda ya funciona`,
        parrafo(d.venceEl
          ? `Tienes hasta el <strong>${fecha(d.venceEl)}</strong> para usar <strong>${e(d.tienda)}</strong> completa y gratis. No te cobramos nada solo: cuando se acabe, tú decides si sigues.`
          : `<strong>${e(d.tienda)}</strong> está creada. Elige tu plan en Suscripción y, cuando confirmemos el pago, empiezas a vender.`) +
          parrafo('Para arrancar, agrega tus prendas una por una o todas juntas desde Excel, y suma a la gente que vende contigo.') +
          boton('Entrar a mi tienda', '/panel'),
      ),
    );
  },

  /** Para el Super Admin: alguien abrió una tienda. */
  negocioNuevo(correo: string, d: { tienda: string; plan: string; dueno: string; correo: string; telefono: string }) {
    return enviar(
      correo,
      `Tienda nueva: ${d.tienda}`,
      plantilla(
        'Se abrió una tienda',
        datos([['Tienda', d.tienda], ['Plan', d.plan], ['Quien la creó', d.dueno], ['Correo', d.correo], ['WhatsApp', d.telefono]]) + boton('Ver la tienda', '/super-admin/tiendas'),
      ),
    );
  },

  vencimiento(correo: string, tienda: string, s: Suscripcion) {
    const cuando = s.quedan === 0 ? 'hoy' : s.quedan === 1 ? 'mañana' : `en ${s.quedan} días`;
    const { asunto, texto } =
      s.situacion === 'PRUEBA'
        ? {
            asunto: `Tus días gratis terminan ${cuando}`,
            texto: `<strong>${e(tienda)}</strong> funciona gratis hasta el <strong>${fecha(s.venceEl!)}</strong>. Paga tu plan antes y sigue sin cortes. Los días gratis que te queden no se pierden: se suman a lo que pagues.`,
          }
        : s.situacion === 'ACTIVA'
          ? {
              asunto: `El plan de ${tienda} vence ${cuando}`,
              texto: `Está pagado hasta el <strong>${fecha(s.venceEl!)}</strong>. Si pagas antes no pierdes días: el nuevo tiempo empieza cuando termina este.`,
            }
          : s.situacion === 'GRACIA'
            ? {
                asunto: `El plan de ${tienda} venció: entra en pausa ${s.quedan === 0 ? 'mañana' : `en ${s.quedan! + 1} días`}`,
                texto: `Venció el ${fecha(s.venceEl!)}. Tu tienda sigue funcionando hasta el <strong>${fecha(s.cortaEl!)}</strong>. Después queda en pausa hasta que pagues.`,
              }
            : {
                asunto: `${tienda} quedó en pausa`,
                texto: `Por ahora no puede vender y sus prendas no salen en el catálogo. No se borró nada: al pagar tu plan todo vuelve a estar como lo dejaste.`,
              };
    return enviar(correo, asunto, plantilla(asunto, parrafo(texto) + boton('Ver mi plan y cómo pagar', '/panel/suscripcion')));
  },

  reciboPago(correo: string, p: { tienda: string; plan: string; meses: number; monto: number; desde: string; hasta: string }) {
    return enviar(
      correo,
      `Recibimos tu pago: ${p.tienda} está al día`,
      plantilla(
        'Recibimos tu pago',
        parrafo(`Gracias. <strong>${e(p.tienda)}</strong> queda pagada hasta el <strong>${fecha(p.hasta)}</strong>.`) +
          datos([['Plan', p.plan], ['Tiempo', tiempo(p.meses)], ['Monto', bs(p.monto)], ['Cubre', `del ${fecha(p.desde)} al ${fecha(p.hasta)}`]]) +
          boton('Ir a mi tienda', '/panel') +
          nota('Este correo es tu constancia de pago. No es una factura.'),
      ),
    );
  },

  /** Para el Super Admin: una tienda dice que pagó. */
  pagoAvisado(correo: string, p: { tienda: string; plan: string; meses: number; monto: number; quien: string; telefono: string | null }) {
    return enviar(
      correo,
      `${p.tienda} dice que ya pagó ${bs(p.monto)}`,
      plantilla(
        `${p.tienda} dice que ya pagó`,
        parrafo('Busca su comprobante en tu WhatsApp y revisa que el dinero haya llegado. Si está, activa la tienda.') +
          datos([['Plan', p.plan], ['Tiempo', tiempo(p.meses)], ['Monto', bs(p.monto)], ['Avisó', p.quien], ...(p.telefono ? ([['WhatsApp', p.telefono]] as [string, string][]) : [])]) +
          boton('Revisar y activar', '/super-admin'),
      ),
    );
  },

  pagoNoLlego(correo: string, p: { tienda: string; monto: number }) {
    return enviar(
      correo,
      `No encontramos tu pago de ${bs(p.monto)}`,
      plantilla(
        'No encontramos tu pago',
        parrafo(`Buscamos el pago de <strong>${bs(p.monto)}</strong> por <strong>${e(p.tienda)}</strong> y no aparece. Revisa que haya salido de tu cuenta y vuelve a enviar el comprobante.`) +
          boton('Ver mi plan y cómo pagar', '/panel/suscripcion'),
      ),
    );
  },

  gratis(correo: string, d: { tienda: string; plan: string; hasta: string | null }) {
    return enviar(
      correo,
      `${d.tienda} es gratis ${d.hasta ? `hasta el ${fecha(d.hasta)}` : 'para siempre'}`,
      plantilla(
        'Tu tienda es gratis',
        parrafo(`<strong>${e(d.tienda)}</strong> tiene el ${e(d.plan)} gratis ${d.hasta ? `hasta el <strong>${fecha(d.hasta)}</strong>` : '<strong>para siempre</strong>'}. No tienes que pagar nada.`) +
          boton('Ir a mi tienda', '/panel'),
      ),
    );
  },

  /** Para quien recibe una tienda regalada. `clave` va solo si no tenía una cuenta en uso. */
  tiendaRegalada(correo: string, d: { nombre: string; tienda: string; plan: string; hasta: string | null; clave: string | null }) {
    return enviar(
      correo,
      `Ya tienes tu tienda en Wearti: ${d.tienda}`,
      plantilla(
        `${d.nombre}, tu tienda ya funciona`,
        parrafo(`Te abrimos <strong>${e(d.tienda)}</strong> con el ${e(d.plan)}, gratis ${d.hasta ? `hasta el <strong>${fecha(d.hasta)}</strong>` : 'para siempre'}.`) +
          (d.clave ? parrafo('Entra con estos datos:') + datos([['Correo', correo], ['Contraseña inicial', d.clave]]) : parrafo('Entra con tu correo, como siempre.')) +
          boton('Entrar a mi tienda', '/entrar') +
          (d.clave ? nota('El sistema te pedirá elegir otra contraseña la primera vez que entres.') : ''),
      ),
    );
  },

  /** `conCuenta`: también se borró la cuenta de quien la creó. */
  baja(correo: string, tienda: string, { motivo, conCuenta }: { motivo?: string; conCuenta?: boolean }) {
    return enviar(
      correo,
      `Dimos de baja ${tienda}`,
      plantilla(
        `Dimos de baja ${tienda}`,
        parrafo('Se eliminaron sus prendas, sus ventas y las cuentas de su personal.') +
          (motivo ? parrafo(`Este es el motivo: <strong>${e(motivo)}</strong>`) : '') +
          (conCuenta
            ? parrafo('También se eliminó tu cuenta. Si algún día quieres volver, puedes crear otra con este mismo correo.')
            : parrafo('Tu cuenta personal sigue abierta: puedes entrar, ver el catálogo y crear otra tienda cuando quieras.') + boton('Ir a mi cuenta', '/cuenta')),
      ),
    );
  },
};
