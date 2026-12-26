// backend/src/routes/panel/suscripcion.routes.ts

import { Router } from 'express';
import { suscripcionController } from '../../controllers/panel/suscripcion.controller';
import { onlyOwners } from '../../shared/middlewares/roleMiddleware';

const router = Router();

router.use(onlyOwners);

router.get('/', suscripcionController.ver);
router.put('/plan', suscripcionController.elegirPlan);

export default router;
