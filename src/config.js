// Configuración de la app: se guarda en config.json dentro de la carpeta de datos
// (en la app de escritorio, %APPDATA%\La fiesta del Crack). Se edita desde /ajustes.html.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';

export const DEFAULTS = {
  host: 'el Crack',          // anfitrión: el cumpleañero ("el Crack", "Marta")
  partyName: '',             // título de la fiesta; vacío = automático ("La fiesta del Crack")
  clubName: '',              // cartel de neón del club; vacío = automático ("CRACK CLUB")
  capacity: 100,
  filter: 'todo',            // todo | frases
  allowRepeat: false,        // true: cada persona puede volver a la cola cuando termine su turno
  launchOnLimit: true,       // si se pierde TikTok por el límite, llega la policía
  extraBlocked: '',          // palabras extra separadas por comas
  tiktok: { user: '', apiKey: '', roomId: '' },
  audio: { voice: 100, fx: 60, muted: false }, // volúmenes en % (se cambian desde el panel)
  bots: { enabled: false, perMinute: 10, mode: 'vacia', acceptRate: 30 }, // invitados de relleno (marcados con 🤖)
  vip: { enabled: true, minDiamonds: 1 },
  clips: { enabled: true }, // grabar los mejores momentos y montar el resumen de cada noche
  hype: { enabled: true, goal: 300, seconds: 60, speed: 1.3, boost: 30 }, // termómetro de likes y modo desmadre // quien regala: adelanta la cola y lleva corona (no compra la entrada)
  ai: {
    engine: 'integrada',     // integrada | ollama
    model: 'recomendado',    // clave del catálogo o "personalizado"
    customModel: '',         // hf:usuario/repo:Q4_K_M o ruta a un .gguf
    acceptRate: 40,          // % aproximado de aceptados
    tone: 'suave',           // suave (recomendado para TikTok) | picante
    ollamaUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'qwen3.5:4b',
  },
  voice: {
    engine: 'integrada',     // integrada | navegador | piper | openai
    guardVoice: 'es_ES-davefx-medium',
    guardSpeaker: 0,
    speed: 1,
    url: '',                 // para piper/openai externos
    externalVoice: '',
    candidateVoices: [],     // vacío = todas las instaladas menos la del portero
  },
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function merge(base, patch) {
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(patch || {})) {
    if (!(k in base)) continue; // ignora claves desconocidas
    out[k] = isObj(base[k]) ? merge(base[k], v) : v;
  }
  return out;
}

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const num = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

