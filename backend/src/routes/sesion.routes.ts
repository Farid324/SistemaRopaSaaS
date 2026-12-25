// backend/src/routes/sesion.routes.ts

import { Router } from 'express';
import { sesionController } from '../controllers/sesion.controller';
import { authMiddleware } from '../shared/middlewares/authMiddleware';

const router = Router();

// Públicas
router.post('/entrar', sesionController.entrar);
router.get('/google', sesionController.clienteGoogle);
router.post('/google', sesionController.google);
router.post('/salir', sesionController.salir);
router.post('/registro', sesionController.registro);
router.post('/verificar', sesionController.verificar);
router.post('/reenviar-codigo', sesionController.reenviarCodigo);
router.post('/olvide', sesionController.olvide);
router.post('/verificar-pin', sesionController.verificarPin);
router.post('/restablecer', sesionController.restablecer);

// Con sesión
router.get('/', authMiddleware, sesionController.perfil);
router.post('/primer-ingreso', authMiddleware, sesionController.primerIngreso);
router.post('/contrasena', authMiddleware, sesionController.contrasena);
router.put('/perfil', authMiddleware, sesionController.actualizarPerfil);
router.put('/foto', authMiddleware, sesionController.foto);
router.post('/negocio', authMiddleware, sesionController.crearNegocio);

export default router;
