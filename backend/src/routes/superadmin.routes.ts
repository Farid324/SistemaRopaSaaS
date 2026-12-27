// backend/src/routes/superadmin.routes.ts

import { Router } from 'express';
import { superAdminController } from '../controllers/superadmin.controller';

const router = Router();

router.get('/resumen', superAdminController.resumen);

router.get('/empresas', superAdminController.empresas);
router.put('/empresas/:id/estado', superAdminController.cambiarEstadoEmpresa);
router.put('/empresas/:id/plan', superAdminController.cambiarPlan);
router.post('/empresas/:id/baja', superAdminController.darDeBaja);

router.get('/empresas/:id/pagos', superAdminController.pagos);
router.post('/empresas/:id/pagos', superAdminController.registrarPago);
router.put('/empresas/:id/vence', superAdminController.fijarVencimiento);
router.post('/empresas/:id/no-llego', superAdminController.noLlego);
router.put('/empresas/:id/gratis', superAdminController.darGratis);
router.delete('/empresas/:id/gratis', superAdminController.quitarGratis);
router.post('/empresas/:id/clave', superAdminController.otraClave);
router.delete('/pagos/:id', superAdminController.anularPago);

router.get('/regalo', superAdminController.quienEs);
router.post('/regalo', superAdminController.regalar);

router.get('/usuarios', superAdminController.usuarios);
router.put('/usuarios/:id/estado', superAdminController.cambiarEstadoUsuario);
router.delete('/usuarios/:id', superAdminController.eliminarCuenta);

router.get('/planes', superAdminController.planes);
router.put('/planes/:id', superAdminController.actualizarPlan);
router.put('/ajustes', superAdminController.guardarAjustes);

export default router;
