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

export function createLocalTts({ voicesDir }) {
  let sherpa = null;
  const engines = new Map();

  function engine(id) {
    if (engines.has(id)) return engines.get(id);
    sherpa ??= require('sherpa-onnx-node');
    const dir = voiceDir(voicesDir, id);
    const model = readdirSync(dir).find((f) => f.endsWith('.onnx'));
    if (!model) throw new Error(`La voz ${id} no está descargada`);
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
      const sid = Number(speaker) || 0;
      // Se pasan ambos formatos: las versiones nuevas leen generationConfig, las antiguas sid/speed
      const req = { text, sid, speed, generationConfig: { sid, speed } };
      const audio = tts.generateAsync ? await tts.generateAsync(req) : tts.generate(req);
      return toWav(audio.samples, audio.sampleRate);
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
