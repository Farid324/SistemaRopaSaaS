// backend/server.ts

import { env } from './src/config/env';
import { crearApp } from './src/app';
import { revisarVencimientos } from './src/services/avisos.service';

const HORA = 60 * 60 * 1000;

crearApp().listen(env.puerto, (error?: Error) => {
  if (error) {
    console.error(`No se pudo abrir el puerto ${env.puerto}:`, error.message);
    process.exit(1);
  }
  console.log(`API lista en http://localhost:${env.puerto}`);

  const avisar = () => revisarVencimientos().catch((e) => console.error('Avisos de vencimiento:', e));
  void avisar();
  setInterval(avisar, HORA);
});
