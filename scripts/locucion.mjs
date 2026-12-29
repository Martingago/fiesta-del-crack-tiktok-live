// Genera la voz en off de los vídeos promocionales con las voces de la app.
// Uso:  node scripts/locucion.mjs            (las voces deben estar descargadas en Ajustes)
//       node scripts/locucion.mjs v2 v3      (solo las frases de esos vídeos)
// Crea promo/locucion/<frase>.wav y promo/locucion/duraciones.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

  // Vídeo 2 (17 s): «¿Cómo se entra?»
  ['v2-01', NARRADOR, '¿Cómo se entra a la fiesta del Crack?'],
  ['v2-02', NARRADOR, 'Paso uno: comentas qué aportas.'],
  ['v2-03', NARRADOR, 'Paso dos: el Toni lo lee y decide.'],
  ['v2-04', TONI, '¿Porfa? Fuera.'],
  ['v2-05', TONI, 'Bola de discoteca. Pasa.'],
  ['v2-06', NARRADOR, 'Si entras, a la pista.'],
  ['v2-07', NARRADOR, 'Si no... al contenedor.'],
  ['v2-08', NARRADOR, '¡Entra al directo y prueba suerte!'],

  // Vídeo 3 (22 s): «Excusas que no funcionan con el Toni»
  ['v3-01', NARRADOR, 'Excusas que no funcionan con el Toni.'],
  ['v3-02', NARRADOR, 'Tres: soy el primo del cumpleañero.'],
  ['v3-03', TONI, 'Ya han entrado catorce primos.'],
  ['v3-04', NARRADOR, 'Dos: es que conozco al DJ.'],
  ['v3-05', TONI, 'Él a ti no.'],
  ['v3-06', NARRADOR, 'Uno: porfa, porfa, porfa.'],
  ['v3-07', TONI, 'Tres porfas. Cero argumentos.'],
  ['v3-08', NARRADOR, 'Lo que sí funciona: trompos con un carrito del súper.'],
  ['v3-09', TONI, 'Por fin alguien con estudios. Pasa.'],
  ['v3-10', NARRADOR, '¿Y tú qué aportas? ¡Compruébalo en el directo!'],
];
const only = process.argv.slice(2);
const wanted = only.length ? LINES.filter(([id]) => only.some((v) => id.startsWith(`${v}-`))) : LINES;

const tts = createLocalTts({ voicesDir });
await mkdir(outDir, { recursive: true });
const durations = {};
for (const [id, v, text] of wanted) {
  if (!isVoiceInstalled(voicesDir, v.voice)) {
    console.error(`Falta la voz ${v.voice}: descárgala en Ajustes de la app.`);
    process.exit(1);
  }
  const wav = await tts.synth(text, v);
  await writeFile(path.join(outDir, `${id}.wav`), wav);
  durations[id] = Number(wavSeconds(wav).toFixed(2));
  console.log(`${id}  ${durations[id]} s  ${text}`);
}
let previous = {};
try { previous = JSON.parse(await readFile(path.join(outDir, 'duraciones.json'), 'utf8')); } catch {}
await writeFile(path.join(outDir, 'duraciones.json'), JSON.stringify({ ...previous, ...durations }, null, 2));
console.log(`\nListo: ${outDir}`);
