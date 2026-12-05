// Accès générique aux entités : versions optimistes, corbeille (suppression logique), file de synchronisation,
// journal d'audit chaîné. Les noms de tables/colonnes sont validés par liste blanche (jamais concaténés depuis l'entrée).
import type { DB } from './db';
import { ENTITY_TABLES, type EntityTable } from './migrations';
import { randomId, sha256 } from './crypto';

export const EXTRA_COLS: Partial<Record<EntityTable, string[]>> = {
  memberships: ['user_id', 'role'],
  assessments: ['control_code'],
  records: ['dataset', 'row_key', 'import_id'],
  corrections: ['record_id'],
  anomalies: ['fingerprint', 'rule_code', 'status'],
  action_plans: ['finding_id'],
  attachments: ['owner_type', 'owner_id', 'sha256', 'size'],
  org_settings: ['key'],
};
const BASE_COLS = ['id', 'org_id', 'mission_id', 'version', 'created_at', 'created_by', 'updated_at', 'updated_by', 'deleted_at', 'deleted_by', 'server_seq', 'data'];
export const colsOf = (t: EntityTable) => [...BASE_COLS, ...(EXTRA_COLS[t] ?? [])];

export interface Entity<T = Record<string, any>> {
  id: string; org_id: string; mission_id: string | null; version: number;
  created_at: string; created_by: string | null; updated_at: string; updated_by: string | null;
  deleted_at: string | null; deleted_by: string | null; server_seq: number | null;
  data: T;
  [extra: string]: unknown;
}

export class ConflictError extends Error {
  constructor(public tbl: string, public entityId: string, public expected: number, public actual: number) {
    super(`Conflit de version sur ${tbl}/${entityId} : version attendue ${expected}, version actuelle ${actual}. Rechargez avant de modifier.`);
    this.name = 'ConflictError';
  }
}
export class NotFoundError extends Error { constructor(what = 'Élément') { super(`${what} introuvable.`); this.name = 'NotFoundError'; } }

export function assertTable(t: string): asserts t is EntityTable {
  if (!(ENTITY_TABLES as readonly string[]).includes(t)) throw new Error(`Table inconnue : ${t}`);
}

const parse = <T>(row: any): Entity<T> | null => (row ? { ...row, data: JSON.parse(row.data) } : null);

export interface RepoOptions { mode: 'client' | 'server'; now?: () => string }

export class Repo {
  readonly mode: 'client' | 'server';
  now: () => string;
  constructor(readonly db: DB, opts: RepoOptions) { this.mode = opts.mode; this.now = opts.now ?? (() => new Date().toISOString()); }

  private nextServerSeq(): number {
    const r = this.db.prepare("INSERT INTO meta(key, value) VALUES ('server_seq', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1 RETURNING value").get() as { value: string };
    return Number(r.value);
  }

  private track(t: EntityTable, e: { id: string; org_id: string; version: number }) {
    if (this.mode === 'server') {
      this.db.prepare(`UPDATE ${t} SET server_seq = ? WHERE id = ?`).run(this.nextServerSeq(), e.id);
    } else {
      this.db.prepare('INSERT INTO change_log(tbl, entity_id, org_id, version, at) VALUES (?, ?, ?, ?, ?)').run(t, e.id, e.org_id, e.version, this.now());
    }
  }

  insert<T>(t: EntityTable, v: { id?: string; org_id: string; mission_id?: string | null; data: T; cols?: Record<string, unknown> }, userId: string | null): Entity<T> {
    assertTable(t);
    const id = v.id ?? randomId();
    const now = this.now();
    const extra = EXTRA_COLS[t] ?? [];
    for (const k of Object.keys(v.cols ?? {})) if (!extra.includes(k)) throw new Error(`Colonne non autorisée : ${t}.${k}`);
    const cols = ['id', 'org_id', 'mission_id', 'version', 'created_at', 'created_by', 'updated_at', 'updated_by', 'data', ...extra];
    const vals = [id, v.org_id, v.mission_id ?? null, 1, now, userId, now, userId, JSON.stringify(v.data ?? {}), ...extra.map((k) => v.cols?.[k] ?? null)];
    this.db.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
    this.track(t, { id, org_id: v.org_id, version: 1 });
    return this.get<T>(t, id, { includeDeleted: true })!;
  }

