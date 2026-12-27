// backend/src/routes/panel/sucursales.routes.ts

import { Router } from 'express';
import { sucursalesController } from '../../controllers/panel/sucursales.controller';
import { onlyOwners } from '../../shared/middlewares/roleMiddleware';

const router = Router();

router.get('/', onlyOwners, sucursalesController.listar);
router.post('/', onlyOwners, sucursalesController.crear);
router.get('/:id/delete-info', onlyOwners, sucursalesController.resumenParaEliminar);
router.get('/:id/export-data', onlyOwners, sucursalesController.exportar);
router.put('/:id', onlyOwners, sucursalesController.actualizar);
router.delete('/:id', onlyOwners, sucursalesController.eliminar);

export default router;
