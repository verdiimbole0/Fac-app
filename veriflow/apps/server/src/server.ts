// Serveur en ligne VERIFLOW (Fastify). Expose la MÊME couche de services que le poste (validation, autorisation,
// audit), l'interface web, et l'API de synchronisation des postes.
// Sécurité : Argon2id + verrouillage progressif, double authentification TOTP (anti-rejeu), sessions opaques
// révocables (empreinte stockée), cookies HttpOnly/Secure/SameSite=Strict, jeton anti-CSRF, limitation de débit,
// en-têtes de sécurité (CSP, HSTS…), base SQLCipher dont la clé dérive d'un secret fourni par l'environnement.
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import {
  base32Encode, createVeriflow, hkdf, openDatabase, randomId, serverApplyPush, serverPull, toPublicError, verifyPassword, verifyTotp, totp,
  hashPassword, createLocalUser, appendAudit, type DB, type Session, type Veriflow, type Change,
} from '@veriflow/services';
import { can, type Role } from '@veriflow/core';

export interface ServerOptions {
  dataDir: string;
  masterKey: Buffer;            // 32 octets minimum, fourni par VERIFLOW_SERVER_MASTER_KEY (jamais dans le code)
  webDir?: string | null;
  secureCookies: boolean;       // false uniquement pour les tests en boucle locale
  trustProxy?: boolean;
  logger?: boolean;
  appVersion?: string;
  rateLimit?: { max: number; loginMax: number };
}

const SESSION_IDLE_MS = 30 * 60_000;
const SESSION_MAX_MS = 12 * 3600_000;
const MAX_FREE_FAILS = 5;
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('base64url');

