// Contrôle des fichiers reçus : ils sont traités comme des données NON fiables.
// Vérifie extension, signature binaire (magic bytes), taille, et inspecte les archives OOXML
// (nombre d'entrées, taille décompressée, ratio, chemins, macros) sans rien exécuter.

export type FileKind = 'xlsx' | 'csv' | 'pdf' | 'docx' | 'png' | 'jpeg' | 'gif' | 'txt' | 'xls';

export interface SafetyLimits {
  maxBytes: number;
  maxZipEntries: number;
  maxUncompressedBytes: number;
  maxCompressionRatio: number;
}
export const DEFAULT_LIMITS: SafetyLimits = {
  maxBytes: 25 * 1024 * 1024,
  maxZipEntries: 2000,
  maxUncompressedBytes: 200 * 1024 * 1024,
  maxCompressionRatio: 120,
};

const EXT: Record<string, FileKind> = {
  xlsx: 'xlsx', csv: 'csv', pdf: 'pdf', docx: 'docx', png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', txt: 'txt', xls: 'xls',
};
/** Extensions explicitement refusées (contenus actifs / exécutables / macros). */
const FORBIDDEN_EXT = ['exe', 'dll', 'bat', 'cmd', 'com', 'msi', 'ps1', 'vbs', 'js', 'jse', 'wsf', 'hta', 'scr', 'jar', 'sh',
  'xlsm', 'xltm', 'docm', 'dotm', 'pptm', 'xlam', 'html', 'htm', 'svg', 'lnk', 'iso', 'zip', '7z', 'rar'];

export interface SafetyResult { ok: boolean; kind?: FileKind; reason?: string; warnings: string[] }

function startsWith(buf: Uint8Array, sig: number[], offset = 0): boolean {
  if (buf.length < offset + sig.length) return false;
  return sig.every((b, i) => buf[offset + i] === b);
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'fichier';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/^\.+/, '').slice(0, 180);
  return cleaned || 'fichier';
}

