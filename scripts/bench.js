// Mide en tu PC lo que tarda la IA en decidir y la voz en hablar.
// Uso:  npm run bench          (lee la configuración de .env si existe)
import { createJudge } from '../src/judge.js';
import { createTts } from '../src/tts.js';

try {
  process.loadEnvFile();
} catch {}

const env = process.env;
const OLLAMA = env.OLLAMA_URL || 'http://127.0.0.1:11434';
const MODEL = env.OLLAMA_MODEL || 'qwen3.5:4b';
const ENGINE = env.TTS_ENGINE || 'piper';
const SAMPLES = [
  { name: 'Lucía', comment: 'Yo traigo el hielo y una piñata con forma de mi ex' },
  { name: 'Marcos_92', comment: 'Pongo la música: reguetón de los 2000 en bucle' },
  { name: 'DonPepe', comment: 'Sé hacer trompos con un carrito del Mercadona' },
  { name: 'Nerea', comment: 'Quiero entrar porfa' },
  { name: 'Iker', comment: 'Traigo 40 kilos de croquetas de mi abuela' },
];
const s = (ms) => `${(ms / 1000).toFixed(2)} s`;
const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;

console.log(`\nIA: ${MODEL} en ${OLLAMA}`);
const judge = createJudge({ url: OLLAMA, model: MODEL, timeoutMs: 120000 });

console.log('Cargando el modelo en memoria (la primera vez tarda más)...');
const warm = await judge(SAMPLES[0]);
if (warm.fallback) {
  console.error(`\nOllama no ha respondido. Comprueba que está abierto y que el modelo existe:  ollama pull ${MODEL}`);
  process.exit(1);
}
console.log(`  primera respuesta: ${s(warm.stats.ms)} (de ellos ${s(warm.stats.loadMs)} cargando el modelo)`);

try {
  const ps = await (await fetch(`${OLLAMA}/api/ps`)).json();
  const m = ps.models?.find((x) => x.name.startsWith(MODEL)) ?? ps.models?.[0];
  if (m?.size) {
    const gpu = Math.round((m.size_vram / m.size) * 100);
    console.log(`  memoria: ${(m.size / 1e9).toFixed(1)} GB, ${gpu}% en GPU${gpu < 100 ? '  <- parte va por CPU y será más lento' : ''}`);
  }
} catch {}

console.log('\nVeredictos (modelo ya cargado):');
const results = [];
for (const sample of SAMPLES) {
  const v = await judge(sample);
  if (v.fallback) continue;
  results.push(v);
}
console.log(`\n  media: ${s(avg(results.map((v) => v.stats.ms)))} por veredicto, ${avg(results.map((v) => v.stats.tokPerSec || 0)).toFixed(0)} tokens/s`);

console.log(`\nVoz: ${ENGINE}`);
const tts = createTts({
  engine: ENGINE,
  url: env.TTS_URL || env.PIPER_URL || (ENGINE === 'openai' ? 'http://127.0.0.1:8880' : 'http://127.0.0.1:5001'),
  voice: env.TTS_VOICE,
  speaker: env.TTS_SPEAKER,
  model: env.TTS_MODEL,
  speed: Number(env.TTS_SPEED) || 1,
  timeoutMs: 60000,
});
const voiceTimes = [];
if (ENGINE === 'navegador') {
  console.log('  La voz la genera el navegador al momento. Pruébala en http://localhost:3000/voces.html');
} else {
  for (const text of ['Calentando la voz.', ...results.map((v) => v.motivo)]) {
    const r = await tts.synth(text);
    if (!r) break;
    if (text !== 'Calentando la voz.') voiceTimes.push(r);
  }
  if (!voiceTimes.length) console.log('  Sin servidor de voz: el juego usará la voz del navegador.');
}

const ai = avg(results.map((v) => v.stats.ms));
const voice = voiceTimes.length ? avg(voiceTimes.map((r) => r.ms)) : 0;
console.log('\nResumen');
console.log(`  IA:  ${s(ai)} por persona`);
if (voiceTimes.length) {
  const rtf = avg(voiceTimes.map((r) => r.ms / 1000 / (r.seconds || 1)));
  console.log(`  Voz: ${s(voice)} por frase (${(1 / rtf).toFixed(1)}x más rápido que hablar)`);
}
// Cada turno en pantalla dura unos 8-10 s y el siguiente se prepara mientras tanto.
const total = ai + voice * 2;
console.log(`  Preparar un turno completo: ${s(total)}`);
console.log(total < 8000
  ? '  OK: va más rápido que las animaciones, no habrá esperas entre personas.'
  : '  Lento: habrá pausas entre personas. Prueba un modelo más pequeño o revisa que use la GPU.');
