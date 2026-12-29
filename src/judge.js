import { clean } from './moderation.js';
import { partyNames } from './config.js';
import { lang as langPack } from './lang/index.js';
import { defaultPrompt, promptText } from './prompts.js';

// Rellena {club}, {fiesta}… en los textos editables (lo que no conoce lo deja tal cual)
const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));

// Prompt del portero = textos editables del idioma (personalidad, tono, escenario) + parte fija del idioma
// (formato de respuesta y límites para TikTok, que no se pueden quitar desde la app).
// text(idioma, id) da el texto en vigor; por defecto, los originales de src/prompts.
export function buildSystemPrompt({ lang = 'es', host = 'el Crack', partyName = '', clubName = '', acceptRate = 40, ai, hype = null, env = 'mansion', text = defaultPrompt } = {}) {
  const pack = langPack(lang);
  const rate = Math.min(95, (ai?.acceptRate ?? acceptRate) + (hype ? hype.boost ?? 30 : 0));
  const tone = ai?.tone === 'picante' ? 'picante' : 'suave';
  const tenths = Math.max(1, Math.min(9, Math.round(rate / 10)));
  const { title, club } = partyNames({ lang: pack.code, host, partyName, clubName });
  const decor = pack.decor[env] ?? pack.decor.mansion;
  const body = fill(promptText(text(pack.code, 'portero')), {
    club,
    fiesta: title,
    cumple: pack.birthday(host),
    anfitrion: String(host).trim(),
    tono: promptText(text(pack.code, `tono-${tone}`)),
    escenario: promptText(text(pack.code, `escenario-${env}`)),
    decoracion: pack.decorList(decor.map((d) => d.name)),
  }).replace(/\n{3,}/g, '\n\n');
  return `${body}\n${pack.rules({ tenths, hype: Boolean(hype) })}`;
}

