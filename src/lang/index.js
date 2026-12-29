// Idiomas del directo. Cada uno trae los textos de pantalla, las excusas de los invitados de relleno,
// las frases de reserva del portero, el filtro y los textos del vídeo resumen.
// Lo que dice el portero (su personalidad) está en src/prompts/<idioma>/ y se puede editar en la app.
import es from './es.js';
import en from './en.js';
import fr from './fr.js';
import de from './de.js';

export const LANGS = { es, en, fr, de };
export const LANG_CODES = Object.keys(LANGS);

export function lang(code) {
  return LANGS[code] ?? LANGS.es;
}

// Rellena {n}, {cap}, {name}… en un texto
export function fmt(text, values = {}) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
}
