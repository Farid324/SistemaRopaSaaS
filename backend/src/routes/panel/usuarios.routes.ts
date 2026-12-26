// backend/src/routes/panel/usuarios.routes.ts

import { Router } from 'express';
import { usuariosController } from '../../controllers/panel/usuarios.controller';
import { onlyOwners, ownersAndAdmins } from '../../shared/middlewares/roleMiddleware';

const router = Router();

router.get('/:id/recorrido', usuariosController.recorrido); // cada quien ve el suyo; el de los demás, quien administra
router.use(ownersAndAdmins);

router.get('/', usuariosController.listar);
router.post('/', usuariosController.crear);
router.put('/:id', usuariosController.actualizar);
router.put('/:id/sucursal', onlyOwners, usuariosController.cambiarSucursal);
router.put('/:id/estado', usuariosController.cambiarEstado);
router.post('/:id/reactivar', usuariosController.reactivar);
router.delete('/:id', usuariosController.eliminar);

export default router;