const CONTROL_SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, csrf TEXT NOT NULL, user_id TEXT NOT NULL, label TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL, revoked_at INTEGER);
CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL, org_id TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL, last_seen INTEGER, revoked_at INTEGER);
CREATE TABLE IF NOT EXISTS mfa (user_id TEXT PRIMARY KEY, secret TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0, last_step INTEGER NOT NULL DEFAULT 0);
`;

export interface Server { app: FastifyInstance; svc: Veriflow; control: DB; close(): Promise<void> }

export async function buildServer(o: ServerOptions): Promise<Server> {
  if (o.masterKey.length < 32) throw new Error('VERIFLOW_SERVER_MASTER_KEY doit contenir au moins 32 octets (64 caractères hexadécimaux).');
  mkdirSync(o.dataDir, { recursive: true, mode: 0o700 });
  const db = openDatabase(path.join(o.dataDir, 'veriflow-server.db'), hkdf(o.masterKey, 'veriflow:server-db'));
  const control = openDatabase(path.join(o.dataDir, 'veriflow-control.db'), hkdf(o.masterKey, 'veriflow:control-db'), { skipMigrations: true });
  control.exec(CONTROL_SCHEMA);
  const svc = createVeriflow({ db, mode: 'server', attachmentsDir: path.join(o.dataDir, 'attachments'), host: { appVersion: o.appVersion ?? 'server', ai: null } });

  const app = Fastify({
    logger: o.logger ? { level: 'info', redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'] } : false,
    bodyLimit: 1024 * 1024, trustProxy: !!o.trustProxy, // 1 Mio par défaut ; limite élevée seulement sur les routes authentifiées qui transportent des fichiers
  });
  await app.register(rateLimit, { global: true, max: o.rateLimit?.max ?? 600, timeWindow: '1 minute' });

  // ---------------------------------------------------------------- en-têtes de sécurité et erreurs
  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('cross-origin-opener-policy', 'same-origin');
    reply.header('cross-origin-resource-policy', 'same-origin');
    reply.header('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    if (o.secureCookies) reply.header('strict-transport-security', 'max-age=31536000; includeSubDomains');
    if (String(reply.getHeader('content-type') ?? '').includes('json')) reply.header('cache-control', 'no-store');
    return payload;
  });
  app.setErrorHandler((err: any, _req, reply) => {
    if (err.statusCode === 429) return reply.code(429).send({ ok: false, error: { code: 'rate_limited', message: 'Trop de requêtes : réessayez dans un instant.' } });
    if (err.statusCode === 413) return reply.code(413).send({ ok: false, error: { code: 'invalid', message: 'Contenu trop volumineux.' } });
    if (err instanceof z.ZodError) return reply.code(400).send({ ok: false, error: { code: 'invalid', message: err.issues.map((i) => i.message).join(' ; ') } });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ ok: false, error: { code: err.code ?? 'invalid', message: err.publicMessage ?? 'Requête invalide.' } });
    app.log.error(err);
    return reply.code(500).send({ ok: false, error: { code: 'error', message: 'Erreur interne.' } });
  });
  const httpError = (statusCode: number, code: string, publicMessage: string) => Object.assign(new Error(publicMessage), { statusCode, code, publicMessage });

  // ---------------------------------------------------------------- authentification
  const users = {
    byName: (u: string) => db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(u) as any,
    byId: (id: string) => db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any,
  };
  const dummyHash = await hashPassword(randomBytes(16).toString('hex'));

  /** Vérifie identifiant + mot de passe (+ TOTP si activé). Verrouillage progressif, temps de réponse homogène. */
  async function authenticate(username: string, password: string, code?: string): Promise<{ user: any } | { mfaRequired: true }> {
    const u = users.byName(username);
    const now = Date.now();
    if (u?.locked_until && Date.parse(u.locked_until) > now) { await verifyPassword(dummyHash, password); throw httpError(423, 'locked', 'Compte temporairement verrouillé après plusieurs échecs. Réessayez plus tard.'); }
    const ok = await verifyPassword(u?.password_hash ?? dummyHash, password);
    if (!u || !ok || u.disabled) {
      if (u && !ok) {
        const f = (u.failed_attempts ?? 0) + 1;
        const lock = f >= MAX_FREE_FAILS ? new Date(now + Math.min(60, 2 ** (f - MAX_FREE_FAILS)) * 60_000).toISOString() : null;
        db.prepare('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(f, lock, u.id);
      }
      appendAudit(db, { user_id: u?.id ?? null, org_id: null, action: 'auth.failed', details: { username: username.slice(0, 100) } });
      throw httpError(401, 'bad_credentials', 'Identifiant ou mot de passe incorrect.');
    }
    const m = control.prepare('SELECT * FROM mfa WHERE user_id = ? AND enabled = 1').get(u.id) as any;
    if (m) {
      if (!code) return { mfaRequired: true };
      const step = Math.floor(now / 30000);
      const match = [-1, 0, 1].map((w) => step + w).find((s) => totp(m.secret, s * 30000) === code);
      if (match === undefined || match <= m.last_step || !verifyTotp(m.secret, code, match * 30000)) {
        // Même verrouillage progressif que pour le mot de passe : borne la recherche exhaustive du code à 6 chiffres.
        const f = (u.failed_attempts ?? 0) + 1;
        const lock = f >= MAX_FREE_FAILS ? new Date(now + Math.min(60, 2 ** (f - MAX_FREE_FAILS)) * 60_000).toISOString() : null;
        db.prepare('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(f, lock, u.id);
        appendAudit(db, { user_id: u.id, org_id: null, action: 'auth.failed', details: { username: u.username, factor: 'totp' } });
        throw httpError(401, 'bad_credentials', 'Code de vérification invalide ou déjà utilisé.');
      }
      control.prepare('UPDATE mfa SET last_step = ? WHERE user_id = ?').run(match, u.id);
    }
    db.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login_at = ? WHERE id = ?').run(new Date(now).toISOString(), u.id);
    return { user: u };
  }

  const cookieOpts = `Path=/; HttpOnly; SameSite=Strict${o.secureCookies ? '; Secure' : ''}`;
  const cookieName = o.secureCookies ? '__Host-vf_session' : 'vf_session';
  function cookies(req: FastifyRequest): Record<string, string> {
    const out: Record<string, string> = {};
    for (const part of String(req.headers.cookie ?? '').split(';')) { const i = part.indexOf('='); if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* valeur mal encodée : ignorée */ } } }
    return out;
  }
  function sessionOf(req: FastifyRequest): { row: any; session: Session } | null {
    const t = cookies(req)[cookieName];
    if (!t || t.length > 200) return null;
    const row = control.prepare('SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL').get(sha(t)) as any;
    const now = Date.now();
    if (!row || now - row.last_seen > SESSION_IDLE_MS || now - row.created_at > SESSION_MAX_MS) return null;
    const u = users.byId(row.user_id);
    if (!u || u.disabled) return null;
    control.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').run(now, row.id);
    return { row, session: { userId: u.id, username: u.username, displayName: u.display_name, isSystemAdmin: !!u.is_system_admin } };
  }
  function requireSession(req: FastifyRequest, csrf = true) {
    const s = sessionOf(req);
    if (!s) throw httpError(401, 'unauthenticated', 'Session expirée : reconnectez-vous.');
    if (csrf) {
      const h = String(req.headers['x-csrf-token'] ?? '');
      if (!h || h !== s.row.csrf || cookies(req).vf_csrf !== s.row.csrf) throw httpError(403, 'forbidden', 'Jeton anti-CSRF invalide.');
    }
    return s;
  }
  /** Défense supplémentaire : refuse les requêtes d'écriture provenant d'une autre origine. */
  app.addHook('preHandler', async (req) => {
    if (req.method === 'GET' || req.method === 'HEAD') return;
    const origin = req.headers.origin;
    if (origin === undefined) return;
    let host: string | null = null;
    try { host = new URL(origin).host; } catch { /* « null » ou valeur invalide */ }
    if (!host || !req.headers.host || host !== req.headers.host) throw httpError(403, 'forbidden', 'Origine non autorisée.');
  });

  // ---------------------------------------------------------------- routes publiques
  app.get('/api/v1/health', async () => ({ ok: true, service: 'veriflow', version: o.appVersion ?? 'server' }));

  const loginLimit = { config: { rateLimit: { max: o.rateLimit?.loginMax ?? 10, timeWindow: '1 minute' } } };
  app.post('/api/v1/host/login', loginLimit, async (req, reply) => {
    const p = z.object({ username: z.string().min(1).max(100), password: z.string().min(1).max(200), totp: z.string().max(10).optional().default('') }).strict().parse(req.body);
    const r = await authenticate(p.username, p.password, p.totp || undefined);
    if ('mfaRequired' in r) return { ok: true, result: { mfaRequired: true } };
    const t = token(); const csrf = token(); const now = Date.now();
    control.prepare('INSERT INTO sessions(id, token_hash, csrf, user_id, label, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?)').run(randomId(), sha(t), csrf, r.user.id, String(req.headers['user-agent'] ?? 'Navigateur').slice(0, 120), now, now);
    reply.header('set-cookie', [`${cookieName}=${t}; ${cookieOpts}; Max-Age=${SESSION_MAX_MS / 1000}`, `vf_csrf=${csrf}; Path=/; SameSite=Strict${o.secureCookies ? '; Secure' : ''}; Max-Age=${SESSION_MAX_MS / 1000}`]);
    appendAudit(db, { user_id: r.user.id, org_id: null, action: 'auth.login', details: { ip: req.ip } });
    return { ok: true, result: { ok: true } };
  });

  // ---------------------------------------------------------------- actions d'hôte (session web)
  const hostActions: Record<string, (req: FastifyRequest, reply: FastifyReply, p: any) => Promise<unknown> | unknown> = {
    state: (req) => { const s = sessionOf(req); return { stage: s ? 'authenticated' : 'login', appVersion: o.appVersion ?? 'server' }; },
    logout: (req, reply) => {
      const s = sessionOf(req);
      if (s) control.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(Date.now(), s.row.id);
      reply.header('set-cookie', [`${cookieName}=; ${cookieOpts}; Max-Age=0`, `vf_csrf=; Path=/; Max-Age=0`]);
      return { ok: true };
    },
    activity: () => ({ ok: true }),
    'net.status': () => ({ online: true }),
    'mfa.status': (req) => { const s = requireSession(req); return { enabled: !!(control.prepare('SELECT enabled FROM mfa WHERE user_id = ?').get(s.session.userId) as any)?.enabled }; },
    'mfa.setup': (req) => {
      const s = requireSession(req);
      if ((control.prepare('SELECT enabled FROM mfa WHERE user_id = ?').get(s.session.userId) as any)?.enabled) throw httpError(400, 'invalid', 'La double authentification est déjà activée.');
      const secret = base32Encode(randomBytes(20));
      control.prepare('INSERT INTO mfa(user_id, secret, enabled) VALUES (?, ?, 0) ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, enabled = 0').run(s.session.userId, secret);
      return { secret, uri: `otpauth://totp/VERIFLOW:${encodeURIComponent(s.session.username)}?secret=${secret}&issuer=VERIFLOW&digits=6&period=30` };
    },
    'mfa.enable': (req, _r, p) => {
      const s = requireSession(req);
      const { code } = z.object({ code: z.string().max(10) }).strict().parse(p);
      const m = control.prepare('SELECT * FROM mfa WHERE user_id = ?').get(s.session.userId) as any;
      if (!m || !verifyTotp(m.secret, code)) throw httpError(400, 'invalid', 'Code invalide : vérifiez l\'heure de votre téléphone.');
      control.prepare('UPDATE mfa SET enabled = 1, last_step = ? WHERE user_id = ?').run(Math.floor(Date.now() / 30000), s.session.userId);
      return { ok: true };
    },
    'mfa.disable': async (req, _r, p) => {
      const s = requireSession(req);
      const { password } = z.object({ password: z.string().max(200) }).strict().parse(p);
      if (!(await verifyPassword(users.byId(s.session.userId).password_hash, password))) throw httpError(403, 'reauth_required', 'Mot de passe incorrect.');
      control.prepare('DELETE FROM mfa WHERE user_id = ?').run(s.session.userId);
      return { ok: true };
    },
    'sessions.list': (req) => {
      const s = requireSession(req);
      const now = Date.now();
      const sessions = (control.prepare('SELECT id, label, created_at, last_seen FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_seen DESC').all(s.session.userId) as any[])
        .filter((x) => now - x.last_seen <= SESSION_IDLE_MS && now - x.created_at <= SESSION_MAX_MS)
        .map((x) => ({ id: x.id, label: x.label, created_at: new Date(x.created_at).toISOString(), last_seen_at: new Date(x.last_seen).toISOString(), current: x.id === s.row.id }));
      const devices = (control.prepare('SELECT id, name, created_at, last_seen FROM devices WHERE user_id = ? AND revoked_at IS NULL').all(s.session.userId) as any[])
        .map((d) => ({ id: d.id, label: `Poste : ${d.name}`, created_at: new Date(d.created_at).toISOString(), last_seen_at: d.last_seen ? new Date(d.last_seen).toISOString() : null, current: false }));
      return [...sessions, ...devices];
    },
    'sessions.revoke': (req, _r, p) => {
      const s = requireSession(req);
      const { id } = z.object({ id: z.string().max(60) }).strict().parse(p);
      const now = Date.now();
      const a = control.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?').run(now, id, s.session.userId).changes;
      const b = control.prepare('UPDATE devices SET revoked_at = ? WHERE id = ? AND user_id = ?').run(now, id, s.session.userId).changes;
      if (!a && !b) throw httpError(404, 'not_found', 'Session introuvable.');
      return { ok: true };
    },
  };
  app.post<{ Params: { action: string } }>('/api/v1/host/:action', async (req, reply) => {
    const a = req.params.action;
    if (!Object.hasOwn(hostActions, a)) throw httpError(404, 'not_found', 'Action inconnue.');
    const needsCsrf = !['state', 'activity', 'net.status'].includes(a);
    if (needsCsrf && a !== 'logout') requireSession(req);
    return { ok: true, result: await hostActions[a](req, reply, req.body ?? {}) };
  });

  // ---------------------------------------------------------------- API métier (mêmes méthodes que le poste)
  const DESKTOP_ONLY = new Set(['users.create', 'users.setDisabled', 'users.resetPassword']); // gérées ci-dessous avec révocation des sessions
  const FILE_BODY = { bodyLimit: 36 * 1024 * 1024 }; // fichier de 25 Mio maximum, encodé en base64
  app.post<{ Params: { method: string } }>('/api/v1/rpc/:method', FILE_BODY, async (req, reply) => {
    const s = requireSession(req);
    const name = req.params.method;
    const r = await svc.call(name, req.body ?? {}, s.session);
    if (r.ok && DESKTOP_ONLY.has(name) && name !== 'users.create') {
      const userId = (req.body as any)?.userId;
      if (userId) { control.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(Date.now(), userId); control.prepare('UPDATE devices SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(Date.now(), userId); }
    }
    if (r.ok && name === 'users.changePassword') // les autres sessions et postes de l'utilisateur doivent se reconnecter
      control.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL').run(Date.now(), s.session.userId, s.row.id);
    if (!r.ok) {
      const code = r.error.code;
      reply.code(code === 'forbidden' ? 403 : code === 'not_found' ? 404 : code === 'conflict' ? 409 : code === 'reauth_required' ? 403 : code === 'error' ? 500 : 400);
    }
    return r;
  });

  // ---------------------------------------------------------------- synchronisation des postes
  const roleOf = (userId: string, orgId: string): Role | null => {
    const u = users.byId(userId);
    if (!u || u.disabled) return null;
    if (u.is_system_admin) return 'admin_systeme';
    return ((db.prepare('SELECT role FROM memberships WHERE org_id = ? AND user_id = ? AND deleted_at IS NULL').get(orgId, userId) as any)?.role ?? null) as Role | null;
  };
  function device(req: FastifyRequest, orgId: string) {
    const h = String(req.headers.authorization ?? '');
    const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(h);
    if (!m) throw httpError(401, 'unauthenticated', 'Jeton d\'appareil requis.');
    const d = control.prepare('SELECT * FROM devices WHERE token_hash = ? AND revoked_at IS NULL').get(sha(m[1])) as any;
    if (!d) throw httpError(401, 'unauthenticated', 'Appareil inconnu ou révoqué.');
    if (d.org_id !== orgId) throw httpError(403, 'forbidden', 'Appareil non associé à cette organisation.');
    const role = roleOf(d.user_id, orgId);
    if (!role) throw httpError(403, 'forbidden', 'Accès à cette organisation retiré.');
    control.prepare('UPDATE devices SET last_seen = ? WHERE id = ?').run(Date.now(), d.id);
    return { d, role };
  }
  const zUuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

  app.post('/api/v1/sync/link', loginLimit, async (req) => {
    const p = z.object({ username: z.string().min(1).max(100), password: z.string().min(1).max(200), totp: z.string().max(10).optional(), orgId: zUuid, orgName: z.string().max(200).optional(), deviceName: z.string().max(120) }).strict().parse(req.body);
    const r = await authenticate(p.username, p.password, p.totp);
    if ('mfaRequired' in r) throw httpError(401, 'mfa_required', 'Code de double authentification requis.');
    const exists = db.prepare('SELECT 1 FROM organizations WHERE id = ?').get(p.orgId) || db.prepare('SELECT 1 FROM memberships WHERE org_id = ? AND deleted_at IS NULL').get(p.orgId);
    let role = roleOf(r.user.id, p.orgId);
    let created = false;
    if (!exists && p.orgName === undefined) throw httpError(404, 'not_found', 'Organisation inconnue du serveur : vérifiez l\'identifiant, ou associez d\'abord le poste qui la détient.');
    if (!exists) {
      // Première association : l'organisation sera créée sur le serveur par l'envoi du poste ; l'utilisateur en devient administrateur.
      svc.repo.insert('memberships', { org_id: p.orgId, data: { added_by: r.user.username, via: 'sync.link' }, cols: { user_id: r.user.id, role: 'admin_org' } }, r.user.id);
      role = 'admin_org'; created = true;
    }
    if (!role) throw httpError(403, 'forbidden', 'Vous n\'êtes pas membre de cette organisation sur le serveur.');
    if (!['admin_systeme', 'admin_org', 'chef_mission', 'auditeur', 'reviseur'].includes(role)) throw httpError(403, 'forbidden', 'Votre rôle ne permet pas la synchronisation d\'un poste.');
    const t = token(); const id = randomId();
    control.prepare('INSERT INTO devices(id, token_hash, user_id, org_id, name, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, sha(t), r.user.id, p.orgId, p.deviceName || 'Poste', Date.now());
    appendAudit(db, { user_id: r.user.id, org_id: p.orgId, action: 'sync.link', entity: 'device', entity_id: id, details: { device: p.deviceName, created } });
    return { deviceToken: t, deviceId: id, role, created };
  });

  app.post('/api/v1/sync/push', FILE_BODY, async (req) => {
    const p = z.object({ orgId: zUuid, changes: z.array(z.object({ tbl: z.string().max(40), row: z.record(z.string(), z.unknown()), base: z.number().int().nullable() }).strict()).max(1000) }).strict().parse(req.body);
    const dev = device(req, p.orgId); const { role } = dev;
    // Une pièce jointe n'est acceptée que si son contenu, déjà reçu, correspond à l'empreinte déclarée.
    const ok: Change[] = []; const refused: { tbl: string; id: string; remote: null; reason: string }[] = [];
    for (const c of p.changes as unknown as Change[]) {
      if (c.tbl === 'attachments' && !c.row.deleted_at) {
        const id = String(c.row.id);
        if (!zUuid.safeParse(id).success || !svc.store.has(id) || sha(svc.store.get(id)) !== c.row.sha256) { refused.push({ tbl: c.tbl, id, remote: null, reason: 'Contenu de la pièce absent ou empreinte incorrecte' }); continue; }
      }
      ok.push(c);
    }
    const r = serverApplyPush(db, p.orgId, role, ok);
    appendAudit(db, { user_id: dev.d.user_id, org_id: p.orgId, action: 'sync.push', entity: 'device', entity_id: dev.d.id, details: { accepted: r.accepted.length, refused: r.conflicts.length + refused.length } });
    return { accepted: r.accepted, conflicts: [...r.conflicts, ...refused] };
  });

  app.get<{ Querystring: { orgId: string; since: string } }>('/api/v1/sync/pull', async (req) => {
    const q = z.object({ orgId: zUuid, since: z.coerce.number().int().min(0) }).parse(req.query);
    device(req, q.orgId);
    return serverPull(db, q.orgId, q.since, 1000);
  });

  app.post('/api/v1/sync/blob', FILE_BODY, async (req) => {
    const p = z.object({ orgId: zUuid, id: zUuid, contentBase64: z.string().max(Math.ceil((25 * 1024 * 1024) / 3) * 4).regex(/^[A-Za-z0-9+/=]*$/) }).strict().parse(req.body);
    const { role } = device(req, p.orgId);
    if (!can(role, 'attachment.add') && !can(role, 'import.run') && !can(role, 'report.generate')) throw httpError(403, 'forbidden', 'Permission insuffisante.');
    const row = db.prepare('SELECT org_id FROM attachments WHERE id = ?').get(p.id) as any;
    if (row && row.org_id !== p.orgId) throw httpError(403, 'forbidden', 'Pièce d\'une autre organisation.');
    if (row && svc.store.has(p.id)) return { ok: true, existing: true }; // contenu immuable : jamais écrasé
    svc.store.put(p.id, Buffer.from(p.contentBase64, 'base64'));
    return { ok: true };
  });

  app.get<{ Querystring: { orgId: string; id: string } }>('/api/v1/sync/blob', async (req) => {
    const q = z.object({ orgId: zUuid, id: zUuid }).parse(req.query);
    device(req, q.orgId);
    const row = db.prepare('SELECT org_id FROM attachments WHERE id = ? AND deleted_at IS NULL').get(q.id) as any;
    if (!row || row.org_id !== q.orgId || !svc.store.has(q.id)) throw httpError(404, 'not_found', 'Pièce introuvable.');
    return { contentBase64: svc.store.get(q.id).toString('base64') };
  });

  // ---------------------------------------------------------------- interface web
  if (o.webDir && existsSync(path.join(o.webDir, 'index.html'))) {
    const root = path.resolve(o.webDir);
    const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
    app.get('/*', async (req, reply) => {
      let rel = '/';
      try { rel = decodeURIComponent(req.url.split('?')[0] || '/'); } catch { /* encodage invalide → page d'accueil */ }
      let file = path.normalize(path.join(root, rel === '/' ? 'index.html' : rel));
      if (!file.startsWith(root + path.sep) || !existsSync(file) || rel.startsWith('/api/')) file = path.join(root, 'index.html');
      reply.header('content-type', MIME[path.extname(file)] ?? 'application/octet-stream');
      if (file.includes(`${path.sep}assets${path.sep}`)) reply.header('cache-control', 'public, max-age=31536000, immutable');
      return reply.send(readFileSync(file));
    });
  }

  return {
    app, svc, control,
    close: async () => { await app.close(); db.close(); control.close(); },
  };
}

/** Création du premier administrateur (commande d'installation, mot de passe lu depuis l'environnement). */
export async function bootstrapAdmin(s: Server, username: string, displayName: string, password: string) {
  const n = (s.svc.db.prepare('SELECT count(*) n FROM users').get() as any).n;
  if (n > 0) return null;
  return createLocalUser({ svc: s.svc }, { username, display_name: displayName, password, is_system_admin: true });
}
export { toPublicError };