  get<T = Record<string, any>>(t: EntityTable, id: string, o: { includeDeleted?: boolean } = {}): Entity<T> | null {
    assertTable(t);
    const row = this.db.prepare(`SELECT * FROM ${t} WHERE id = ?${o.includeDeleted ? '' : ' AND deleted_at IS NULL'}`).get(id);
    return parse<T>(row);
  }

  mustGet<T = Record<string, any>>(t: EntityTable, id: string, what?: string): Entity<T> {
    const e = this.get<T>(t, id);
    if (!e) throw new NotFoundError(what);
    return e;
  }

  list<T = Record<string, any>>(t: EntityTable, where: Record<string, unknown>, o: { includeDeleted?: boolean; onlyDeleted?: boolean; orderBy?: string; limit?: number } = {}): Entity<T>[] {
    assertTable(t);
    const allowed = colsOf(t);
    const clauses: string[] = []; const params: unknown[] = [];
    for (const [k, val] of Object.entries(where)) {
      if (!allowed.includes(k)) throw new Error(`Filtre non autorisé : ${k}`);
      if (val === null) clauses.push(`${k} IS NULL`);
      else if (Array.isArray(val)) { if (!val.length) return []; clauses.push(`${k} IN (${val.map(() => '?').join(',')})`); params.push(...val); }
      else { clauses.push(`${k} = ?`); params.push(val); }
    }
    if (o.onlyDeleted) clauses.push('deleted_at IS NOT NULL');
    else if (!o.includeDeleted) clauses.push('deleted_at IS NULL');
    const order = o.orderBy && allowed.includes(o.orderBy.replace(/ (ASC|DESC)$/i, '')) ? o.orderBy : 'created_at, id';
    const sql = `SELECT * FROM ${t}${clauses.length ? ' WHERE ' + clauses.join(' AND ') : ''} ORDER BY ${order}${o.limit ? ` LIMIT ${Math.floor(o.limit)}` : ''}`;
    return this.db.prepare(sql).all(...params).map((r) => parse<T>(r)!);
  }

  /** Remplace `data` (fusion superficielle si `merge`) avec contrôle optimiste de version. */
  update<T>(t: EntityTable, id: string, v: { data?: Partial<T>; replace?: T; cols?: Record<string, unknown>; mission_id?: string | null }, userId: string | null, expectedVersion?: number): Entity<T> {
    assertTable(t);
    const cur = this.get<T>(t, id, { includeDeleted: true });
    if (!cur) throw new NotFoundError();
    if (expectedVersion !== undefined && expectedVersion !== cur.version) throw new ConflictError(t, id, expectedVersion, cur.version);
    const data = v.replace ?? { ...(cur.data as any), ...(v.data ?? {}) };
    const extra = EXTRA_COLS[t] ?? [];
    const sets = ['data = ?', 'version = version + 1', 'updated_at = ?', 'updated_by = ?'];
    const params: unknown[] = [JSON.stringify(data), this.now(), userId];
    for (const [k, val] of Object.entries(v.cols ?? {})) { if (!extra.includes(k)) throw new Error(`Colonne non autorisée : ${t}.${k}`); sets.push(`${k} = ?`); params.push(val); }
    if (v.mission_id !== undefined) { sets.push('mission_id = ?'); params.push(v.mission_id); }
    const r = this.db.prepare(`UPDATE ${t} SET ${sets.join(', ')} WHERE id = ? AND version = ?`).run(...params, id, cur.version);
    if (r.changes !== 1) throw new ConflictError(t, id, cur.version, -1);
    this.track(t, { id, org_id: cur.org_id, version: cur.version + 1 });
    return this.get<T>(t, id, { includeDeleted: true })!;
  }

  softDelete(t: EntityTable, id: string, userId: string | null, expectedVersion?: number) {
    const cur = this.get(t, id);
    if (!cur) throw new NotFoundError();
    if (expectedVersion !== undefined && expectedVersion !== cur.version) throw new ConflictError(t, id, expectedVersion, cur.version);
    this.db.prepare(`UPDATE ${t} SET deleted_at = ?, deleted_by = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ?`).run(this.now(), userId, this.now(), userId, id);
    this.track(t, { id, org_id: cur.org_id, version: cur.version + 1 });
  }

