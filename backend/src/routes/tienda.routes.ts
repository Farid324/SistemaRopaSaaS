// backend/src/routes/tienda.routes.ts
//
// Todo lo de aquí es público: lo ve cualquiera que visite la web.

import { Router } from 'express';
import { tiendaController } from '../controllers/tienda.controller';

const router = Router();

router.get('/prendas', tiendaController.prendas);
router.get('/prendas/:id', tiendaController.prenda);
router.get('/tiendas', tiendaController.tiendas);
router.get('/tiendas/:enlace', tiendaController.tienda);
router.get('/planes', tiendaController.planes);
router.get('/ajustes', tiendaController.ajustes);

export default router;
