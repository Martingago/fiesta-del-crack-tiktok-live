// Modo desarrollo (sin la app de escritorio): node server.js [--demo]
// La configuración se guarda en ./datos/config.json y se edita en http://localhost:3000/ajustes.html
import path from 'node:path';
import { startApp } from './src/app.js';

const app = await startApp({
  dataDir: process.env.DATA_DIR || path.join(process.cwd(), 'datos'),
  port: Number(process.env.PORT) || 3000,
  demo: process.argv.includes('--demo'),
});
console.log(`Pantalla del directo:  ${app.url}`);
console.log(`Panel del presentador: ${app.url}/control.html`);
console.log(`Ajustes:               ${app.url}/ajustes.html`);
