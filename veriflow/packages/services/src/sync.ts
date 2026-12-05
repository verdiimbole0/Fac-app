// Synchronisation local-first : envoi des modifications locales avec version de base (contrôle optimiste),
// réception des modifications serveur par numéro de séquence. Un conflit n'est JAMAIS résolu silencieusement :
// il est enregistré et présenté à l'utilisateur (garder ma version / garder la version serveur).
import type { DB } from './db';
import { ENTITY_TABLES, type EntityTable } from './migrations';
import { assertTable, colsOf, Repo } from './repo';
import { randomId, sha256 } from './crypto';
import { can, type Permission, type Role } from '@veriflow/core';

/** Tables synchronisées (les adhésions/rôles sont gérés en ligne uniquement : jamais poussées par un poste). */
export const SYNC_TABLES = ENTITY_TABLES.filter((t) => t !== 'memberships') as EntityTable[];

/** Permission exigée côté serveur pour accepter l'envoi d'une table. */
export const PUSH_PERMISSION: Record<string, Permission[]> = {
  organizations: ['org.manage'], projects: ['org.manage'], funders: ['org.manage'], budget_lines: ['org.manage'],
  missions: ['mission.manage', 'rules.run'], assessments: ['assessment.edit'], samples: ['assessment.edit'], corrections: ['assessment.edit'],
  imports: ['import.run'], records: ['import.run'], anomalies: ['anomaly.triage', 'rules.run'], findings: ['finding.edit', 'management.respond'],
  action_plans: ['action.edit', 'management.respond'], attachments: ['attachment.add'], report_templates: ['templates.manage'],
  reports: ['report.generate'], org_settings: ['rules.configure', 'templates.manage'],
};

export type Row = Record<string, unknown> & { id: string; org_id: string; version: number };
export interface Change { tbl: EntityTable; row: Row; base: number | null }
export interface PushResult { accepted: { tbl: string; id: string; version: number; server_seq: number }[]; conflicts: { tbl: string; id: string; remote: Row | null; reason: string }[] }

// ------------------------------------------------------------------------------------------------ côté poste
export function pendingCount(db: DB, orgId: string): number {
  return (db.prepare("SELECT count(DISTINCT tbl || entity_id) n FROM change_log WHERE org_id = ? AND tbl != 'memberships'").get(orgId) as { n: number }).n;
}

export function collectChanges(db: DB, orgId: string, limit = 500): Change[] {
  const rows = db.prepare("SELECT tbl, entity_id, max(seq) seq FROM change_log WHERE org_id = ? AND tbl != 'memberships' GROUP BY tbl, entity_id ORDER BY seq LIMIT ?").all(orgId, limit) as { tbl: string; entity_id: string }[];
  const base = db.prepare('SELECT version FROM sync_base WHERE tbl = ? AND entity_id = ?');
  const out: Change[] = [];
  for (const r of rows) {
    assertTable(r.tbl);
    const row = db.prepare(`SELECT * FROM ${r.tbl} WHERE id = ?`).get(r.entity_id) as Row | undefined;
    if (!row) { db.prepare('DELETE FROM change_log WHERE tbl = ? AND entity_id = ?').run(r.tbl, r.entity_id); continue; } // purgé localement
    out.push({ tbl: r.tbl, row, base: (base.get(r.tbl, r.entity_id) as { version: number } | undefined)?.version ?? null });
  }
  return out;
}

/** Applique la réponse du serveur à un envoi : versions acceptées, conflits enregistrés. */
export function applyPushResult(db: DB, orgId: string, sent: Change[], res: PushResult, now = new Date().toISOString()) {
  db.transaction(() => {
    for (const a of res.accepted) {
      assertTable(a.tbl);
      const s = sent.find((x) => x.tbl === a.tbl && x.row.id === a.id);
      const cur = db.prepare(`SELECT version FROM ${a.tbl} WHERE id = ?`).get(a.id) as { version: number } | undefined;
      if (s && cur && cur.version === s.row.version) {
        // Pas de modification locale entre-temps : on s'aligne sur la version serveur.
        db.prepare(`UPDATE ${a.tbl} SET version = ?, server_seq = ? WHERE id = ?`).run(a.version, a.server_seq, a.id);
        db.prepare('DELETE FROM change_log WHERE tbl = ? AND entity_id = ?').run(a.tbl, a.id);
      } else {
        db.prepare("DELETE FROM change_log WHERE tbl = ? AND entity_id = ? AND version <= ?").run(a.tbl, a.id, s?.row.version ?? 0);
      }
      db.prepare('INSERT INTO sync_base(tbl, entity_id, version) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET version = excluded.version').run(a.tbl, a.id, a.version);
    }
    for (const c of res.conflicts) {
      const s = sent.find((x) => x.tbl === c.tbl && x.row.id === c.id);
      recordConflict(db, orgId, c.tbl, c.id, s?.row ?? null, c.remote, now, c.reason);
    }
    db.prepare("UPDATE sync_state SET last_push_at = ?, last_error = NULL WHERE org_id = ?").run(now, orgId);
  })();
}

