// Genera la voz en off de los vídeos promocionales con las voces de la app.
// Uso:  node scripts/locucion.mjs            (las voces deben estar descargadas en Ajustes)
// Crea promo/locucion/<frase>.wav y promo/locucion/duraciones.json
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createLocalTts, isVoiceInstalled } from '../src/tts-local.js';
import { wavSeconds } from '../src/tts.js';

const voicesDir = process.env.VOICES_DIR || path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'La fiesta del Crack', 'voices');
const outDir = path.join(process.cwd(), 'promo', 'locucion');

const NARRADOR = { voice: 'es_ES-davefx-medium', speaker: 0, speed: 1.12 };
const TONI = { voice: 'es_ES-sharvard-medium', speaker: 0, speed: 0.92 };

// Vídeo 1 (15 s). El texto se ajusta a lo que sale en pantalla.
const LINES = [
  ['v1-01', NARRADOR, 'Última hora: esta noche es el cumple del Crack.'],
  ['v1-02', NARRADOR, 'Hay piscina... ¡con un tigre!'],
  ['v1-03', NARRADOR, 'Un DJ alienígena, que pincha mejor que tu primo.'],
  ['v1-04', NARRADOR, 'Y un coche haciendo trompos en el jardín.'],
  ['v1-05', NARRADOR, 'Pero en la puerta está el Toni.'],
  ['v1-06', TONI, '¿Soso? Al contenedor.'],
  ['v1-07', TONI, '¡Pasa!'],
  ['v1-08', NARRADOR, '¡Entra al directo y comenta qué aportas!'],
];

const tts = createLocalTts({ voicesDir });
await mkdir(outDir, { recursive: true });
const durations = {};
for (const [id, v, text] of LINES) {
  if (!isVoiceInstalled(voicesDir, v.voice)) {
    console.error(`Falta la voz ${v.voice}: descárgala en Ajustes de la app.`);
    process.exit(1);
  }
  const wav = await tts.synth(text, v);
  await writeFile(path.join(outDir, `${id}.wav`), wav);
  durations[id] = Number(wavSeconds(wav).toFixed(2));
  console.log(`${id}  ${durations[id]} s  ${text}`);
}
await writeFile(path.join(outDir, 'duraciones.json'), JSON.stringify(durations, null, 2));
console.log(`\nListo: ${outDir}`);
