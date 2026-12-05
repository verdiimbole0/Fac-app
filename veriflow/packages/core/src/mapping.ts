// Correspondance des colonnes et validation des lignes importées (pur, sans E/S).
import { createHash } from 'node:crypto';
import { DatasetDef, FieldDef } from './datasets';
import { parseAmount, parseBool, parseDate, normalizeName } from './format';

export interface Table {
  fileName: string;
  sheet: string | null;
  headers: string[];
  /** rows[i] = valeurs ; rowNumbers[i] = n° de ligne dans le fichier source (1-based, en-tête incluse). */
  rows: unknown[][];
  rowNumbers: number[];
}

export type Mapping = Record<string, number | null>; // champ -> index de colonne

const norm = (s: string) => normalizeName(s).replace(/\s+/g, ' ');

export function suggestMapping(headers: string[], ds: DatasetDef): Mapping {
  const m: Mapping = {};
  const nh = headers.map(norm);
  const used = new Set<number>();
  for (const field of ds.fields) {
    const candidates = [field.key, field.label, ...(field.aliases ?? [])].map(norm);
    let idx = nh.findIndex((h, i) => !used.has(i) && candidates.includes(h));
    if (idx < 0) idx = nh.findIndex((h, i) => !used.has(i) && h.length > 2 && candidates.some((c) => c.length > 3 && (h.includes(c) || c.includes(h))));
    m[field.key] = idx >= 0 ? idx : null;
    if (idx >= 0) used.add(idx);
  }
  return m;
}

export interface AcceptedRow {
  data: Record<string, unknown>;
  sourceRow: number;
  rowKey: string;
  warnings: string[];
}
export interface RejectedRow { sourceRow: number; reasons: string[]; raw: unknown[] }
export interface MappingResult {
  accepted: AcceptedRow[];
  rejected: RejectedRow[];
  emptyRows: number;
  duplicateRowsInFile: number;
}

export interface MappingOptions {
  defaultCurrency?: string;
  allowedCurrencies?: string[];
}

function convert(field: FieldDef, raw: unknown, opts: MappingOptions): { value: unknown; error?: string } {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return { value: null };
  switch (field.type) {
    case 'amount': case 'number': {
      const n = parseAmount(raw);
      return n === null ? { value: null, error: `${field.label} : « ${String(raw)} » n'est pas un nombre valide` } : { value: n };
    }
    case 'date': {
      const d = parseDate(raw);
      return d === null ? { value: null, error: `${field.label} : « ${String(raw)} » n'est pas une date valide` } : { value: d };
    }
    case 'bool': {
      const b = parseBool(raw);
      return b === null ? { value: null, error: `${field.label} : « ${String(raw)} » doit être Oui/Non` } : { value: b };
    }
    case 'currency': {
      const c = String(raw).trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(c)) return { value: null, error: `${field.label} : « ${String(raw)} » n'est pas un code devise ISO (3 lettres)` };
      if (opts.allowedCurrencies?.length && !opts.allowedCurrencies.includes(c)) return { value: c, error: `${field.label} : devise ${c} non autorisée pour la mission` };
      return { value: c };
    }
    default: {
      const s = String(raw).trim();
      // Neutralise les formules (injection CSV/Excel) lors d'une éventuelle réexportation.
      return { value: /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s.slice(0, 2000) };
    }
  }
}

export function applyMapping(table: Table, ds: DatasetDef, mapping: Mapping, opts: MappingOptions = {}): MappingResult {
  const res: MappingResult = { accepted: [], rejected: [], emptyRows: 0, duplicateRowsInFile: 0 };
  for (const req of ds.fields.filter((x) => x.required)) {
    if (mapping[req.key] === null || mapping[req.key] === undefined) {
      throw new Error(`Champ obligatoire non associé à une colonne : ${req.label}`);
    }
  }
  const seen = new Map<string, number>();
  table.rows.forEach((raw, i) => {
    const sourceRow = table.rowNumbers[i];
    if (raw.every((v) => v === null || v === undefined || String(v).trim() === '')) { res.emptyRows++; return; }
    const data: Record<string, unknown> = {};
    const reasons: string[] = [];
    const warnings: string[] = [];
    for (const field of ds.fields) {
      const idx = mapping[field.key];
      if (idx === null || idx === undefined) continue;
      const { value, error } = convert(field, raw[idx], opts);
      if (error) (field.required ? reasons : warnings).push(error);
      if (field.required && (value === null || value === undefined) && !error) reasons.push(`${field.label} : valeur obligatoire manquante`);
      data[field.key] = value;
    }
    if (ds.fields.some((x) => x.key === 'currency') && !data.currency && opts.defaultCurrency) data.currency = opts.defaultCurrency;
    if (reasons.length) { res.rejected.push({ sourceRow, reasons, raw }); return; }
    const baseKey = computeRowKey(ds, data);
    const occurrence = (seen.get(baseKey) ?? 0) + 1;
    seen.set(baseKey, occurrence);
    // Les doublons internes au fichier sont conservés (ils peuvent révéler un double paiement) avec une clé distincte.
    const rowKey = occurrence === 1 ? baseKey : `${baseKey}#${occurrence}`;
    if (occurrence > 1) {
      res.duplicateRowsInFile++;
      warnings.push('Ligne identique à une ligne précédente du fichier (même identité métier) : conservée, à vérifier');
    }
    res.accepted.push({ data, sourceRow, rowKey, warnings });
  });
  return res;
}

/** Clé d'identité métier stable : permet de réimporter un fichier corrigé sans dupliquer les données. */
export function computeRowKey(ds: DatasetDef, data: Record<string, unknown>): string {
  const parts = ds.identity.map((k) => String(data[k] ?? '').trim().toLowerCase());
  return createHash('sha256').update(ds.key + '|' + parts.join('|')).digest('hex').slice(0, 32);
}
