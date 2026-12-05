// Sauvegardes chiffrées portables (.vfbak) et restauration contrôlée.
// Format : "VFBAK" 0x01 | u32 longueur | en-tête JSON (non secret) | AES-256-GCM(clé = Argon2id(mot de passe de sauvegarde),
//          AAD = en-tête) d'une archive contenant : base (déjà chiffrée SQLCipher), pièces (déjà chiffrées), manifeste avec empreintes.
// La restauration vérifie l'intégrité (GCM + SHA-256 + integrity_check) AVANT de remplacer quoi que ce soit.
import JSZip from 'jszip';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deriveKey, newKdf, open, seal, sha256, type KdfParams } from './crypto';
import { integrityCheck, LATEST_SCHEMA, openDatabase, rekey, schemaVersion, snapshotTo, type DB } from './db';

const MAGIC = Buffer.from([0x56, 0x46, 0x42, 0x41, 0x4b, 0x01]); // "VFBAK" v1

export interface BackupHeader { format: 1; created_at: string; app_version: string; schema_version: number; kdf: KdfParams; label: string }
export interface BackupResult { file: string; size: number; header: BackupHeader; sha256: string }

function listFiles(dir: string, base = dir): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? listFiles(p, base) : n.endsWith('.vfa') ? [path.relative(base, p).split(path.sep).join('/')] : [];
  });
}

export function checkBackupPassword(pw: string) {
  if (typeof pw !== 'string' || pw.length < 12) throw new Error('Le mot de passe de sauvegarde doit comporter au moins 12 caractères.');
}

export async function createBackup(db: DB, dbKey: Buffer, attachmentsDir: string, password: string, outFile: string, o: { appVersion: string; label?: string; tmpDir: string }): Promise<BackupResult> {
  checkBackupPassword(password);
  mkdirSync(o.tmpDir, { recursive: true });
  const snap = path.join(o.tmpDir, `snapshot-${process.pid}-${Date.now()}.db`);
  try {
    snapshotTo(db, snap); // copie cohérente, chiffrée avec la clé de la base
    const dbBytes = readFileSync(snap);
    const zip = new JSZip();
    const atts = listFiles(attachmentsDir);
    const manifest = {
      db_sha256: sha256(dbBytes), db_key: dbKey.toString('hex'),
      attachments: atts.map((rel) => { const b = readFileSync(path.join(attachmentsDir, rel)); zip.file(`att/${rel}`, b); return { path: rel, sha256: sha256(b) }; }),
    };
    zip.file('db.sqlite', dbBytes);
    zip.file('manifest.json', JSON.stringify(manifest));
    const payload = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const header: BackupHeader = { format: 1, created_at: new Date().toISOString(), app_version: o.appVersion, schema_version: schemaVersion(db), kdf: newKdf(), label: (o.label ?? '').slice(0, 200) };
    const hb = Buffer.from(JSON.stringify(header));
    const len = Buffer.alloc(4); len.writeUInt32BE(hb.length);
    const key = await deriveKey(password, header.kdf);
    const out = Buffer.concat([MAGIC, len, hb, seal(key, payload, hb)]);
    mkdirSync(path.dirname(outFile), { recursive: true });
    writeFileSync(outFile, out, { mode: 0o600 });
    return { file: outFile, size: out.length, header, sha256: sha256(out) };
  } finally { rmSync(snap, { force: true }); }
}

export function readBackupHeader(buf: Buffer): BackupHeader {
  if (buf.length < 10 || !buf.subarray(0, 6).equals(MAGIC)) throw new Error('Ce fichier n\'est pas une sauvegarde Veriflow (.vfbak).');
  const n = buf.readUInt32BE(6);
  if (n > 10_000) throw new Error('En-tête de sauvegarde invalide.');
  const h = JSON.parse(buf.subarray(10, 10 + n).toString('utf8'));
  if (h.format !== 1) throw new Error('Version de sauvegarde non prise en charge.');
  return h;
}

export interface RestoreResult { header: BackupHeader; attachments: number; integrity: string[] }

/**
 * Restaure dans `targetDb` (fichier qui NE doit PAS exister) et `targetAttachmentsDir` (vide ou inexistant),
 * en rechiffrant la base avec `newKey`. L'appelant procède ensuite à l'échange atomique des répertoires.
 */
export async function restoreBackup(buf: Buffer, password: string, targetDb: string, targetAttachmentsDir: string, newKey: Buffer): Promise<RestoreResult> {
  const header = readBackupHeader(buf);
  if (header.schema_version > LATEST_SCHEMA) throw new Error('Sauvegarde créée par une version plus récente de Veriflow.');
  if (existsSync(targetDb)) throw new Error('La cible de restauration existe déjà.');
  const n = buf.readUInt32BE(6);
  const hb = buf.subarray(10, 10 + n);
  let payload: Buffer;
  try { payload = open(await deriveKey(password, header.kdf), buf.subarray(10 + n), hb); }
  catch { throw new Error('Mot de passe de sauvegarde incorrect ou fichier altéré.'); }
  const zip = await JSZip.loadAsync(payload);
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
  const dbBytes = await zip.file('db.sqlite')!.async('nodebuffer');
  if (sha256(dbBytes) !== manifest.db_sha256) throw new Error('Empreinte de la base incorrecte : sauvegarde corrompue.');
  const atts: { path: string; content: Buffer }[] = [];
  for (const a of manifest.attachments as { path: string; sha256: string }[]) {
    if (!/^[0-9a-f]{2}\/[0-9a-f-]{36}\.vfa$/.test(a.path)) throw new Error('Chemin de pièce invalide dans la sauvegarde.');
    const c = await zip.file(`att/${a.path}`)!.async('nodebuffer');
    if (sha256(c) !== a.sha256) throw new Error(`Pièce corrompue dans la sauvegarde : ${a.path}`);
    atts.push({ path: a.path, content: c });
  }
  mkdirSync(path.dirname(targetDb), { recursive: true });
  writeFileSync(targetDb, dbBytes, { mode: 0o600 });
  let db: DB | null = null;
  try {
    db = openDatabase(targetDb, Buffer.from(manifest.db_key, 'hex'), { skipMigrations: true });
    db.pragma('journal_mode = DELETE');
    const ic = integrityCheck(db);
    if (!ic.ok) throw new Error(`Contrôle d'intégrité échoué : ${ic.details.join('; ')}`);
    rekey(db, newKey);
    db.close(); db = null;
    for (const a of atts) { const p = path.join(targetAttachmentsDir, a.path); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, a.content, { mode: 0o600 }); }
    return { header, attachments: atts.length, integrity: ic.details };
  } catch (e) {
    db?.close();
    rmSync(targetDb, { force: true });
    throw e;
  }
}
