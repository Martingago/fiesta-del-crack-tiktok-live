// Primer filtro barato. El nombre y el comentario se muestran y se leen en voz
// alta en tu directo, así que amplía esta lista a tu gusto (en Ajustes). Se aplica en todos los idiomas.
// BLOCKED: trozos que no aparecen dentro de palabras normales. WORDS: palabras completas
// (porque como trozo saltarían en palabras inocentes: «puta» en «computadora», «viol» en «violín»).
const BLOCKED = [
  // español
  'mierda', 'gilipollas', 'subnormal', 'maricon', 'zorra', 'nazi', 'hitler', 'violar', 'violacion', 'suicid', 'matate', 'negrata',
  'porno', 'onlyfans', 'http', 'www.', '.com', 'cocaina', 'farlopa', 'menor de edad', 'pedofil', 'lamine', 'yamal',
  // inglés
  'fuck', 'bitch', 'nigg', 'faggot', 'retard', 'kill yourself', 'cocaine', 'pornhub',
  // francés
  'salope', 'connard', 'encule', 'bougnoul', 'pedophile', 'tue-toi',
  // alemán
  'scheiss', 'scheiß', 'fotze', 'wichser', 'arschloch', 'schwuchtel', 'vergewaltig', 'kokain', 'kinderschand', 'bring dich um',
];
const WORDS = ['puta', 'puto', 'shit', 'cunt', 'whore', 'slut', 'rape', 'kys', 'fag', 'pute', 'putain', 'nique', 'niquer', 'viol',
  'negre', 'hure', 'nutte', 'neger', 'porn'];
const WORD_RE = new RegExp(`(^|[^\\p{L}])(${WORDS.join('|')})(?=$|[^\\p{L}])`, 'u');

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
  return BLOCKED.some((w) => t.includes(w)) || WORD_RE.test(t) || extra.some((w) => t.includes(w));
}

export function clean(text, max) {
  const t = String(text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(t).slice(0, max).join('');
}

// ¿Parece una propuesta? ("Yo traigo el hielo", "I bring ice"…) Solo con el filtro «solo propuestas».
// pitch: la expresión del idioma del directo (src/lang); sin ella, la de español.
const PITCH_ES = /\b(yo|soy|puedo|podria|se|tengo|quiero|llevo|traigo|aporto|pongo|invito|bailo|canto|cocino|sirvo|dejame|dejadme|dejenme|como|vengo|me traigo)\b/;

export function looksLikePitch(text, pitch = PITCH_ES) {
  return pitch.test(normalize(text));
}

// Texto para leer en voz alta: sin emojis, dibujos con símbolos (ASCII art), emoticonos,
// enlaces ni letras repetidas. En pantalla se sigue mostrando el comentario original.
const EMOTICONS = /(^|\s)(?:[:;=8xX][-'^o]?[)(\]\[dDpPvV/\\|*3oO0]+|<\/?3+|[)(]+[:;=]|\^+_*\^+|-_+-|[oO0]_[oO0]|[tT]_[tT]|7[wu]7|[uú]n[uú]|[eé]w[eé]|uwu|owo|xd+)(?=\s|$)/giu;

export function speechText(text) {
  let t = String(text ?? '').normalize('NFKC'); // letras "decoradas" (𝓱𝓸𝓵𝓪, ｈｏｌａ) -> normales
  t = t.replace(/https?:\/\/\S+|www\.\S+/gi, ' ');
  t = t.replace(/(^|\s)[@#](?=\p{L})/gu, '$1'); // "@amigo" -> "amigo", "#fiesta" -> "fiesta"
  t = t.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0e\ufe0f\u20e3\u{E0020}-\u{E007F}]/gu, ' ');
  // Dibujo de cajas, bloques, braille, formas geométricas, flechas y símbolos varios (típicos del ASCII art)
  t = t.replace(/[\u2190-\u21ff\u2300-\u23ff\u2460-\u27bf\u2800-\u28ff\u2900-\u2bff\u3000-\u303f\uff61-\uff9f]/gu, ' ');
  // Letras de otros alfabetos que se usan para dibujar caritas: (ツ), ಠ_ಠ, ʘ‿ʘ, ᴥ, ๏
  t = t.replace(/[\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Kannada}\p{Script=Thai}\u0250-\u02ff\u0300-\u036f\u1d00-\u1dbf]/gu, ' ');
  t = t.replace(EMOTICONS, ' ');
  t = t.replace(/([!?¡¿.,])\1+/g, '$1'); // "!!!!" -> "!"
  t = t.replace(/[^\p{L}\p{N}\s]{3,}/gu, ' '); // restos de dibujos: "¯\_(ツ)_/¯", "-=-=-", "***"
  t = t.replace(/[^\p{L}\p{N}\s.,;:¡!¿?'"()%€$@&+\-]/gu, ' '); // símbolos sueltos raros
  t = t.replace(/(^|\s)[^\p{L}\p{N}\s]+(?=\s|$)/gu, ' '); // restos sueltos: "( ) (", "-", "°"
  t = t.replace(/(\p{L})\1{2,}/gu, '$1$1'); // "holaaaaa" -> "holaa"
  t = t.replace(/(\p{L}{2,3})\1{3,}/giu, '$1$1$1'); // "jajajajajaja" -> "jajaja"
  t = t.replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : '';
}
