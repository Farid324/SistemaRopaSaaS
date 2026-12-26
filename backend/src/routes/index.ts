// backend/src/routes/index.ts

import { Router } from 'express';
import { fotosController } from '../controllers/fotos.controller';
import { authMiddleware } from '../shared/middlewares/authMiddleware';
import { soloPersonal, superAdmin, tiendaAlDia } from '../shared/middlewares/roleMiddleware';
import cajaRoutes from './panel/caja.routes';
import dashboardRoutes from './panel/dashboard.routes';
import prendasRoutes from './panel/prendas.routes';
import sucursalesRoutes from './panel/sucursales.routes';
import suscripcionRoutes from './panel/suscripcion.routes';
import usuariosRoutes from './panel/usuarios.routes';
import ventasRoutes from './panel/ventas.routes';
import sesionRoutes from './sesion.routes';
import superAdminRoutes from './superadmin.routes';
import tiendaRoutes from './tienda.routes';

const router = Router();

// ════════════ Público ════════════
router.use('/sesion', sesionRoutes); // entrar, crear cuenta, crear negocio, recuperar contraseña
router.use('/tienda', tiendaRoutes); // catálogo y planes
router.get('/fotos/:id', fotosController.ver);

// ════════════ Panel de la tienda (dueños, administradores y empleados) ════════════
const panel = Router();
panel.use(authMiddleware, soloPersonal);
panel.use('/suscripcion', suscripcionRoutes); // antes del freno: en pausa es lo que hay que poder usar
panel.use(tiendaAlDia);
panel.use('/dashboard', dashboardRoutes);
panel.use('/prendas', prendasRoutes);
panel.use('/ventas', ventasRoutes);
panel.use('/caja', cajaRoutes);
panel.use('/usuarios', usuariosRoutes);
panel.use('/sucursales', sucursalesRoutes);
router.use('/panel', panel);

// ════════════ Super administrador ════════════
router.use('/superadmin', authMiddleware, superAdmin, superAdminRoutes);

export default router;
