// backend/src/controllers/panel/caja.controller.ts

import { Request, Response } from 'express';
import { z } from 'zod';
import { cajaService } from '../../services/caja.service';
import { sucursalesService } from '../../services/sucursales.service';
import { ApiError } from '../../shared/errores';
import { dia, dinero, redondear, texto, textoOpcional } from '../../shared/esquemas';
import { hoyReloj } from '../../shared/fechas';
import { sucursalVisible } from '../../shared/helpers';
import { textoDia } from '../../shared/suscripcion';

const consulta = z.object({ dia, sucursalId: z.string().optional() });

const cambio = z.object({
  monto: z.coerce.number({ error: 'El cambio debe ser un número' }).min(0, 'El cambio no puede ser menor a 0').max(100_000, 'El cambio es demasiado alto').transform(redondear),
  soloHoy: z.boolean().default(false),
  sucursalId: z.uuid().optional(),
});

const gasto = z.object({
  monto: dinero('El monto'),
  motivo: texto('El motivo', 2, 80),
  factura: textoOpcional('El número de factura', 40),
  sucursalId: z.uuid().optional(),
  dia,
});

const hoy = () => textoDia(hoyReloj());

export const cajaController = {
  /** Un empleado ve la caja de hoy, que es la que atiende. Los otros días dicen cuánto vendieron los demás. */
  async delDia(req: Request, res: Response) {
    const user = req.user!;
    const f = consulta.parse(req.query);
    res.json(await cajaService.delDia(user.empresaId!, sucursalVisible(user, f.sucursalId), (user.rol !== 'EMPLEADO' && f.dia) || hoy()));
  },

  async delMes(req: Request, res: Response) {
    const f = consulta.parse(req.query);
    res.json(await cajaService.delMes(req.user!.empresaId!, sucursalVisible(req.user!, f.sucursalId), f.dia ?? hoy()));
  },

  async ponerCambio(req: Request, res: Response) {
    const d = cambio.parse(req.body);
    await cajaService.ponerCambio(await sucursalesService.destino(req.user!, d.sucursalId), d.monto, d.soloHoy);
    res.json({ message: 'Cambio guardado' });
  },

  async gastar(req: Request, res: Response) {
    const user = req.user!;
    const d = gasto.parse(req.body);
    const elDia = d.dia ?? hoy();
    if (elDia > hoy()) throw new ApiError(400, 'Ese día todavía no llega', { campo: 'dia' });
    if (elDia !== hoy() && user.rol === 'EMPLEADO') throw new ApiError(403, 'Solo puedes anotar gastos de hoy. Para otro día, avisa a quien administra la tienda.');
    res.status(201).json(await cajaService.gastar({
      ...d, dia: elDia, empresaId: user.empresaId!, usuarioId: user.userId, sucursalId: await sucursalesService.destino(user, d.sucursalId),
    }));
  },

  async borrarGasto(req: Request, res: Response) {
    await cajaService.borrarGasto(String(req.params.id), req.user!);
    res.json({ message: 'Gasto borrado' });
  },
};
