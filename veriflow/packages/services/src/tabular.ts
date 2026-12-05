// Lecture des fichiers tabulaires (CSV, XLSX) en mémoire. Les formules ne sont jamais évaluées :
// seule la dernière valeur calculée enregistrée dans le fichier est lue. Aucune macro n'est exécutée.
import Papa from 'papaparse';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type { Table } from '@veriflow/core';

export interface Sheet { name: string; rows: unknown[][] }
export const MAX_ROWS = 200_000;
export const MAX_COLS = 200;

function decodeText(buf: Buffer): string {
  let b = buf;
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) b = b.subarray(3);
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(b);
  // Fichiers Excel « CSV » souvent en Windows-1252 : repli si caractères de remplacement.
  if (utf8.includes('�')) return new TextDecoder('windows-1252').decode(b);
  return utf8;
}

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    const o = v as any;
    if ('result' in o) return cellValue(o.result);          // formule : valeur mise en cache, jamais recalculée
    if ('richText' in o) return o.richText.map((r: any) => r.text).join('');
    if ('text' in o) return o.text;                         // lien hypertexte : texte seulement
    if ('error' in o) return null;
    return String(o);
  }
  return v;
}

export async function readSheets(fileName: string, buf: Buffer): Promise<Sheet[]> {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'csv' || ext === 'txt') {
    const text = decodeText(buf);
    const res = Papa.parse<string[]>(text, { skipEmptyLines: false, delimiter: '' /* détection auto */ });
    const rows = (res.data as unknown[][]).slice(0, MAX_ROWS + 1).map((r) => r.slice(0, MAX_COLS));
    while (rows.length && rows[rows.length - 1].every((c) => c === '' || c == null)) rows.pop();
    return [{ name: 'CSV', rows }];
  }
  if (ext === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as any);
    const sheets: Sheet[] = [];
    wb.eachSheet((ws) => {
      const rows: unknown[][] = [];
      const last = Math.min(ws.rowCount, MAX_ROWS + 1);
      const cols = Math.min(ws.columnCount, MAX_COLS);
      for (let r = 1; r <= last; r++) {
        const row = ws.getRow(r);
        const vals: unknown[] = [];
        for (let c = 1; c <= cols; c++) vals.push(cellValue(row.getCell(c).value));
        rows.push(vals);
      }
      while (rows.length && rows[rows.length - 1].every((c) => c === null || c === '')) rows.pop();
      sheets.push({ name: ws.name, rows });
    });
    return sheets;
  }
  throw new Error('Format tabulaire non pris en charge (CSV ou XLSX attendu).');
}

export interface RangeOptions { headerRow?: number; lastRow?: number | null; firstCol?: number; lastCol?: number | null }

/** Construit une table à partir d'une feuille, d'une ligne d'en-tête et d'une plage (indices 1-based). */
export function toTable(fileName: string, sheet: Sheet, o: RangeOptions = {}): Table {
  const h = Math.max(1, o.headerRow ?? 1);
  const fc = Math.max(1, o.firstCol ?? 1);
  const lastRow = Math.min(sheet.rows.length, o.lastRow ?? sheet.rows.length);
  const width = Math.max(0, ...sheet.rows.slice(h - 1, lastRow).map((r) => r.length));
  const lc = Math.min(width, o.lastCol ?? width);
  const cut = (r: unknown[]) => { const out = r.slice(fc - 1, lc); while (out.length < lc - fc + 1) out.push(null); return out; };
  const headers = cut(sheet.rows[h - 1] ?? []).map((x, i) => (x === null || x === undefined || String(x).trim() === '' ? `Colonne ${i + fc}` : String(x).trim()));
  const rows: unknown[][] = []; const rowNumbers: number[] = [];
  for (let r = h; r < lastRow; r++) { rows.push(cut(sheet.rows[r] ?? [])); rowNumbers.push(r + 1); }
  return { fileName, sheet: sheet.name, headers, rows, rowNumbers };
}

/** Texte brut d'un DOCX (aperçu uniquement). */
export async function docxText(buf: Buffer, max = 20000): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) return '';
  return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').slice(0, max);
}
