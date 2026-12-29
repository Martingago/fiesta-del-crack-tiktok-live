// Catálogo y descarga de lo que la app necesita: el modelo de IA y las voces.
// Se guarda en la carpeta de datos: models/ y voices/.
import { createWriteStream } from 'node:fs';
import { mkdir, rm, readdir, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { isVoiceInstalled } from './tts-local.js';

export const MODELS = {
  recomendado: {
    name: 'Qwen3 4B Instruct (recomendado)',
    uri: 'hf:lmstudio-community/Qwen3-4B-Instruct-2507-GGUF:Q4_K_M',
    size: '2,5 GB',
    hint: 'Buen humor y buen español. Va bien con tarjeta gráfica o un procesador moderno.',
  },
  rapido: {
    name: 'Qwen3 1.7B (PC modestos)',
    uri: 'hf:lmstudio-community/Qwen3-1.7B-GGUF:Q4_K_M',
    size: '1,1 GB',
    hint: 'Más rápido y ligero, con frases algo más simples.',
  },
};

const SHERPA = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models';
// Voces Piper convertidas por sherpa-onnx. speakers: hablantes dentro del mismo modelo (names: cómo se llaman en Ajustes)
export const VOICES = [
  { id: 'es_ES-davefx-medium', lang: 'es', name: 'David (España)', speakers: 1, size: '60 MB' },
  { id: 'es_ES-sharvard-medium', lang: 'es', name: 'Sharvard (España, hombre y mujer)', speakers: 2, names: ['Hombre', 'Mujer'], size: '75 MB' },
  { id: 'es_MX-ald-medium', lang: 'es', name: 'Ald (México)', speakers: 1, size: '60 MB' },
  { id: 'es_MX-claude-high', lang: 'es', name: 'Claude (México)', speakers: 1, size: '65 MB' },
  { id: 'es_ES-carlfm-x_low', lang: 'es', name: 'Carlos (España, más robótica)', speakers: 1, size: '25 MB' },
  { id: 'en_US-ryan-medium', lang: 'en', name: 'Ryan (EE. UU., hombre)', speakers: 1, size: '65 MB' },
  { id: 'en_US-lessac-medium', lang: 'en', name: 'Lessac (EE. UU., mujer)', speakers: 1, size: '65 MB' },
  { id: 'en_GB-alan-medium', lang: 'en', name: 'Alan (Reino Unido, hombre)', speakers: 1, size: '65 MB' },
  { id: 'en_US-ljspeech-medium', lang: 'en', name: 'LJ (EE. UU., mujer)', speakers: 1, size: '65 MB' },
  { id: 'en_US-norman-medium', lang: 'en', name: 'Norman (EE. UU., hombre)', speakers: 1, size: '65 MB' },
  { id: 'fr_FR-upmc-medium', lang: 'fr', name: 'UPMC (Francia, mujer y hombre)', speakers: 2, names: ['Mujer (Jessica)', 'Hombre (Pierre)'], size: '80 MB' },
  { id: 'fr_FR-siwis-medium', lang: 'fr', name: 'Siwis (Francia, mujer)', speakers: 1, size: '65 MB' },
  { id: 'de_DE-thorsten-medium', lang: 'de', name: 'Thorsten (Alemania, hombre)', speakers: 1, size: '65 MB' },
  { id: 'de_DE-thorsten_emotional-medium', lang: 'de', name: 'Thorsten emociones (8 estados de ánimo)', speakers: 8,
    names: ['Divertido', 'Enfadado', 'Asqueado', 'Achispado', 'Neutro', 'Dormido', 'Sorprendido', 'Susurro'], size: '80 MB' },
  { id: 'de_DE-kerstin-low', lang: 'de', name: 'Kerstin (Alemania, mujer)', speakers: 1, size: '30 MB' },
  { id: 'de_DE-karlsson-low', lang: 'de', name: 'Karlsson (Alemania, hombre)', speakers: 1, size: '30 MB' },
  { id: 'de_DE-ramona-low', lang: 'de', name: 'Ramona (Alemania, mujer)', speakers: 1, size: '30 MB' },
].map((v) => ({ ...v, url: `${SHERPA}/vits-piper-${v.id}.tar.bz2` }));

// Lo que descarga el botón «Descargar todo lo recomendado» para cada idioma
export const RECOMMENDED = {
  es: ['es_ES-davefx-medium', 'es_ES-sharvard-medium', 'es_MX-ald-medium', 'es_MX-claude-high'],
  en: ['en_US-ryan-medium', 'en_US-lessac-medium', 'en_GB-alan-medium', 'en_US-ljspeech-medium'],
  fr: ['fr_FR-upmc-medium', 'fr_FR-siwis-medium'],
  de: ['de_DE-thorsten-medium', 'de_DE-thorsten_emotional-medium', 'de_DE-kerstin-low', 'de_DE-karlsson-low'],
};
export const RECOMMENDED_VOICES = RECOMMENDED.es;

export function createAssets({ dataDir, onProgress = () => {} }) {
  const modelsDir = path.join(dataDir, 'models');
  const voicesDir = path.join(dataDir, 'voices');
  const jobs = new Map(); // id -> { pct, state, detail }

  const report = (kind, id, patch) => {
    const job = { kind, id, ...jobs.get(`${kind}:${id}`), ...patch };
    jobs.set(`${kind}:${id}`, job);
    onProgress(job);
  };

  async function findModelFile(uri) {
    // node-llama-cpp guarda el .gguf con un nombre derivado de la URI: buscamos cualquiera que encaje
    try {
      const files = (await readdir(modelsDir)).filter((f) => f.endsWith('.gguf') && !f.endsWith('.ipull'));
      const quant = (uri.split(':').pop() || '').toLowerCase();
      const repo = (uri.replace(/^hf:/, '').split(':')[0].split('/')[1] || '').toLowerCase().replace(/-gguf$/, '');
      const match = files.find((f) => f.toLowerCase().includes(repo.split('-').slice(0, 2).join('-')) && f.toLowerCase().includes(quant))
        ?? files.find((f) => f.toLowerCase().includes(quant));
      return match ? path.join(modelsDir, match) : null;
    } catch {
      return null;
    }
  }

  return {
    modelsDir,
    voicesDir,
    jobs: () => [...jobs.values()],

    modelUri(cfgAi) {
      return cfgAi.model === 'personalizado' ? cfgAi.customModel : MODELS[cfgAi.model]?.uri ?? MODELS.recomendado.uri;
    },

    // Ruta del .gguf ya descargado (o la ruta local si el usuario puso un archivo)
    async modelPath(uri, known) {
      if (!uri) return null;
      if (/\.gguf$/i.test(uri) && !/^(hf:|https?:)/i.test(uri)) return uri;
      if (known) {
        try {
          await stat(known);
          return known;
        } catch {}
      }
      return findModelFile(uri);
    },

    async downloadModel(key, uri) {
      if (jobs.get(`model:${key}`)?.state === 'descargando') return null;
      report('model', key, { state: 'descargando', pct: 0, detail: 'Preparando descarga…' });
      try {
        await mkdir(modelsDir, { recursive: true });
        const { createModelDownloader } = await import('node-llama-cpp');
        const downloader = await createModelDownloader({
          modelUri: uri,
          dirPath: modelsDir,
          onProgress: ({ totalSize, downloadedSize }) => {
            const pct = totalSize ? Math.floor((downloadedSize / totalSize) * 100) : 0;
            if (pct !== jobs.get(`model:${key}`)?.pct) {
              report('model', key, { pct, detail: `${(downloadedSize / 1e9).toFixed(2)} de ${(totalSize / 1e9).toFixed(2)} GB` });
            }
          },
        });
        const file = await downloader.download();
        report('model', key, { state: 'listo', pct: 100, detail: 'Descargado', path: file });
        return file;
      } catch (err) {
        report('model', key, { state: 'error', detail: err.message });
        return null;
      }
    },

    // Voces descargadas (de un idioma, si se indica)
    installedVoices(lang = null) {
      return VOICES.filter((v) => (!lang || v.lang === lang)).filter((v) => {
        try {
          return isVoiceInstalled(voicesDir, v.id);
        } catch {
          return false;
        }
      });
    },

    async downloadVoice(id) {
      const voice = VOICES.find((v) => v.id === id);
      if (!voice || jobs.get(`voice:${id}`)?.state === 'descargando') return false;
      const archive = path.join(voicesDir, `${id}.tar.bz2`);
      report('voice', id, { state: 'descargando', pct: 0, detail: 'Descargando…' });
      try {
        await mkdir(voicesDir, { recursive: true });
        const res = await fetch(voice.url);
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const total = Number(res.headers.get('content-length')) || 0;
        let done = 0, lastPct = -1;
        const counter = new TransformStream({
          transform(chunk, ctrl) {
            done += chunk.byteLength;
            const pct = total ? Math.floor((done / total) * 95) : 0;
            if (pct !== lastPct) {
              lastPct = pct;
              report('voice', id, { pct, detail: `${(done / 1e6).toFixed(0)} MB` });
            }
            ctrl.enqueue(chunk);
          },
        });
        await pipeline(Readable.fromWeb(res.body.pipeThrough(counter)), createWriteStream(archive));
        report('voice', id, { pct: 96, detail: 'Descomprimiendo…' });
        // Windows 10 y 11 traen tar.exe, que sabe abrir .tar.bz2
        await new Promise((resolve, reject) => {
          const p = spawn('tar', ['-xjf', archive, '-C', voicesDir], { windowsHide: true });
          let err = '';
          p.stderr.on('data', (d) => { err += d; });
          p.on('error', reject);
          p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(err || `tar terminó con código ${code}`))));
        });
        await rm(archive, { force: true });
        if (!isVoiceInstalled(voicesDir, id)) throw new Error('el archivo descargado no contiene la voz');
        report('voice', id, { state: 'listo', pct: 100, detail: 'Instalada' });
        return true;
      } catch (err) {
        await rm(archive, { force: true }).catch(() => {});
        report('voice', id, { state: 'error', detail: err.message });
        return false;
      }
    },

    async deleteVoice(id) {
      if (!VOICES.some((v) => v.id === id)) return false;
      await rm(path.join(voicesDir, `vits-piper-${id}`), { recursive: true, force: true });
      jobs.delete(`voice:${id}`);
      return true;
    },
  };
}
