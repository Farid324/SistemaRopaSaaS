// backend/src/routes/panel/dashboard.routes.ts

import { Router } from 'express';
import { dashboardController } from '../../controllers/panel/dashboard.controller';

const router = Router();

router.get('/resumen', dashboardController.resumen);
router.get('/series', dashboardController.series);
router.get('/reporte', dashboardController.reporte);

export default router;