function recordConflict(db: DB, orgId: string, tbl: string, id: string, local: unknown, remote: unknown, now: string, reason: string) {
  const open = db.prepare('SELECT id FROM sync_conflicts WHERE tbl = ? AND entity_id = ? AND resolved_at IS NULL').get(tbl, id) as { id: string } | undefined;
  const payload = [JSON.stringify(local ?? null), JSON.stringify({ row: remote ?? null, reason })];
  if (open) db.prepare('UPDATE sync_conflicts SET local = ?, remote = ?, detected_at = ? WHERE id = ?').run(...payload, now, open.id);
  else db.prepare('INSERT INTO sync_conflicts(id, org_id, tbl, entity_id, local, remote, detected_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(randomId(), orgId, tbl, id, ...payload, now);
}

/** Applique les lignes reçues du serveur. Une ligne modifiée localement ET côté serveur devient un conflit. */
export function applyPull(db: DB, orgId: string, rows: { tbl: string; row: Row }[], lastSeq: number, now = new Date().toISOString()): { applied: number; conflicts: number } {
  const repo = new Repo(db, { mode: 'client' });
  let applied = 0, conflicts = 0;
  db.transaction(() => {
    for (const { tbl, row } of rows) {
      if (!(SYNC_TABLES as string[]).includes(tbl) || row.org_id !== orgId) continue; // défense : rien hors organisation
      assertTable(tbl);
      const pending = db.prepare('SELECT 1 FROM change_log WHERE tbl = ? AND entity_id = ? LIMIT 1').get(tbl, row.id);
      const base = (db.prepare('SELECT version FROM sync_base WHERE tbl = ? AND entity_id = ?').get(tbl, row.id) as { version: number } | undefined)?.version ?? null;
      if (pending) {
        if (base === row.version) continue; // écho de notre propre version de base
        const local = db.prepare(`SELECT * FROM ${tbl} WHERE id = ?`).get(row.id) as Row;
        if (local && sameContent(local, row)) { applyRemote(repo, tbl, row); db.prepare('DELETE FROM change_log WHERE tbl = ? AND entity_id = ?').run(tbl, row.id); }
        else { recordConflict(db, orgId, tbl, row.id, local, row, now, 'Modifié sur ce poste et sur le serveur'); conflicts++; continue; }
      } else applyRemote(repo, tbl, row);
      db.prepare('INSERT INTO sync_base(tbl, entity_id, version) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET version = excluded.version').run(tbl, row.id, row.version);
      applied++;
    }
    db.prepare('UPDATE sync_state SET last_pull_seq = max(last_pull_seq, ?), last_pull_at = ?, last_error = NULL WHERE org_id = ?').run(lastSeq, now, orgId);
  })();
  return { applied, conflicts };
}

function applyRemote(repo: Repo, tbl: EntityTable, row: Row) {
  const clean: Record<string, unknown> = {};
  for (const c of colsOf(tbl)) clean[c] = row[c] ?? null;
  repo.applyRemote(tbl, clean);
}

function sameContent(a: Row, b: Row) {
  const norm = (r: Row) => JSON.stringify([typeof r.data === 'string' ? JSON.parse(r.data as string) : r.data, r.deleted_at ?? null]);
  return norm(a) === norm(b);
}

export function listConflicts(db: DB, orgId: string) {
  return (db.prepare('SELECT * FROM sync_conflicts WHERE org_id = ? AND resolved_at IS NULL ORDER BY detected_at').all(orgId) as any[])
    .map((c) => ({ ...c, local: JSON.parse(c.local), remote: JSON.parse(c.remote) }));
}

/** Résolution explicite d'un conflit par l'utilisateur. */
export function resolveConflict(db: DB, conflictId: string, choice: 'keep_local' | 'keep_remote', userId: string, now = new Date().toISOString()) {
  const c = db.prepare('SELECT * FROM sync_conflicts WHERE id = ? AND resolved_at IS NULL').get(conflictId) as any;
  if (!c) throw new Error('Conflit introuvable ou déjà résolu.');
  assertTable(c.tbl);
  const remote = JSON.parse(c.remote).row as Row | null;
  const repo = new Repo(db, { mode: 'client' });
  db.transaction(() => {
    if (choice === 'keep_remote') {
      if (remote) applyRemote(repo, c.tbl, remote);
      db.prepare('DELETE FROM change_log WHERE tbl = ? AND entity_id = ?').run(c.tbl, c.entity_id);
    } else {
      // Ma version sera renvoyée en prenant la version serveur comme base (elle la remplace en connaissance de cause).
      const local = db.prepare(`SELECT org_id, version FROM ${c.tbl} WHERE id = ?`).get(c.entity_id) as { org_id: string; version: number } | undefined;
      if (local) db.prepare('INSERT INTO change_log(tbl, entity_id, org_id, version, at) VALUES (?, ?, ?, ?, ?)').run(c.tbl, c.entity_id, local.org_id, local.version, now);
    }
    if (remote) db.prepare('INSERT INTO sync_base(tbl, entity_id, version) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET version = excluded.version').run(c.tbl, c.entity_id, remote.version);
    db.prepare('UPDATE sync_conflicts SET resolved_at = ?, resolution = ?, resolved_by = ? WHERE id = ?').run(now, choice, userId, conflictId);
  })();
}

// ------------------------------------------------------------------------------------------------ côté serveur
const MAX_ROW_BYTES = 2 * 1024 * 1024;

/** Accepte ou refuse chaque modification envoyée par un poste (le serveur est la référence des versions). */
export function serverApplyPush(db: DB, orgId: string, role: Role, changes: Change[]): PushResult {
  const repo = new Repo(db, { mode: 'server' });
  const res: PushResult = { accepted: [], conflicts: [] };
  db.transaction(() => {
    for (const ch of changes) {
      const tbl = ch.tbl as string;
      const id = String(ch.row?.id ?? '');
      const refuse = (reason: string) => res.conflicts.push({ tbl, id, remote: null, reason });
      if (!(SYNC_TABLES as string[]).includes(tbl)) { refuse('Table non synchronisable'); continue; }
      if (!/^[0-9a-f-]{36}$/.test(id) || ch.row.org_id !== orgId) { refuse('Ligne hors organisation'); continue; }
      if (tbl === 'organizations' && id !== orgId) { refuse('Organisation incohérente'); continue; }
      if (!PUSH_PERMISSION[tbl].some((p) => can(role, p))) { refuse('Permission insuffisante pour cette donnée'); continue; }
      const dataStr = typeof ch.row.data === 'string' ? ch.row.data : JSON.stringify(ch.row.data ?? {});
      if (dataStr.length > MAX_ROW_BYTES) { refuse('Ligne trop volumineuse'); continue; }
      try { const d = JSON.parse(dataStr); if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error(); } catch { refuse('Données JSON invalides'); continue; }
      if (ch.row.mission_id) {
        const m = db.prepare('SELECT org_id FROM missions WHERE id = ?').get(ch.row.mission_id) as { org_id: string } | undefined;
        const isSelf = tbl === 'missions' && ch.row.mission_id === id;
        if (!isSelf && (!m || m.org_id !== orgId)) { refuse('Mission inconnue sur le serveur (envoyez d\'abord la mission)'); continue; }
      }
      assertTable(tbl);
      const cur = db.prepare(`SELECT * FROM ${tbl} WHERE id = ?`).get(id) as Row | undefined;
      if (cur && cur.org_id !== orgId) { refuse('Identifiant déjà utilisé ailleurs'); continue; }
      if ((cur?.version ?? null) !== ch.base) { res.conflicts.push({ tbl, id, remote: cur ? { ...cur, data: JSON.parse(cur.data as string) } : null, reason: cur ? 'Version serveur plus récente' : 'Élément absent du serveur' }); continue; }
      const version = (cur?.version ?? 0) + 1;
      const row: Record<string, unknown> = {};
      for (const c of colsOf(tbl)) row[c] = ch.row[c] ?? null;
      row.data = dataStr; row.version = version;
      repo.applyPushed(tbl, row);
      const seq = (db.prepare(`SELECT server_seq FROM ${tbl} WHERE id = ?`).get(id) as { server_seq: number }).server_seq;
      res.accepted.push({ tbl, id, version, server_seq: seq });
    }
  })();
  return res;
}

export function serverPull(db: DB, orgId: string, since: number, limit = 2000): { rows: { tbl: string; row: Row }[]; lastSeq: number; more: boolean } {
  const all: { tbl: string; row: Row }[] = [];
  for (const t of SYNC_TABLES) {
    for (const r of db.prepare(`SELECT * FROM ${t} WHERE org_id = ? AND server_seq > ? ORDER BY server_seq LIMIT ?`).all(orgId, since, limit + 1) as Row[]) all.push({ tbl: t, row: { ...r, data: JSON.parse(r.data as string) } });
  }
  all.sort((a, b) => Number(a.row.server_seq) - Number(b.row.server_seq));
  const page = all.slice(0, limit);
  return { rows: page, lastSeq: page.length ? Number(page[page.length - 1].row.server_seq) : since, more: all.length > limit };
}

export const blobHash = sha256;
