// backend/src/app.ts

import cors from 'cors';
import express from 'express';
import { env } from './config/env';
import routes from './routes';
import { manejarErrores, rutaNoEncontrada } from './shared/errores';

export function crearApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy); // la web (Next.js) reenvía aquí las peticiones del navegador
  if (env.corsOrigenes.length) app.use(cors({ origin: env.corsOrigenes, credentials: true }));
  app.use(express.json({ limit: '8mb' })); // las fotos llegan comprimidas dentro del JSON

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });
  app.use('/api', routes);

  app.use(rutaNoEncontrada);
  app.use(manejarErrores);
  return app;
}
