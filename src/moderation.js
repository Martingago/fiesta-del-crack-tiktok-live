// Primer filtro barato. El nombre y el comentario se muestran y se leen en voz
// alta en tu directo, así que amplía esta lista a tu gusto. Incluye el nombre del
// futbolista real para que nadie lo meta en la parodia desde el chat.
const BLOCKED = [
  'puta', 'puto', 'mierda', 'gilipollas', 'subnormal', 'maricon', 'zorra',
  'nazi', 'hitler', 'violar', 'violacion', 'suicid', 'matate', 'negrata',
  'porno', 'onlyfans', 'http', 'www.', '.com', 'cocaina', 'farlopa', 'menor de edad', 'pedofil', 'lamine', 'yamal',
];

export function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

let extra = [];
// Palabras añadidas por el streamer en Ajustes (separadas por comas)
export function setExtraBlocked(text) {
  extra = String(text || '').split(',').map((w) => normalize(w).trim()).filter((w) => w.length >= 2);
}

export function isBlocked(text) {
  const t = normalize(text);
  return BLOCKED.some((w) => t.includes(w)) || extra.some((w) => t.includes(w));
}

export function clean(text, max) {
  const t = String(text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(t).slice(0, max).join('');
}

// "Yo traigo el hielo", "aporto música", "pongo el coche", "déjame entrar" (solo con FILTER=frases)
const PITCH = /\b(yo|soy|puedo|podria|se|tengo|quiero|llevo|traigo|aporto|pongo|invito|bailo|canto|cocino|sirvo|dejame|dejadme|dejenme|como|vengo|me traigo)\b/;

export function looksLikePitch(text) {
  return PITCH.test(normalize(text));
}
