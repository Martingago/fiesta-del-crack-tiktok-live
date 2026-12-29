// La voz del guardia. Motores:
//   piper      -> servidor HTTP de Piper (piper-tts 1.3+): POST /synthesize {text} y devuelve WAV
//   openai     -> cualquier servidor compatible con /v1/audio/speech (Kokoro-FastAPI, etc.)
//   integrada  -> voces de Piper dentro de la propia app (sherpa-onnx-node), sin programas aparte
//   navegador  -> no genera nada aquí; la pantalla usa la voz del navegador
// Si el motor falla, se devuelve null y la pantalla usa la voz del navegador.

export function wavSeconds(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return null;
  const byteRate = buf.readUInt32LE(28);
  let i = 12;
  while (i + 8 <= buf.length) {
    const id = buf.toString('ascii', i, i + 4), size = buf.readUInt32LE(i + 4);
    if (id === 'data') return Math.min(size, buf.length - i - 8) / byteRate;
    i += 8 + size + (size % 2);
  }
  return null;
}

function endpoint(engine, url) {
  const base = url.replace(/\/+$/, '');
  if (engine === 'openai') return /\/v1\/audio\/speech$/.test(base) ? base : `${base}/v1/audio/speech`;
  // Piper: si la URL no trae ruta, la síntesis está en /synthesize (en / hay una web de pruebas)
  return new URL(base).pathname === '/' ? `${base}/synthesize` : base;
}

export function createTts({ engine = 'piper', url, voice, speaker, model, speed = 1, local = null, timeoutMs = 15000, fetchFn = fetch, log = true }) {
  let warned = false;
  // opts sobrescribe voz, hablante y velocidad (para las voces de los candidatos)
  async function synth(text, opts = {}) {
    if (engine === 'navegador') return null;
    const v = opts.voice || voice, sp = opts.speaker ?? speaker, sd = (opts.speed || 1) * speed;
    if (engine === 'integrada') {
      const t0 = performance.now();
      try {
        const buf = await local.synth(text, { voice: v, speaker: sp, speed: sd });
        const ms = performance.now() - t0, seconds = wavSeconds(buf);
        if (log) console.log(`[voz] ${(ms / 1000).toFixed(2)} s para ${seconds?.toFixed(1) ?? '?'} s de audio (${v}${sp ? '#' + sp : ''})`);
        warned = false;
        return { audio: `data:audio/wav;base64,${buf.toString('base64')}`, ms, seconds };
      } catch (err) {
        speak.lastError = err.message;
        if (!warned) console.warn(`[voz] voz integrada no disponible (${err.message}); uso la voz del navegador`);
        warned = true;
        return null;
      }
    }
    if (!url) return null;
    const openai = engine === 'openai';
    const t0 = performance.now();
    try {
      const body = openai
        ? { model: model || 'kokoro', input: text, voice: v || 'em_alex', response_format: 'wav', speed: sd }
        : {
          text,
          ...(v && { voice: v }),
          ...(sp !== undefined && sp !== null && sp !== '' && (/^\d+$/.test(sp) ? { speaker_id: Number(sp) } : { speaker: sp })),
          ...(sd !== 1 && { length_scale: Number((1 / sd).toFixed(3)) }),
          ...(opts.noise && { noise_scale: opts.noise }),
        };
      const res = await fetchFn(endpoint(engine, url), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      speak.lastError = null;
      const buf = Buffer.from(await res.arrayBuffer());
      const ms = performance.now() - t0, seconds = wavSeconds(buf);
      const who = opts.voice || opts.speaker ? ` (${opts.voice || v || ''}${sp ? '#' + sp : ''})` : '';
      if (log) console.log(`[voz] ${(ms / 1000).toFixed(2)} s para ${seconds?.toFixed(1) ?? '?'} s de audio${who}`);
      warned = false;
      return { audio: `data:audio/wav;base64,${buf.toString('base64')}`, ms, seconds };
    } catch (err) {
      speak.lastError = `${engine} no responde en ${url}: ${err.message}`;
      if (!warned) console.warn(`[voz] ${engine} no responde en ${url} (${err.message}); uso la voz del navegador`);
      warned = true;
      return null;
    }
  }
  const speak = async (text, opts) => (await synth(text, opts))?.audio ?? null;
  speak.synth = synth;
  speak.lastError = null;
  speak.info = { engine, url: url && engine !== 'integrada' && engine !== 'navegador' ? endpoint(engine, url) : null, voice: voice || null, speaker: speaker ?? null };
  return speak;
}
