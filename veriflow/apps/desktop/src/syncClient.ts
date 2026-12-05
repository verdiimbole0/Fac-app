// Client de synchronisation du poste (indépendant d'Electron, testable) : association au serveur, envoi, réception,
// transfert des pièces jointes. Le jeton d'appareil est stocké dans la base chiffrée (jamais en clair sur disque).
import { applyPull, applyPushResult, collectChanges, type DB, type Veriflow } from '@veriflow/services';

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<any>; text(): Promise<string> }>;

export class SyncError extends Error { constructor(msg: string, public status = 0) { super(msg); } }

/** Seul HTTPS est accepté, sauf boucle locale (tests et serveur installé sur le poste). */
export function normalizeServerUrl(u: string): string {
  let url: URL;
  try { url = new URL(u.trim()); } catch { throw new SyncError('Adresse de serveur invalide.'); }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new SyncError('Le serveur doit être joint en HTTPS.');
  if (url.username || url.password) throw new SyncError('L\'adresse ne doit pas contenir d\'identifiants.');
  return url.origin;
}

interface State { org_id: string; server_url: string; last_pull_seq: number; data: string }
const getState = (db: DB, orgId: string) => db.prepare('SELECT org_id, server_url, last_pull_seq, data FROM sync_state WHERE org_id = ?').get(orgId) as State | undefined;
const token = (st: State) => (JSON.parse(st.data).device_token as string | undefined) ?? '';

async function req(fetch: Fetch, url: string, init: { method?: string; token?: string; body?: unknown }, timeoutMs = 30_000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: init.method ?? 'GET', headers: { 'content-type': 'application/json', accept: 'application/json', ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) }, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: ctl.signal });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new SyncError(body?.error?.message ?? `Erreur serveur (${r.status}).`, r.status);
    return body;
  } catch (e) {
    if (e instanceof SyncError) throw e;
    throw new SyncError('Serveur injoignable (hors ligne ?).');
  } finally { clearTimeout(t); }
}

export async function ping(fetch: Fetch, serverUrl: string): Promise<boolean> {
  try { await req(fetch, `${serverUrl}/api/v1/health`, {}, 4000); return true; } catch { return false; }
}

/**
 * Associe le poste à une organisation du serveur. Si l'organisation existe déjà sur ce poste, elle est publiée
 * (créée sur le serveur au premier envoi) ; sinon le poste rejoint une organisation existante du serveur et
 * l'utilisateur local `localUserId` reçoit localement le rôle accordé par le serveur.
 */
export async function linkOrg(svc: Veriflow, fetch: Fetch, p: { orgId: string; serverUrl: string; username: string; password: string; totp?: string; deviceName: string; localUserId?: string }) {
  const base = normalizeServerUrl(p.serverUrl);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(p.orgId)) throw new SyncError('Identifiant d\'organisation invalide.');
  const org = svc.db.prepare('SELECT data FROM organizations WHERE id = ? AND deleted_at IS NULL').get(p.orgId) as { data: string } | undefined;
  const r = await req(fetch, `${base}/api/v1/sync/link`, { method: 'POST', body: { username: p.username, password: p.password, totp: p.totp || undefined, orgId: p.orgId, orgName: org ? JSON.parse(org.data).name : undefined, deviceName: p.deviceName } });
  if (!org && p.localUserId) {
    const has = svc.db.prepare('SELECT 1 FROM memberships WHERE org_id = ? AND user_id = ? AND deleted_at IS NULL').get(p.orgId, p.localUserId);
    const localRole = r.role === 'admin_systeme' ? 'admin_org' : r.role;
    if (!has) svc.repo.insert('memberships', { org_id: p.orgId, data: { via: 'sync.link' }, cols: { user_id: p.localUserId, role: localRole } }, p.localUserId);
  }
  svc.db.prepare('INSERT INTO sync_state(org_id, server_url, last_pull_seq, data) VALUES (?, ?, 0, ?) ON CONFLICT(org_id) DO UPDATE SET server_url = excluded.server_url, data = excluded.data, last_error = NULL')
    .run(p.orgId, base, JSON.stringify({ device_token: r.deviceToken, device_id: r.deviceId, role: r.role, linked_at: new Date().toISOString() }));
  return { role: r.role, created: !!r.created };
}

