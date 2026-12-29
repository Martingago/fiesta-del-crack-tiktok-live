// Invitados de relleno: cuando el directo tiene poca gente, aparecen comentarios inventados
// para que la cola se mueva y el público vea cómo funciona el juego. Siempre van marcados con 🤖.

import { lang as langPack } from './lang/index.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Nombres de usuario inventados con el estilo de cada idioma
export function randomUsername(code = 'es') {
  const { first: FIRST, noun: NOUN, adj: ADJ, article } = langPack(code).bots;
  const n = Math.floor(Math.random() * 99) + 1;
  const styles = [
    () => `${pick(FIRST)}_${pick(NOUN)}${n}`,
    () => `${pick(FIRST)}${pick(FIRST)}.${n}`,
    () => `xX_${pick(FIRST)}_Xx`,
    () => `${article}${pick(NOUN)}${pick(ADJ)}`,
    () => `${pick(FIRST)}.${pick(ADJ)}`,
    () => `${pick(NOUN)}_${pick(ADJ)}_${2000 + (n % 25)}`,
    () => `${pick(FIRST)}${'aeio'[n % 4].repeat(2 + (n % 3))}`,
  ];
  return pick(styles)().slice(0, 24);
}

// "Bolsa" barajada: saca elementos sin repetir hasta agotarla, luego la vuelve a barajar
// (sin que el primero de la nueva vuelta sea el último de la anterior).
export function bag(list, random = Math.random) {
  let items = [];
  let last;
  return () => {
    if (!items.length) {
      items = [...list];
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      if (items.length > 1 && items.at(-1) === last) items.unshift(items.pop());
    }
    last = items.pop();
    return last;
  };
}
// Una bolsa por idioma y lista, para no repetir excusas hasta agotarlas
const bags = new Map();
const next = (code, key) => {
  const id = `${code}/${key}`;
  if (!bags.has(id)) bags.set(id, bag(langPack(code).bots[key]));
  return bags.get(id)();
};

// kind: 'buena' | 'floja'. No repite ninguna excusa hasta haber usado todas las de su lista.
export function randomExcuse(kind = 'buena', code = 'es') {
  if (kind === 'floja') return next(code, 'lame');
  return Math.random() < 0.7 ? next(code, 'good') : langPack(code).bots.template(next(code, 'obj'), next(code, 'because'));
}

// Programa los invitados de relleno según los ajustes: { enabled, perMinute, mode: 'vacia' | 'minimo', acceptRate }
// El resultado de cada uno se sortea antes (acceptRate %): la IA solo pone la frase del portero.
export function createBots({ game, getConfig, tickMs = 1000 }) {
  let last = 0;
  let n = 0;
  const timer = setInterval(() => {
    const c = getConfig();
    if (!c?.enabled || game.paused) return;
    const hype = game.hypeActive?.() ? game.hypeCfg : null;
    const interval = 60000 / Math.max(1, c.perMinute) / (hype?.speed ?? 1);
    const needed = c.mode === 'minimo' ? game.queue.length < 3 : game.queue.length === 0;
    if (!needed || Date.now() - last < interval) return;
    last = Date.now();
    const accept = Math.random() * 100 < Math.min(95, (c.acceptRate ?? 30) + (hype?.boost ?? 0));
    // Los rechazados suelen traer una excusa floja (así el "no" parece merecido); a veces una buena, para sorprender
    const kind = accept ? 'buena' : Math.random() < 0.75 ? 'floja' : 'buena';
    const code = game.lang ?? 'es';
    game.addComment({ userId: `bot-${Date.now()}-${n++}`, name: randomUsername(code), comment: randomExcuse(kind, code), bot: true, verdict: accept });
  }, tickMs);
  timer.unref?.();
  return { stop: () => clearInterval(timer) };
}
