// backend/src/services/avisos.service.ts
//
// Avisa por correo a los dueños cuando se les acaban los días gratis o el tiempo pagado.
// Se revisa cada hora, pero cada tienda recibe como mucho un correo por día y de día.

import { prisma } from '../config/prisma';
import { aBolivia, hoyReloj } from '../shared/fechas';
import { sumarDias, suscripcionDe, textoDia } from '../shared/suscripcion';
import { ajustesService } from './ajustes.service';
import { correoService } from './correo.service';
import { duenosDe } from './suscripciones.service';

const DIAS_ANTES = 3;
/** Si el servidor estuvo apagado el día en que una tienda quedó en pausa, se le avisa hasta una semana después. */
const DIAS_TARDE = 7;

export async function revisarVencimientos(ahora = new Date()) {
  const hora = aBolivia(ahora).getUTCHours();
  if (hora < 9 || hora >= 20) return [];

  const hoy = hoyReloj(ahora);
  const { diasGracia } = await ajustesService.leer();
  const tiendas = await prisma.empresa.findMany({
    where: {
      estado: 'ACTIVO', cobro: { in: ['PRUEBA', 'PAGADO'] },
      venceEl: { gte: sumarDias(hoy, -diasGracia - DIAS_TARDE), lte: sumarDias(hoy, DIAS_ANTES) },
      OR: [{ avisadaEl: null }, { avisadaEl: { lt: hoy } }],
      // A quien ya mandó su comprobante no se le cobra mientras se revisa
      NOT: { aviso: { is: { noLlego: false } } },
    },
    select: { id: true, nombre: true, cobro: true, venceEl: true, avisadaEl: true },
  });

  const avisadas = [];
  for (const t of tiendas) {
    const s = suscripcionDe(t, diasGracia, hoy);
    // De la pausa se avisa una sola vez: si el último aviso ya fue en pausa, no se insiste.
    if (s.situacion === 'PAUSA' && (s.quedan! < -DIAS_TARDE || (t.avisadaEl && textoDia(t.avisadaEl) > s.cortaEl!))) continue;

    // Se marca antes de enviar y solo si nadie la marcó: así no salen dos correos iguales.
    const { count } = await prisma.empresa.updateMany({ where: { id: t.id, OR: [{ avisadaEl: null }, { avisadaEl: { lt: hoy } }] }, data: { avisadaEl: hoy } });
    if (!count) continue;
    for (const correo of await duenosDe(t.id)) await correoService.vencimiento(correo, t.nombre, s);
    avisadas.push({ id: t.id, situacion: s.situacion, quedan: s.quedan });
  }
  return avisadas;
}
