import { fr, type Key } from './fr';

const dictionaries: Record<string, Record<Key, string>> = { fr };
let current = 'fr';

export function setLanguage(lang: string) { if (dictionaries[lang]) current = lang; }
export function t(key: Key, vars?: Record<string, string | number>): string {
  let s = dictionaries[current][key] ?? dictionaries.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
