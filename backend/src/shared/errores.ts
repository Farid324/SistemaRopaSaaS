// backend/src/shared/errores.ts

import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

/**
 * Error con mensaje pensado para la persona que usa el sistema.
 * Express 5 atrapa por su cuenta los errores de los controladores async: basta con lanzarlo.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export function rutaNoEncontrada(req: Request, res: Response) {
  res.status(404).json({ message: `No existe ${req.method} ${req.path}` });
}

// Express reconoce un manejador de errores por sus 4 parámetros.
export function manejarErrores(err: any, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ message: err.message, ...err.extra });
  }
  if (err instanceof ZodError) {
    const primero = err.issues[0];
    return res.status(400).json({ message: primero.message, campo: primero.path.join('.') });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'El archivo es demasiado grande' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'La petición no se entiende (JSON inválido)' });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'Ese dato ya está registrado' });
    if (err.code === 'P2025') return res.status(404).json({ message: 'No encontramos ese registro' });
    if (err.code === 'P2034') return res.status(409).json({ message: 'Otra persona estaba cambiando lo mismo en ese instante. Intenta de nuevo.' });
    if (err.code === 'P2003') return res.status(409).json({ message: 'No se puede: hay otros datos que dependen de este' });
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error('No hay conexión con la base de datos:', err.message);
    return res.status(503).json({ message: 'No hay conexión con la base de datos. Revisa que esté encendida.' });
  }

  console.error(`${req.method} ${req.path}:`, err);
  res.status(500).json({ message: 'Algo falló en el servidor. Intenta de nuevo.' });
}
