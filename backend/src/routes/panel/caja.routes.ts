// backend/src/routes/panel/caja.routes.ts

import { Router } from 'express';
import { cajaController } from '../../controllers/panel/caja.controller';
import { ownersAndAdmins } from '../../shared/middlewares/roleMiddleware';

const router = Router();

router.get('/', cajaController.delDia);
router.get('/mes', ownersAndAdmins, cajaController.delMes);
router.put('/cambio', ownersAndAdmins, cajaController.ponerCambio);
router.post('/gastos', cajaController.gastar);
router.delete('/gastos/:id', cajaController.borrarGasto);

export default router;
