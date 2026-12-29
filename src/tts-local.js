// Voz integrada en la app con sherpa-onnx-node: lee voces de Piper sin Python.
// Cada voz es una carpeta descargada (vits-piper-<id>) con el .onnx, tokens.txt y espeak-ng-data.
import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);

export function voiceDir(voicesDir, id) {
  return path.join(voicesDir, `vits-piper-${id}`);
}

export function isVoiceInstalled(voicesDir, id) {
  const dir = voiceDir(voicesDir, id);
  return existsSync(path.join(dir, 'tokens.txt')) && readdirSync(dir).some((f) => f.endsWith('.onnx'));
}

// Muestras float [-1, 1] -> WAV PCM de 16 bits
export function toWav(samples, sampleRate) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  return buf;
}

// Carga la librería; si falla, intenta cargar el binario directamente para saber el motivo real
// (sherpa-onnx-node solo dice "Could not find" y oculta el error de Windows).
function loadSherpa() {
  try {
    return require('sherpa-onnx-node');
  } catch (err) {
    let detail = '';
    try {
      require(`sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}/sherpa-onnx.node`);
    } catch (inner) {
      detail = inner.message;
    }
    throw new Error(`No se pudo cargar la librería de voz. ${detail || err.message.split('\n')[0]}`);
  }
}

export function createLocalTts({ voicesDir }) {
  let sherpa = null;
  const engines = new Map();

  function engine(id) {
    if (engines.has(id)) return engines.get(id);
    sherpa ??= loadSherpa();
    const dir = voiceDir(voicesDir, id);
    const model = readdirSync(dir).find((f) => f.endsWith('.onnx'));
    if (!model) throw new Error(`La voz ${id} no está descargada`);
    if (!id) throw new Error('No hay ninguna voz elegida o descargada');
    const tts = new sherpa.OfflineTts({
      model: {
        vits: { model: path.join(dir, model), tokens: path.join(dir, 'tokens.txt'), dataDir: path.join(dir, 'espeak-ng-data') },
        numThreads: 2,
        provider: 'cpu',
        debug: false,
      },
      maxNumSentences: 1,
    });
    engines.set(id, tts);
    return tts;
  }

  return {
    // Devuelve un WAV (Buffer)
    async synth(text, { voice, speaker = 0, speed = 1 }) {
      const tts = engine(voice);
      const sid = Math.min(Number(speaker) || 0, Math.max(0, (tts.numSpeakers || 1) - 1));
      // enableExternalBuffer: false -> el audio se copia a memoria normal. Electron no admite
      // "external buffers" (memoria que pertenece a la librería) y sin esto falla con
      // "External buffers are not allowed" / "TTS settlement failed".
      const base = { text, sid, speed, enableExternalBuffer: false };
      // Varias formas de pedir el audio, de la más moderna a la más simple: si una falla, se prueba la siguiente
      const attempts = [
        ['async', () => tts.generateAsync({ ...base, onProgress: () => 1 })],
        ['async+config', () => tts.generateAsync({ text, enableExternalBuffer: false, generationConfig: { sid, speed }, onProgress: () => 1 })],
        ['sync', () => tts.generate(base)],
      ];
      const errors = [];
      for (const [name, run] of attempts) {
        try {
          const audio = await run();
          if (audio?.samples?.length) return toWav(audio.samples, audio.sampleRate);
          errors.push(`${name}: audio vacío`);
        } catch (err) {
          errors.push(`${name}: ${err.message}`);
        }
      }
      throw new Error(`No se pudo generar la voz ${voice} (${errors.join(' | ')})`);
    },
    numSpeakers(voice) {
      try {
        return engine(voice).numSpeakers ?? 1;
      } catch {
        return 1;
      }
    },
    forget(id) {
      engines.delete(id);
    },
  };
}
