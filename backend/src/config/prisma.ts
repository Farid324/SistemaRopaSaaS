// backend/src/config/prisma.ts

import './env';
import { PrismaClient } from '@prisma/client';

/** `busqueda` solo sirve para buscar: no sale en ninguna respuesta. */
export const prisma = new PrismaClient({ omit: { prenda: { busqueda: true } } });