// Deja la configuración en valores válidos aunque venga de un formulario manipulado
export function sanitize(c) {
  const d = DEFAULTS;
  return {
    host: str(c.host, 40) || d.host,
    partyName: str(c.partyName, 50),
    clubName: str(c.clubName, 22),
    capacity: Math.round(num(c.capacity, 1, 1000, d.capacity)),
    filter: c.filter === 'frases' ? 'frases' : 'todo',
    allowRepeat: c.allowRepeat === true,
    launchOnLimit: c.launchOnLimit !== false,
    extraBlocked: str(c.extraBlocked, 2000),
    audio: {
      voice: Math.round(num(c.audio?.voice, 0, 100, d.audio.voice)),
      fx: Math.round(num(c.audio?.fx, 0, 100, d.audio.fx)),
      muted: c.audio?.muted === true,
    },
    clips: { enabled: c.clips?.enabled !== false },
    hype: {
      enabled: c.hype?.enabled !== false,
      goal: Math.round(num(c.hype?.goal, 10, 100000, d.hype.goal)),
      seconds: Math.round(num(c.hype?.seconds, 10, 600, d.hype.seconds)),
      speed: Math.round(num(c.hype?.speed, 1, 2, d.hype.speed) * 10) / 10,
      boost: Math.round(num(c.hype?.boost, 0, 60, d.hype.boost)),
    },
    vip: {
      enabled: c.vip?.enabled !== false,
      minDiamonds: Math.round(num(c.vip?.minDiamonds, 1, 100000, d.vip.minDiamonds)),
    },
    bots: {
      enabled: c.bots?.enabled === true,
      perMinute: Math.round(num(c.bots?.perMinute, 1, 30, d.bots.perMinute)),
      mode: c.bots?.mode === 'minimo' ? 'minimo' : 'vacia',
      acceptRate: Math.round(num(c.bots?.acceptRate, 0, 100, d.bots.acceptRate)),
    },
    tiktok: { user: str(c.tiktok?.user, 60).replace(/^@/, '').replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '').replace(/\/.*$/, ''), apiKey: str(c.tiktok?.apiKey, 200), roomId: str(c.tiktok?.roomId, 30).replace(/\D/g, '') },
    ai: {
      engine: c.ai?.engine === 'ollama' ? 'ollama' : 'integrada',
      model: str(c.ai?.model, 40) || d.ai.model,
      customModel: str(c.ai?.customModel, 500),
      acceptRate: Math.round(num(c.ai?.acceptRate, 5, 95, d.ai.acceptRate)),
      tone: c.ai?.tone === 'picante' ? 'picante' : 'suave',
      ollamaUrl: str(c.ai?.ollamaUrl, 200) || d.ai.ollamaUrl,
      ollamaModel: str(c.ai?.ollamaModel, 100) || d.ai.ollamaModel,
    },
    voice: {
      engine: ['integrada', 'navegador', 'piper', 'openai'].includes(c.voice?.engine) ? c.voice.engine : d.voice.engine,
      guardVoice: str(c.voice?.guardVoice, 100) || d.voice.guardVoice,
      guardSpeaker: Math.round(num(c.voice?.guardSpeaker, 0, 999, 0)),
      speed: num(c.voice?.speed, 0.5, 2, 1),
      url: str(c.voice?.url, 200),
      externalVoice: str(c.voice?.externalVoice, 100),
      candidateVoices: Array.isArray(c.voice?.candidateVoices) ? c.voice.candidateVoices.map((v) => str(v, 100)).filter(Boolean).slice(0, 50) : [],
    },
  };
}

// "el Crack" -> "La fiesta del Crack"; "Marta" -> "La fiesta de Marta"
export function partyTitle(host) {
  const h = String(host || '').trim();
  if (/^el\s+/i.test(h)) return `La fiesta del ${h.replace(/^el\s+/i, '')}`;
  return `La fiesta de ${h}`;
}

// Nombres que se usan en pantalla y en el portero: los escritos en Ajustes o, si están vacíos, los automáticos
export function partyNames(c) {
  const title = String(c?.partyName || '').trim() || partyTitle(c?.host);
  const club = String(c?.clubName || '').trim() || autoClub(c?.host);
  return { title, club, sign: club.toUpperCase() };
}

// "el Crack" -> "Crack Club"
function autoClub(host) {
  const name = String(host || '').trim().replace(/^(el|la|los|las)\s+/i, '');
  return `${Array.from(name).slice(0, 12).join('').trim()} Club`;
}

// Texto automático del cartel de neón: "CRACK CLUB"
export function signText(host) {
  const name = String(host || '').trim().replace(/^(el|la|los|las)\s+/i, '').toUpperCase();
  return `${Array.from(name).slice(0, 12).join('')} CLUB`;
}

export function createConfigStore(dataDir) {
  const file = path.join(dataDir, 'config.json');
  let current = structuredClone(DEFAULTS);
  return {
    file,
    get: () => current,
    async load() {
      try {
        current = sanitize(merge(DEFAULTS, JSON.parse(await readFile(file, 'utf8'))));
      } catch {
        current = structuredClone(DEFAULTS);
      }
      return current;
    },
    async save(patch) {
      current = sanitize(merge(current, patch));
      await mkdir(dataDir, { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(current, null, 2));
      await rename(`${file}.tmp`, file);
      return current;
    },
  };
}
