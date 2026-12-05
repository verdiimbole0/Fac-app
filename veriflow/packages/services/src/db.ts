// Base locale chiffrée (SQLCipher via SQLite3MultipleCiphers). Ouverture « fail-safe » : sans clé valide,
// aucune donnée n'est lue et une erreur explicite est levée ; jamais de repli vers une base en clair.
import Database from 'better-sqlite3-multiple-ciphers';
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { MIGRATIONS } from './migrations';

export type DB = Database.Database;

export class DatabaseLockedError extends Error {
  constructor(msg = 'Base de données verrouillée : clé absente ou invalide. Aucune donnée n\'a été lue.') { super(msg); this.name = 'DatabaseLockedError'; }
}

const PLAIN_HEADER = Buffer.from('SQLite format 3\0');

function applyKey(db: DB, key: Buffer) {
  if (key.length !== 32) throw new DatabaseLockedError('Clé de base invalide (256 bits attendus).');
  db.pragma("cipher='sqlcipher'");
  db.pragma(`key="x'${key.toString('hex')}'"`);
}

export interface OpenOptions { readonly?: boolean; skipMigrations?: boolean }

/** Ouvre (ou crée) la base chiffrée. Refuse une base existante non chiffrée. */
export function openDatabase(file: string, key: Buffer | null | undefined, opts: OpenOptions = {}): DB {
  if (!key) throw new DatabaseLockedError();
  if (file !== ':memory:' && existsSync(file)) {
    const head = Buffer.alloc(16);
    const fd = openSync(file, 'r');
    try { head.fill(0); const n = readSync(fd, head, 0, 16, 0); if (n < 16) head.fill(0); } finally { closeSync(fd); }
    if (head.length === 16 && head.equals(PLAIN_HEADER)) throw new DatabaseLockedError('Base non chiffrée détectée : ouverture refusée.');
  }
  const db = new Database(file, { readonly: !!opts.readonly, fileMustExist: !!opts.readonly });
  try {
    applyKey(db, key);
    db.prepare('SELECT count(*) AS n FROM sqlite_master').get(); // échoue si la clé est fausse
  } catch (e) {
    db.close();
    throw new DatabaseLockedError();
  }
  db.pragma('foreign_keys = ON');
  db.pragma('secure_delete = ON');
  if (!opts.readonly && file !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  if (!opts.skipMigrations && !opts.readonly) migrate(db);
  return db;
}

export function schemaVersion(db: DB): number {
  const t = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'").get();
  if (!t) return 0;
  const r = db.prepare("SELECT value FROM meta WHERE key='schema_version'").get() as { value: string } | undefined;
  return r ? Number(r.value) : 0;
}

export const LATEST_SCHEMA = MIGRATIONS.length;

/** Applique les migrations manquantes, chacune dans une transaction. Refuse une base plus récente que l'application. */
export function migrate(db: DB): { from: number; to: number } {
  const from = schemaVersion(db);
  if (from > MIGRATIONS.length) throw new Error(`Base créée par une version plus récente de Veriflow (schéma ${from} > ${MIGRATIONS.length}). Mettez l'application à jour.`);
  for (let v = from; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.prepare("INSERT INTO meta(key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(v + 1));
    })();
  }
  return { from, to: MIGRATIONS.length };
}

export function integrityCheck(db: DB): { ok: boolean; details: string[] } {
  const rows = db.pragma('integrity_check') as { integrity_check: string }[];
  const fk = db.pragma('foreign_key_check') as unknown[];
  const details = rows.map((r) => r.integrity_check).filter((x) => x !== 'ok');
  if (fk.length) details.push(`${fk.length} violation(s) de clé étrangère`);
  return { ok: details.length === 0, details };
}

/** Change la clé de chiffrement de la base (rotation / restauration). */
export function rekey(db: DB, newKey: Buffer) {
  if (newKey.length !== 32) throw new Error('Clé invalide');
  const wal = (db.pragma('journal_mode', { simple: true }) as string) === 'wal';
  if (wal) db.pragma('journal_mode = DELETE');
  db.pragma(`rekey="x'${newKey.toString('hex')}'"`);
  if (wal) db.pragma('journal_mode = WAL');
}

/** Copie cohérente et chiffrée (même clé) de la base, sans exposer de contenu en clair sur disque. */
export function snapshotTo(db: DB, target: string) {
  db.prepare('VACUUM INTO ?').run(target);
}

export function getMeta(db: DB, key: string): string | null {
  const r = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined;
  return r?.value ?? null;
}
export function setMeta(db: DB, key: string, value: string) {
  db.prepare('INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}
