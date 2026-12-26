// backend/src/routes/panel/prendas.routes.ts

import { Router } from 'express';
import { prendasController } from '../../controllers/panel/prendas.controller';
import { ownersAndAdmins } from '../../shared/middlewares/roleMiddleware';

const router = Router();

router.get('/', prendasController.listar);
router.get('/opciones', prendasController.opciones);
router.get('/siguiente-codigo', prendasController.siguienteCodigo);
router.get('/codigo/:codigo', prendasController.porCodigo);
router.post('/', prendasController.crear);
router.post('/importar', ownersAndAdmins, prendasController.importar);
router.put('/:id', prendasController.actualizar);
router.delete('/:id', ownersAndAdmins, prendasController.eliminar);

export default router;
