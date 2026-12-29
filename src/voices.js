// Voces de los candidatos: cada persona de la cola recibe una voz al azar,
// distinta de la del guardia, con su propia velocidad.
//   Piper:  usa todas las voces descargadas en la carpeta del servidor (y todos sus hablantes)
//   Kokoro: usa las voces en español del servidor (ef_*, em_*)
//   TTS_CANDIDATE_VOICES=voz1,voz2#1,... fija la lista a mano (#n = hablante de Piper)

const rand = (a, b) => a + Math.random() * (b - a);

export function parseVoiceList(text) {
  return String(text || '').split(',').map((s) => s.trim()).filter(Boolean).map((item) => {
    const [voice, speaker] = item.split('#');
    return { voice, ...(speaker !== undefined && { speaker }) };
  });
}

async function discover({ engine, url, fetchFn, listLocal, lang }) {
  if (engine === 'integrada') {
    const list = [];
    for (const v of listLocal?.() ?? []) {
      for (let sp = 0; sp < (v.speakers || 1); sp++) list.push({ voice: v.id, ...(v.speakers > 1 && { speaker: String(sp) }) });
    }
    return { list, defaultVoice: null };
  }
  const base = url.replace(/\/+$/, '').replace(/\/(synthesize|v1\/audio\/speech)$/, '');
  if (engine === 'piper') {
    const [voices, info] = await Promise.all([
      fetchFn(`${base}/voices`).then((r) => r.json()),
      fetchFn(`${base}/info`).then((r) => r.json()).catch(() => null),
    ]);
    const list = [];
    for (const [voice, config] of Object.entries(voices)) {
      if (!voice.startsWith(lang?.voicePrefix ?? 'es_')) continue;
      const map = config.speaker_id_map || {};
      const speakers = Object.values(map).length ? Object.values(map) : (config.num_speakers > 1 ? [...Array(config.num_speakers).keys()] : [null]);
      for (const id of speakers.slice(0, 6)) list.push({ voice, ...(id !== null && { speaker: String(id) }) });
    }
    return { list, defaultVoice: info?.voice?.name ?? null };
  }
  if (engine === 'openai') {
    const data = await fetchFn(`${base}/v1/audio/voices`).then((r) => r.json());
    const names = (data.voices || []).map((v) => (typeof v === 'string' ? v : v.id || v.name));
    const re = lang ? lang.kokoro : /^e[fm]_/;
    return { list: re ? names.filter((n) => re.test(n)).map((voice) => ({ voice })) : [], defaultVoice: null };
  }
  return { list: [], defaultVoice: null };
}

export function createVoicePool({ engine, url, guardVoice, guardSpeaker, manual, listLocal, lang = null, fetchFn = fetch, refreshMs = 60000 }) {
  let pool = [];
  let loadedAt = 0;
  let warned = false;

  async function refresh() {
    loadedAt = Date.now();
    let list = Array.isArray(manual) ? manual.map((v) => ({ voice: v })) : parseVoiceList(manual);
    let defaultVoice = null;
    if (!list.length && engine !== 'navegador') {
      try {
        ({ list, defaultVoice } = await discover({ engine, url, fetchFn, listLocal, lang }));
      } catch {
        list = [];
      }
    }
    const gVoice = guardVoice || defaultVoice || (engine === 'openai' ? 'em_alex' : null);
    const gSpeaker = guardSpeaker != null ? String(guardSpeaker) : (engine === 'piper' || engine === 'integrada' ? '0' : undefined);
    const others = list.filter((v) => !(v.voice === gVoice && (v.speaker ?? '0') === (gSpeaker ?? '0')));
    pool = others;
    if (engine !== 'navegador' && pool.length < 3 && !warned) {
      warned = true;
      console.warn(`[voz] Solo hay ${pool.length} voz/voces para los candidatos además del portero. Descarga más voces para que suenen distintos.`);
    }
    if (pool.length) console.log(`[voz] voces de candidatos: ${pool.map((v) => v.voice + (v.speaker ? '#' + v.speaker : '')).join(', ')}`);
  }

  return {
    refresh,
    get size() { return pool.length; },
    async pick() {
      if (Date.now() - loadedAt > refreshMs) await refresh();
      const base = pool.length ? pool[Math.floor(Math.random() * pool.length)] : { voice: guardVoice, speaker: guardSpeaker };
      // Variación de velocidad para que ni dos personas con la misma voz suenen igual
      return { ...base, speed: Number(rand(0.85, 1.2).toFixed(2)), noise: Number(rand(0.45, 0.85).toFixed(2)) };
    },
  };
}