export function checkFile(name: string, buf: Uint8Array, limits: SafetyLimits = DEFAULT_LIMITS): SafetyResult {
  const warnings: string[] = [];
  const clean = sanitizeFileName(name);
  const ext = (clean.split('.').pop() ?? '').toLowerCase();
  if (FORBIDDEN_EXT.includes(ext)) return { ok: false, reason: `Type de fichier refusé (.${ext}) : contenu actif, exécutable ou archive non autorisés.`, warnings };
  const kind = EXT[ext];
  if (!kind) return { ok: false, reason: `Extension non prise en charge (.${ext || '?'}).`, warnings };
  if (buf.length === 0) return { ok: false, reason: 'Fichier vide.', warnings };
  if (buf.length > limits.maxBytes) return { ok: false, reason: `Fichier trop volumineux (${Math.round(buf.length / 1048576)} Mo > ${Math.round(limits.maxBytes / 1048576)} Mo).`, warnings };
  // Exécutable renommé (MZ / ELF / Mach-O)
  if (startsWith(buf, [0x4d, 0x5a]) || startsWith(buf, [0x7f, 0x45, 0x4c, 0x46]) || startsWith(buf, [0xcf, 0xfa, 0xed, 0xfe])) {
    return { ok: false, reason: 'Le contenu est un programme exécutable déguisé : refusé.', warnings };
  }
  switch (kind) {
    case 'pdf':
      if (!startsWith(buf, [0x25, 0x50, 0x44, 0x46])) return { ok: false, reason: 'Signature PDF invalide.', warnings };
      { const head = Buffer.from(buf.subarray(0, Math.min(buf.length, 2_000_000))).toString('latin1');
        if (/\/JavaScript|\/JS\s|\/Launch|\/EmbeddedFile/.test(head)) warnings.push('Le PDF contient des éléments actifs (JavaScript, lancement ou fichier incorporé) : ils ne seront jamais exécutés.'); }
      return { ok: true, kind, warnings };
    case 'png': return startsWith(buf, [0x89, 0x50, 0x4e, 0x47]) ? { ok: true, kind, warnings } : { ok: false, reason: 'Signature PNG invalide.', warnings };
    case 'jpeg': return startsWith(buf, [0xff, 0xd8, 0xff]) ? { ok: true, kind, warnings } : { ok: false, reason: 'Signature JPEG invalide.', warnings };
    case 'gif': return startsWith(buf, [0x47, 0x49, 0x46, 0x38]) ? { ok: true, kind, warnings } : { ok: false, reason: 'Signature GIF invalide.', warnings };
    case 'xls':
      return { ok: false, reason: 'Le format Excel 97-2003 (.xls) n\'est pas lu pour des raisons de sécurité : enregistrez le fichier au format .xlsx ou .csv.', warnings };
    case 'csv': case 'txt': {
      if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04]) || startsWith(buf, [0x25, 0x50, 0x44, 0x46])) return { ok: false, reason: 'Le contenu ne correspond pas à un fichier texte.', warnings };
      const sample = buf.subarray(0, Math.min(buf.length, 8192));
      let nul = 0; for (const b of sample) if (b === 0) nul++;
      if (nul > 0) return { ok: false, reason: 'Fichier texte contenant des octets binaires : refusé.', warnings };
      return { ok: true, kind, warnings };
    }
    case 'xlsx': case 'docx': {
      if (!startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) return { ok: false, reason: `Signature ${kind.toUpperCase()} (archive OOXML) invalide.`, warnings };
      const z = inspectZip(buf, limits);
      if (!z.ok) return { ok: false, reason: z.reason, warnings };
      const names = z.names!;
      if (names.some((n) => /vbaProject\.bin$/i.test(n) || /activeX/i.test(n))) return { ok: false, reason: 'Le document contient des macros ou des contrôles ActiveX : refusé (aucune macro n\'est jamais exécutée).', warnings };
      if (!names.includes('[Content_Types].xml')) return { ok: false, reason: 'Archive OOXML incomplète.', warnings };
      if (kind === 'xlsx' && !names.some((n) => n.startsWith('xl/'))) return { ok: false, reason: 'Ce fichier n\'est pas un classeur Excel.', warnings };
      if (kind === 'docx' && !names.includes('word/document.xml')) return { ok: false, reason: 'Ce fichier n\'est pas un document Word.', warnings };
      if (names.some((n) => /externalLink|oleObject|embeddings\//i.test(n))) warnings.push('Le document contient des liens externes ou objets incorporés : ils sont ignorés.');
      return { ok: true, kind, warnings };
    }
  }
}

/** Lecture du répertoire central ZIP (sans décompression) pour détecter zip bombs et chemins dangereux. */
export function inspectZip(buf: Uint8Array, limits: SafetyLimits = DEFAULT_LIMITS): { ok: boolean; reason?: string; names?: string[] } {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return { ok: false, reason: 'Archive corrompue (répertoire central introuvable).' };
  const count = dv.getUint16(eocd + 10, true);
  const cdOffset = dv.getUint32(eocd + 16, true);
  if (count > limits.maxZipEntries) return { ok: false, reason: `Archive suspecte : trop d'entrées (${count}).` };
  let p = cdOffset; let total = 0; const names: string[] = [];
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) return { ok: false, reason: 'Archive corrompue (entrée invalide).' };
    const comp = dv.getUint32(p + 20, true);
    const uncomp = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true); const xlen = dv.getUint16(p + 30, true); const clen = dv.getUint16(p + 32, true);
    const name = Buffer.from(buf.subarray(p + 46, p + 46 + nlen)).toString('utf8');
    if (name.includes('..') || name.startsWith('/') || /^[A-Za-z]:/.test(name) || name.includes('\\')) return { ok: false, reason: 'Archive contenant un chemin dangereux.' };
    total += uncomp;
    if (comp > 0 && uncomp / comp > limits.maxCompressionRatio && uncomp > 1_000_000) return { ok: false, reason: 'Archive suspecte (taux de compression anormal : possible « zip bomb »).' };
    if (total > limits.maxUncompressedBytes) return { ok: false, reason: 'Archive suspecte : taille décompressée excessive.' };
    names.push(name);
    p += 46 + nlen + xlen + clen;
  }
  return { ok: true, names };
}
