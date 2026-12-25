// backend/src/config/prisma.ts

import './env';
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
