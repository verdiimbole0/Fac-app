// Montants, dates et normalisation (paramètres régionaux français par défaut).

/** Arrondi bancaire à 2 décimales en évitant les erreurs binaires. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Format « 43 026,49 » (espace insécable fine pour les milliers, virgule décimale) comme le modèle. */
export function formatAmount(n: number | null | undefined, locale = 'fr-FR'): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  const s = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  // Uniformise les espaces (U+202F / U+00A0) en espace insécable standard pour Word.
  return s.replace(/[  ]/g, ' ');
}

/**
 * Analyse un montant saisi ou importé : "1 234,56", "1,234.56", "1234.56", "(1 000)", "-12,5 USD".
 * Retourne null si la valeur n'est pas un montant non ambigu.
 */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined) return null;
  let s = String(v).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[A-Za-z$€£¥\s  ']/g, '');
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
  if (!/^[0-9.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const parts = s.split(',');
    // "1,234" (milliers) vs "12,5" (décimale) : plusieurs virgules ou groupe de 3 → milliers seulement si >1 virgule
    if (parts.length > 2) s = parts.join('');
    else s = s.replace(',', '.');
  } else if (lastDot >= 0) {
    const parts = s.split('.');
    if (parts.length > 2) s = parts.join('');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Analyse une date : ISO, JJ/MM/AAAA, JJ-MM-AAAA, JJ.MM.AAAA, numéro de série Excel, objet Date. Renvoie AAAA-MM-JJ. */
export function parseDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    return null;
  }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return valid(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/.exec(s);
  if (m) return valid(2000 + +m[3], +m[2], +m[1]);
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2200) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1) return null;
  return dt.toISOString().slice(0, 10);
}

/** « 01 Janvier 2026 » comme dans le modèle. */
export function formatDateLong(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const month = MONTHS_FR[m - 1] ?? '';
  return `${String(d).padStart(2, '0')} ${month.charAt(0).toUpperCase()}${month.slice(1)} ${y}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function parseBool(v: unknown): boolean | null {
  if (typeof v === 'boolean') return v;
  if (v === null || v === undefined) return null;
  const s = String(v).trim().toLowerCase();
  if (!s) return null;
  if (['oui', 'o', 'yes', 'y', 'true', 'vrai', '1', 'x', 'signé', 'signe', 'ok'].includes(s)) return true;
  if (['non', 'n', 'no', 'false', 'faux', '0', 'non signé', 'absent', 'manquant'].includes(s)) return false;
  return null;
}

/** Normalise un libellé de tiers pour comparaison (accents, casse, formes juridiques, ponctuation). */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(sarl|sa|sas|sprl|sasu|ets|etablissements|ltd|llc|inc|asbl|ong|scs|snc|gie)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeId(s: string): string {
  return s.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/** Distance de Levenshtein bornée (pour la similarité des noms de tiers). */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}
