// Textos del portero que se pueden editar desde la app (página «Portero»), por idioma.
// Los originales están en src/prompts/<idioma>/<texto>.txt; lo que edita el usuario se guarda en
// <carpeta de datos>/prompts/<idioma>/<texto>.txt y manda sobre el original. «Restaurar» borra la copia.
import { readFileSync, existsSync } from 'node:fs';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANG_CODES } from './lang/index.js';

const DEFAULT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'prompts');

// Textos editables (los escenarios se añaden según los que haya)
export const PROMPT_FILES = [
  { id: 'portero', label: 'Portero (personalidad y fiesta)' },
  { id: 'tono-suave', label: 'Tono suave' },
  { id: 'tono-picante', label: 'Tono picante' },
];
export const SCENE_FILES = [
  { id: 'escenario-mansion', label: 'Escenario: Mansión' },
  { id: 'escenario-playa', label: 'Escenario: Playa' },
  { id: 'escenario-nieve', label: 'Escenario: Montaña nevada' },
  { id: 'escenario-desierto', label: 'Escenario: Desierto' },
  { id: 'escenario-rave', label: 'Escenario: Rave underground' },
];
export const ALL_FILES = () => [...PROMPT_FILES, ...SCENE_FILES];
const validId = (id) => ALL_FILES().some((f) => f.id === id);
const validLang = (l) => LANG_CODES.includes(l);

const defaults = new Map();
export function defaultPrompt(lang, id) {
  const key = `${lang}/${id}`;
  if (!defaults.has(key)) {
    const file = path.join(DEFAULT_DIR, lang, `${id}.txt`);
    const es = path.join(DEFAULT_DIR, 'es', `${id}.txt`);
    defaults.set(key, existsSync(file) ? readFileSync(file, 'utf8') : existsSync(es) ? readFileSync(es, 'utf8') : '');
  }
  return defaults.get(key);
}

// Quita las notas (líneas que empiezan por #) y los espacios sobrantes
export function promptText(raw) {
  return String(raw ?? '').replace(/\r\n?/g, '\n').split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n').trim();
}

export function createPromptStore(dataDir) {
  const root = path.join(dataDir, 'prompts');
  const custom = new Map(); // "es/portero" -> texto del usuario
  const file = (lang, id) => path.join(root, lang, `${id}.txt`);

  return {
    async load() {
      custom.clear();
      for (const lang of LANG_CODES) {
        for (const { id } of ALL_FILES()) {
          try {
            custom.set(`${lang}/${id}`, await readFile(file(lang, id), 'utf8'));
          } catch {}
        }
      }
    },
    // Texto en vigor (el del usuario o el original)
    get: (lang, id) => custom.get(`${lang}/${id}`) ?? defaultPrompt(lang, id),
    list(lang) {
      return ALL_FILES().map(({ id, label }) => ({
        id, label, text: custom.get(`${lang}/${id}`) ?? defaultPrompt(lang, id), original: defaultPrompt(lang, id), custom: custom.has(`${lang}/${id}`),
      }));
    },
    async save(lang, id, text) {
      if (!validLang(lang) || !validId(id)) throw new Error('texto desconocido');
      const t = String(text ?? '').slice(0, 20000);
      if (!promptText(t)) throw new Error('El texto está vacío');
      await mkdir(path.dirname(file(lang, id)), { recursive: true });
      await writeFile(file(lang, id), t);
      custom.set(`${lang}/${id}`, t);
    },
    async reset(lang, id) {
      if (!validLang(lang) || !validId(id)) throw new Error('texto desconocido');
      await rm(file(lang, id), { force: true });
      custom.delete(`${lang}/${id}`);
    },
  };
}