  restore(t: EntityTable, id: string, userId: string | null) {
    const cur = this.get(t, id, { includeDeleted: true });
    if (!cur || !cur.deleted_at) throw new NotFoundError('Élément de la corbeille');
    this.db.prepare(`UPDATE ${t} SET deleted_at = NULL, deleted_by = NULL, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ?`).run(this.now(), userId, id);
    this.track(t, { id, org_id: cur.org_id, version: cur.version + 1 });
  }

  /** Suppression définitive (purge de corbeille) — réservée à l'administrateur, auditée par l'appelant. */
  purge(t: EntityTable, id: string) {
    assertTable(t);
    const r = this.db.prepare(`DELETE FROM ${t} WHERE id = ? AND deleted_at IS NOT NULL`).run(id);
    if (r.changes !== 1) throw new NotFoundError('Élément de la corbeille');
    this.db.prepare('DELETE FROM change_log WHERE tbl = ? AND entity_id = ?').run(t, id);
  }

  /** Écrit une version reçue du serveur telle quelle (synchronisation), sans réinscrire dans la file locale. */
  applyRemote(t: EntityTable, row: Record<string, unknown>) {
    assertTable(t);
    const cols = colsOf(t);
    const vals = cols.map((c) => (c === 'data' ? (typeof row.data === 'string' ? row.data : JSON.stringify(row.data ?? {})) : row[c] ?? null));
    this.db.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')}`).run(...vals);
  }

  /** Écrit une version poussée par un client (serveur) : nouvelle séquence serveur attribuée. */
  applyPushed(t: EntityTable, row: Record<string, unknown>) {
    this.applyRemote(t, { ...row, server_seq: null });
    this.db.prepare(`UPDATE ${t} SET server_seq = ? WHERE id = ?`).run(this.nextServerSeq(), row.id);
  }

  raw(t: EntityTable, id: string): Record<string, unknown> | null {
    assertTable(t);
    return (this.db.prepare(`SELECT * FROM ${t} WHERE id = ?`).get(id) as Record<string, unknown>) ?? null;
  }
}

// ---------------------------------------------------------------------------------------------- audit
export interface AuditInput { user_id: string | null; org_id: string | null; action: string; entity?: string | null; entity_id?: string | null; details?: Record<string, unknown> }
const GENESIS = '0'.repeat(64);
const SECRET_KEYS = /pass|secret|token|key|otp|mfa|cookie|authorization/i;

/** Retire toute valeur ressemblant à un secret avant journalisation. */
export function redact(v: unknown, depth = 0): unknown {
  if (depth > 4) return '[…]';
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => redact(x, depth + 1));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET_KEYS.test(k) ? '[masqué]' : redact(x, depth + 1)]));
  if (typeof v === 'string' && v.length > 500) return v.slice(0, 500) + '…';
  return v;
}

const auditHash = (prev: string, e: { at: string; user_id: string | null; org_id: string | null; action: string; entity: string | null; entity_id: string | null; details: string }) =>
  sha256(prev + '|' + JSON.stringify([e.at, e.user_id, e.org_id, e.action, e.entity, e.entity_id, e.details]));

export function appendAudit(db: DB, a: AuditInput, at = new Date().toISOString()) {
  const prev = (db.prepare('SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1').get() as { hash: string } | undefined)?.hash ?? GENESIS;
  const e = { at, user_id: a.user_id, org_id: a.org_id, action: a.action, entity: a.entity ?? null, entity_id: a.entity_id ?? null, details: JSON.stringify(redact(a.details ?? {})) };
  db.prepare('INSERT INTO audit_log(at, user_id, org_id, action, entity, entity_id, details, prev_hash, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(e.at, e.user_id, e.org_id, e.action, e.entity, e.entity_id, e.details, prev, auditHash(prev, e));
}

export function verifyAudit(db: DB): { ok: boolean; count: number; brokenAt: number | null } {
  let prev = GENESIS; let count = 0;
  for (const r of db.prepare('SELECT * FROM audit_log ORDER BY seq').iterate() as Iterable<any>) {
    count++;
    if (r.prev_hash !== prev || auditHash(prev, r) !== r.hash) return { ok: false, count, brokenAt: r.seq };
    prev = r.hash;
  }
  return { ok: true, count, brokenAt: null };
}