export function unlinkOrg(db: DB, orgId: string) { db.prepare('DELETE FROM sync_state WHERE org_id = ?').run(orgId); }

/** Une passe complète : envoi (par lots), pièces jointes, réception. Ne résout jamais un conflit automatiquement. */
export async function syncOrg(svc: Veriflow, fetch: Fetch, orgId: string) {
  const st = getState(svc.db, orgId);
  if (!st) throw new SyncError('Organisation non associée à un serveur.');
  const tok = token(st);
  const now = () => new Date().toISOString();
  const stats = { pushed: 0, conflicts: 0, pulled: 0, blobsUp: 0, blobsDown: 0 };
  try {
    // 1. envoi
    for (let round = 0; round < 50; round++) {
      const changes = collectChanges(svc.db, orgId, 300);
      if (!changes.length) break;
      // Les pièces sont envoyées AVANT leur ligne : le serveur n'accepte une pièce que si son contenu est présent.
      for (const ch of changes.filter((c) => c.tbl === 'attachments' && !c.row.deleted_at)) {
        if (!svc.store.has(ch.row.id)) continue;
        await req(fetch, `${st.server_url}/api/v1/sync/blob`, { method: 'POST', token: tok, body: { orgId, id: ch.row.id, contentBase64: svc.store.get(ch.row.id).toString('base64') } }, 120_000);
        stats.blobsUp++;
      }
      const res = await req(fetch, `${st.server_url}/api/v1/sync/push`, { method: 'POST', token: tok, body: { orgId, changes: changes.map((c) => ({ ...c, row: { ...c.row, data: typeof c.row.data === 'string' ? JSON.parse(c.row.data as string) : c.row.data } })) } }, 120_000);
      applyPushResult(svc.db, orgId, changes, res);
      stats.pushed += res.accepted.length; stats.conflicts += res.conflicts.length;
      if (!res.accepted.length) break; // tout est en conflit : on s'arrête pour laisser l'utilisateur trancher
    }
    svc.db.prepare('UPDATE sync_state SET last_push_at = ? WHERE org_id = ?').run(now(), orgId);
    // 2. réception
    for (let round = 0; round < 200; round++) {
      const cur = getState(svc.db, orgId)!;
      const r = await req(fetch, `${st.server_url}/api/v1/sync/pull?orgId=${encodeURIComponent(orgId)}&since=${cur.last_pull_seq}`, { token: tok }, 120_000);
      const ap = applyPull(svc.db, orgId, r.rows, r.lastSeq);
      stats.pulled += ap.applied; stats.conflicts += ap.conflicts;
      for (const x of r.rows.filter((y: any) => y.tbl === 'attachments' && !y.row.deleted_at)) {
        if (svc.store.has(x.row.id)) continue;
        const b = await req(fetch, `${st.server_url}/api/v1/sync/blob?orgId=${encodeURIComponent(orgId)}&id=${encodeURIComponent(x.row.id)}`, { token: tok }, 120_000);
        const buf = Buffer.from(b.contentBase64, 'base64');
        const { createHash } = await import('node:crypto');
        if (createHash('sha256').update(buf).digest('hex') !== x.row.sha256) throw new SyncError('Pièce jointe reçue altérée (empreinte incorrecte).');
        svc.store.put(x.row.id, buf); stats.blobsDown++;
      }
      if (!r.more) break;
    }
    svc.db.prepare('UPDATE sync_state SET last_pull_at = ?, last_error = NULL WHERE org_id = ?').run(now(), orgId);
    return stats;
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Erreur de synchronisation';
    svc.db.prepare('UPDATE sync_state SET last_error = ? WHERE org_id = ?').run(msg.slice(0, 300), orgId);
    if (e instanceof SyncError && (e.status === 401 || e.status === 403)) throw new SyncError('Appareil non autorisé ou révoqué : associez à nouveau l\'organisation.', e.status);
    throw e;
  }
}

export function linkedOrgs(db: DB): string[] { return (db.prepare('SELECT org_id FROM sync_state').all() as { org_id: string }[]).map((r) => r.org_id); }