export const SCHEMA = {
  type: 'object',
  properties: {
    acepta: { type: 'boolean' },
    motivo: { type: 'string' },
    ofensivo: { type: 'boolean' },
  },
  required: ['acepta', 'motivo', 'ofensivo'],
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function fallbackVerdict(forced, pack = langPack('es')) {
  const acepta = typeof forced === 'boolean' ? forced : Math.random() < 0.4;
  return { acepta, motivo: pick(acepta ? pack.yes : pack.no), ofensivo: false, fallback: true };
}

export function parseVerdict(raw) {
  const json = String(raw).replace(/<think>[\s\S]*?<\/think>/g, '').match(/\{[\s\S]*\}/);
  if (!json) throw new Error('respuesta sin JSON');
  const v = JSON.parse(json[0]);
  if (typeof v.acepta !== 'boolean' || typeof v.motivo !== 'string') {
    throw new Error('JSON con formato incorrecto');
  }
  return { acepta: v.acepta, motivo: clean(v.motivo, 160), ofensivo: v.ofensivo === true };
}

// Pregunta a Ollama (programa aparte). Devuelve el texto crudo y estadísticas.
export function ollamaComplete({ url, model, fetchFn = fetch, timeoutMs = 20000 }) {
  return async (system, user) => {
    const res = await fetchFn(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        format: SCHEMA,
        keep_alive: '1h',
        options: { temperature: 0.9, num_predict: 200 },
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return {
      text: data.message.content,
      tokens: data.eval_count ?? 0,
      tokPerSec: data.eval_duration ? (data.eval_count ?? 0) / (data.eval_duration / 1e9) : null,
      loadMs: (data.load_duration ?? 0) / 1e6,
    };
  };
}

// Cuántas frases recientes ve el portero para no repetirse
export const HISTORY = 20;
// Si un elemento de la fiesta salió en alguna de las últimas TOPIC_REST frases, queda vetado un rato
export const TOPIC_REST = 6;
// Elementos del escenario en español (mansión); cada idioma y escenario tiene los suyos en src/lang
export const TOPICS = langPack('es').decor.mansion;
const mentions = (text, topic) => topic.re.test(text);

// Un punto de partida distinto para cada respuesta: así el portero no tira siempre del mismo chiste.
// La mitad de las veces no se sugiere nada.
export function inspirationList(pack = langPack('es'), topics = pack.decor.mansion) {
  return [...pack.inspiration, ...topics.map((t) => t.name)];
}
export function pickInspiration(random = Math.random, banned = [], list = inspirationList()) {
  if (random() < 0.5) return null;
  const options = list.filter((i) => !banned.some((t) => mentions(i, t) || i === t.name));
  return options[Math.floor(random() * options.length)];
}

// Elementos del escenario que han salido hace poco (salvo que la persona hable de ellos)
export function tiredTopics(recent, comment = '', topics = TOPICS) {
  return topics.filter((t) => !mentions(comment, t) && recent.slice(0, TOPIC_REST).some((r) => mentions(r, t)));
}

// complete(system, user) -> { text, tokens?, tokPerSec?, loadMs? }. Sin complete, usa Ollama.
// context() -> { lang, env }: idioma y escenario en vigor (para el veto de temas, las ideas y las frases de reserva)
export function createJudge({ complete, url, model, fetchFn = fetch, timeoutMs = 20000, system = () => buildSystemPrompt(), context = () => ({ lang: 'es', env: 'mansion' }) }) {
  const ask = complete ?? ollamaComplete({ url, model, fetchFn, timeoutMs });
  const recent = []; // últimas frases del portero, para que no se repita
  return async function judge({ name, comment, forced }) {
    const t0 = performance.now();
    const hasForced = typeof forced === 'boolean';
    const { lang = 'es', env = 'mansion' } = context() ?? {};
    const pack = langPack(lang);
    const topics = pack.decor[env] ?? pack.decor.mansion;
    try {
      const tired = tiredTopics(recent, comment, topics);
      const inspiracion = pickInspiration(Math.random, tired, inspirationList(pack, topics));
      const input = {
        nombre: name,
        argumento: comment,
        ...(hasForced && { veredicto: forced ? 'acepta' : 'rechaza' }),
        ...(inspiracion && { inspiracion }),
        ...(recent.length && { evita: recent }),
        ...(tired.length && { no_menciones: tired.map((t) => t.name) }),
      };
      const run = () => Promise.race([
        ask(typeof system === 'function' ? system() : system, JSON.stringify(input)),
        new Promise((_, reject) => setTimeout(() => reject(new Error(`sin respuesta en ${timeoutMs / 1000}s`)), timeoutMs)),
      ]);
      let out = await run();
      let verdict = parseVerdict(out.text);
      // Si aun así vuelve a sacar algo vetado (el tigre otra vez…), se le pide otra frase una sola vez
      const repeated = tired.filter((t) => mentions(verdict.motivo, t));
      if (repeated.length) {
        console.log(`[ia] repite ${repeated.map((t) => t.name).join(', ')}: pido otra frase`);
        try {
          const again = await run();
          const v2 = parseVerdict(again.text);
          if (!tired.some((t) => mentions(v2.motivo, t))) { out = again; verdict = v2; }
        } catch { /* se queda la primera */ }
      }
      if (hasForced) verdict.acepta = forced; // la decisión sorteada manda aunque la IA se despiste
      recent.unshift(verdict.motivo);
      recent.length = Math.min(recent.length, HISTORY);
      const ms = performance.now() - t0;
      verdict.stats = { ms, tokens: out.tokens ?? 0, tokPerSec: out.tokPerSec ?? null, loadMs: out.loadMs ?? 0 };
      const rate = verdict.stats.tokPerSec ? `, ${verdict.stats.tokPerSec.toFixed(0)} tok/s` : '';
      console.log(`[ia] ${(ms / 1000).toFixed(2)} s${verdict.stats.tokens ? ` (${verdict.stats.tokens} tokens${rate})` : ''} ${verdict.acepta ? 'ENTRA' : 'FUERA'}: ${name}`);
      return verdict;
    } catch (err) {
      console.warn(`[ia] ${err.message} -> uso veredicto de reserva`);
      return fallbackVerdict(hasForced ? forced : undefined, pack);
    }
  };
}
