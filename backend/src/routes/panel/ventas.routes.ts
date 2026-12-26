// backend/src/routes/panel/ventas.routes.ts

import { Router } from 'express';
import { ventasController } from '../../controllers/panel/ventas.controller';

const router = Router();

router.get('/', ventasController.listar);
router.get('/vendedores', ventasController.vendedores);
router.post('/', ventasController.crear);

export default router;
