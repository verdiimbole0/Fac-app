import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { buildServer, bootstrapAdmin, type Server } from '../src/server';
import { linkOrg, syncOrg, type Fetch } from '../../desktop/src/syncClient';
import { createLocalUser, createVeriflow, openDatabase, randomKey, totp, listConflicts, type Session } from '@veriflow/services';

process.env.VERIFLOW_FAST_KDF = '1';
const PW = 'Serveur-Solide-2026';
let dir: string; let s: Server;
const opened: { close(): void }[] = []; // bases des postes simulés, fermées avant suppression (verrous Windows)

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'vf-srv-'));
  const web = path.join(dir, 'web'); mkdirSync(path.join(web, 'assets'), { recursive: true });
  writeFileSync(path.join(web, 'index.html'), '<!doctype html><title>VERIFLOW</title>');
  s = await buildServer({ dataDir: path.join(dir, 'data'), masterKey: randomBytes(32), webDir: web, secureCookies: false, rateLimit: { max: 100000, loginMax: 1000 } });
  await bootstrapAdmin(s, 'admin', 'Admin', PW);
});
afterEach(async () => { await s.close(); for (const d of opened.splice(0)) d.close(); rmSync(dir, { recursive: true, force: true }); });

async function login(username: string, password: string, code?: string) {
  const r = await s.app.inject({ method: 'POST', url: '/api/v1/host/login', payload: { username, password, ...(code ? { totp: code } : {}) } });
  const set = ([] as string[]).concat(r.headers['set-cookie'] as any ?? []);
  const jar = set.map((c) => c.split(';')[0]).join('; ');
  const csrf = /vf_csrf=([^;]+)/.exec(jar)?.[1] ?? '';
  return { r, body: r.json(), jar, csrf };
}
const rpc = (a: { jar: string; csrf: string }, method: string, payload: unknown = {}) =>
  s.app.inject({ method: 'POST', url: `/api/v1/rpc/${method}`, headers: { cookie: a.jar, 'x-csrf-token': a.csrf }, payload: payload as any });

describe('serveur — authentification et sessions', () => {
  it('santé et en-têtes de sécurité', async () => {
    const r = await s.app.inject({ url: '/api/v1/health' });
    expect(r.json().ok).toBe(true);
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    expect(r.headers['x-frame-options']).toBe('DENY');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });

  it('refuse un mauvais mot de passe puis verrouille le compte après 5 échecs', async () => {
    for (let i = 0; i < 5; i++) expect((await login('admin', 'mauvais')).r.statusCode).toBe(401);
    const locked = await login('admin', PW);
    expect(locked.r.statusCode).toBe(423);
    expect(JSON.stringify(locked.body)).not.toMatch(/stack|sqlite|\/home/i);
    const audit = s.svc.db.prepare("SELECT count(*) n FROM audit_log WHERE action = 'auth.failed'").get() as any;
    expect(audit.n).toBe(5);
  });

  it('identifiant inconnu : même réponse qu\'un mauvais mot de passe', async () => {
    const a = await login('inconnu', 'x'); const b = await login('admin', 'x');
    expect(a.r.statusCode).toBe(b.r.statusCode); expect(a.body.error.message).toBe(b.body.error.message);
  });

  it('cookie HttpOnly SameSite=Strict, CSRF obligatoire, session révocable', async () => {
    const a = await login('admin', PW);
    expect(a.r.statusCode).toBe(200);
    const cookie = ([] as string[]).concat(a.r.headers['set-cookie'] as any).find((c) => c.startsWith('vf_session='))!;
    expect(cookie).toMatch(/HttpOnly/); expect(cookie).toMatch(/SameSite=Strict/);
    const noCsrf = await s.app.inject({ method: 'POST', url: '/api/v1/rpc/session.me', headers: { cookie: a.jar }, payload: {} });
    expect(noCsrf.statusCode).toBe(403);
    const crossOrigin = await s.app.inject({ method: 'POST', url: '/api/v1/rpc/session.me', headers: { cookie: a.jar, 'x-csrf-token': a.csrf, origin: 'https://evil.example', host: 'localhost' }, payload: {} });
    expect(crossOrigin.statusCode).toBe(403);
    const me = await rpc(a, 'session.me');
    expect(me.json().result.user.username).toBe('admin');
    const b = await login('admin', PW);
    const list = (await s.app.inject({ method: 'POST', url: '/api/v1/host/sessions.list', headers: { cookie: b.jar, 'x-csrf-token': b.csrf }, payload: {} })).json().result;
    const other = list.find((x: any) => !x.current);
    await s.app.inject({ method: 'POST', url: '/api/v1/host/sessions.revoke', headers: { cookie: b.jar, 'x-csrf-token': b.csrf }, payload: { id: other.id } });
    expect((await rpc(a, 'session.me')).statusCode).toBe(401);
    await s.app.inject({ method: 'POST', url: '/api/v1/host/logout', headers: { cookie: b.jar, 'x-csrf-token': b.csrf }, payload: {} });
    expect((await rpc(b, 'session.me')).statusCode).toBe(401);
  });

  it('double authentification TOTP : exigée, et un code ne peut pas être rejoué', async () => {
    const a = await login('admin', PW);
    const h = { cookie: a.jar, 'x-csrf-token': a.csrf };
    const setup = (await s.app.inject({ method: 'POST', url: '/api/v1/host/mfa.setup', headers: h, payload: {} })).json().result;
    expect((await s.app.inject({ method: 'POST', url: '/api/v1/host/mfa.enable', headers: h, payload: { code: '000000' } })).statusCode).toBe(400);
    expect((await s.app.inject({ method: 'POST', url: '/api/v1/host/mfa.enable', headers: h, payload: { code: totp(setup.secret) } })).statusCode).toBe(200);
    const step1 = await login('admin', PW);
    expect(step1.body.result.mfaRequired).toBe(true);
    expect(step1.jar).not.toContain('vf_session=');
    const code = totp(setup.secret, Date.now() + 30000);
    const ok = await login('admin', PW, code);
    expect(ok.r.statusCode).toBe(200);
    const replay = await login('admin', PW, code);
    expect(replay.r.statusCode).toBe(401);
  });

  it('isolation : un membre d\'une organisation ne voit pas les autres', async () => {
    const a = await login('admin', PW);
    expect((await rpc(a, 'users.create', { username: 'bob', display_name: 'Bob', new_password: 'Martin-Solide-2026x', password: PW })).statusCode).toBe(200);
    const org1 = (await rpc(a, 'org.create', { data: { name: 'Org A', type: 'asbl_ong', profile: 'asbl' } })).json().result;
    const bob = await login('bob', 'Martin-Solide-2026x');
    const org2 = (await rpc(bob, 'org.create', { data: { name: 'Org Bob', type: 'asbl_ong', profile: 'asbl' } })).json().result;
    const denied = await rpc(bob, 'org.get', { orgId: org1.id });
    expect(denied.statusCode).toBe(403);
    expect((await rpc(bob, 'session.me')).json().result.orgs.map((o: any) => o.id)).toEqual([org2.id]);
    // opération sensible sans mot de passe → refusée
    expect((await rpc(a, 'org.delete', { orgId: org1.id, password: 'faux' })).statusCode).toBe(403);
    // désactivation de Bob : ses sessions sont révoquées
    const bobId = (await rpc(a, 'users.list')).json().result.find((u: any) => u.username === 'bob').id;
    expect((await rpc(a, 'users.setDisabled', { userId: bobId, disabled: true, password: PW })).statusCode).toBe(200);
    expect((await rpc(bob, 'session.me')).statusCode).toBe(401);
  });

  it('robustesse : corps volumineux sur la connexion, origine « null », cookie et URL mal encodés', async () => {
    const big = await s.app.inject({ method: 'POST', url: '/api/v1/host/login', headers: { 'content-type': 'application/json' }, payload: JSON.stringify({ username: 'a', password: 'x'.repeat(2 * 1024 * 1024) }) });
    expect(big.statusCode).toBe(413);
    const a = await login('admin', PW);
    const nul = await s.app.inject({ method: 'POST', url: '/api/v1/rpc/session.me', headers: { cookie: a.jar, 'x-csrf-token': a.csrf, origin: 'null' }, payload: {} });
    expect(nul.statusCode).toBe(403);
    const badCookie = await s.app.inject({ method: 'POST', url: '/api/v1/rpc/session.me', headers: { cookie: 'vf_session=%E0%A4%A; vf_csrf=%', 'x-csrf-token': 'x' }, payload: {} });
    expect(badCookie.statusCode).toBe(401);
    const badUrl = await s.app.inject({ url: '/%E0%A4%A' });
    expect(badUrl.statusCode).toBeLessThan(500);
  });

  it('double authentification : codes erronés répétés → compte verrouillé', async () => {
    const a = await login('admin', PW);
    const h = { cookie: a.jar, 'x-csrf-token': a.csrf };
    const setup = (await s.app.inject({ method: 'POST', url: '/api/v1/host/mfa.setup', headers: h, payload: {} })).json().result;
    await s.app.inject({ method: 'POST', url: '/api/v1/host/mfa.enable', headers: h, payload: { code: totp(setup.secret) } });
    const wrong = (c: string) => (c === '000000' ? '111111' : '000000');
    for (let i = 0; i < 5; i++) expect((await login('admin', PW, wrong(totp(setup.secret)))).r.statusCode).toBe(401);
    expect((await login('admin', PW, totp(setup.secret, Date.now() + 30000))).r.statusCode).toBe(423);
  });

  it('changement de mot de passe : les autres sessions sont révoquées', async () => {
    const a = await login('admin', PW); const b = await login('admin', PW);
    const r = await rpc(a, 'users.changePassword', { current: PW, next: 'Nouveau-Secret-2027!' });
    expect(r.statusCode).toBe(200);
    expect((await rpc(a, 'session.me')).statusCode).toBe(200);
    expect((await rpc(b, 'session.me')).statusCode).toBe(401);
  });

  it('interface web : pas de traversée de répertoire', async () => {
    const r = await s.app.inject({ url: '/..%2f..%2f..%2fetc%2fpasswd' });
    expect(r.body).toContain('<title>VERIFLOW</title>');
    expect(r.body).not.toContain('root:');
  });
});

describe('serveur — synchronisation des postes', () => {
  const fetchOf = (srv: Server): Fetch => async (url, init) => {
    const u = new URL(url);
    const r = await srv.app.inject({ method: (init?.method ?? 'GET') as any, url: u.pathname + u.search, headers: init?.headers, payload: init?.body });
    return { ok: r.statusCode < 400, status: r.statusCode, json: async () => r.json(), text: async () => r.body };
  };
  function client(name: string) {
    const d = path.join(dir, name); mkdirSync(d);
    const db = openDatabase(path.join(d, 'v.db'), randomKey()); opened.push(db);
    return createVeriflow({ db, mode: 'client', attachmentsDir: path.join(d, 'att'), host: { appVersion: 't' } });
  }
  const sess = (u: any): Session => ({ userId: u.id, username: u.username, displayName: u.display_name, isSystemAdmin: true });

  it('association, envoi, réception sur un 2e poste, conflit non écrasé, pièce jointe vérifiée, révocation', async () => {
    const f = fetchOf(s);
    const c1 = client('p1'); const u1 = await createLocalUser({ svc: c1 }, { username: 'admin', display_name: 'Admin', password: PW, is_system_admin: true });
    const org = await c1.invoke('org.create', { data: { name: 'ONG Sync', type: 'asbl_ong', profile: 'asbl' } }, sess(u1));
    const m = await c1.invoke('mission.create', { orgId: org.id, data: { reference: 'S-1', title: 'Mission synchro', type: 'revue_ci' } }, sess(u1));
    await c1.invoke('attachment.add', { orgId: org.id, missionId: m.id, ownerType: 'mission', ownerId: m.id, fileName: 'note.txt', contentBase64: Buffer.from('pièce justificative').toString('base64') }, sess(u1));

    await expect(linkOrg(c1, f, { orgId: org.id, serverUrl: 'http://127.0.0.1', username: 'admin', password: 'faux', deviceName: 'p1' })).rejects.toThrow(/incorrect/);
    await expect(linkOrg(c1, f, { orgId: org.id, serverUrl: 'http://serveur.example', username: 'admin', password: PW, deviceName: 'p1' })).rejects.toThrow(/HTTPS/);
    const l1 = await linkOrg(c1, f, { orgId: org.id, serverUrl: 'http://127.0.0.1', username: 'admin', password: PW, deviceName: 'p1' });
    expect(l1.created).toBe(true);
    const r1 = await syncOrg(c1, f, org.id);
    expect(r1.pushed).toBeGreaterThanOrEqual(3); expect(r1.blobsUp).toBe(1); expect(r1.conflicts).toBe(0);
    expect((s.svc.db.prepare('SELECT count(*) n FROM missions WHERE org_id = ?').get(org.id) as any).n).toBe(1);

    // second poste
    const c2 = client('p2'); const u2 = await createLocalUser({ svc: c2 }, { username: 'admin', display_name: 'Admin', password: PW, is_system_admin: true });
    await expect(linkOrg(c2, f, { orgId: '33333333-3333-4333-8333-333333333333', serverUrl: 'http://127.0.0.1', username: 'admin', password: PW, deviceName: 'p2' })).rejects.toThrow(/inconnue/);
    const u2b = await createLocalUser({ svc: c2 }, { username: 'auditrice', display_name: 'Auditrice', password: 'Poste-Deux-2026!', is_system_admin: false });
    const j = await linkOrg(c2, f, { orgId: org.id, serverUrl: 'http://127.0.0.1', username: 'admin', password: PW, deviceName: 'p2', localUserId: u2b.id });
    expect(j.created).toBe(false);
    const r2 = await syncOrg(c2, f, org.id);
    expect(r2.pulled).toBeGreaterThanOrEqual(3); expect(r2.blobsDown).toBe(1);
    // l'utilisatrice locale (non administratrice) a reçu le rôle accordé par le serveur
    const s2b: Session = { userId: u2b.id, username: 'auditrice', displayName: 'Auditrice', isSystemAdmin: false };
    expect(c2.roleFor(s2b, org.id)).toBe('admin_org');
    expect((await c2.invoke('mission.list', { orgId: org.id }, s2b) as any[]).length).toBe(1);
    const att = (await c2.invoke('attachment.list', { orgId: org.id }, sess(u2))) as any[];
    const got = await c2.invoke('attachment.get', { id: att[0].id }, sess(u2)) as any;
    expect(Buffer.from(got.contentBase64, 'base64').toString()).toBe('pièce justificative');

    // modifications concurrentes : le 2e envoi devient un conflit, jamais un écrasement
    const m1 = await c1.invoke('mission.get', { missionId: m.id }, sess(u1)) as any;
    await c1.invoke('mission.update', { missionId: m.id, version: m1.version, data: { title: 'Titre du poste 1' } }, sess(u1));
    const m2 = await c2.invoke('mission.get', { missionId: m.id }, sess(u2)) as any;
    await c2.invoke('mission.update', { missionId: m.id, version: m2.version, data: { title: 'Titre du poste 2' } }, sess(u2));
    await syncOrg(c1, f, org.id);
    const r3 = await syncOrg(c2, f, org.id);
    expect(r3.conflicts).toBeGreaterThan(0);
    const serverTitle = JSON.parse((s.svc.db.prepare('SELECT data FROM missions WHERE id = ?').get(m.id) as any).data).title;
    expect(serverTitle).toBe('Titre du poste 1');
    expect(listConflicts(c2.db, org.id).length).toBeGreaterThan(0);

    // pièce dont l'empreinte ne correspond pas : refusée
    const tok = JSON.parse((c1.db.prepare('SELECT data FROM sync_state').get() as any).data).device_token;
    const fakeId = '11111111-2222-4333-8444-555555555555';
    await f('http://127.0.0.1/api/v1/sync/blob', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify({ orgId: org.id, id: fakeId, contentBase64: Buffer.from('x').toString('base64') }) });
    const forged = await f('http://127.0.0.1/api/v1/sync/push', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify({ orgId: org.id, changes: [{ tbl: 'attachments', base: null, row: { id: fakeId, org_id: org.id, version: 1, sha256: 'ab'.repeat(32), size: 1, data: {} } }] }) });
    expect((await forged.json()).conflicts[0].reason).toMatch(/empreinte/);

    // autre organisation : refus ; jeton révoqué : refus
    const other = await f(`http://127.0.0.1/api/v1/sync/pull?orgId=${'22222222-2222-4222-8222-222222222222'}&since=0`, { headers: { authorization: `Bearer ${tok}` } });
    expect(other.status).toBe(403);
    // retrait de l'appartenance sur le serveur : effet immédiat sur le jeton du poste
    s.svc.db.prepare('UPDATE memberships SET deleted_at = ? WHERE org_id = ?').run(new Date().toISOString(), org.id);
    s.svc.db.prepare("UPDATE users SET is_system_admin = 0 WHERE username = 'admin'").run();
    await expect(syncOrg(c1, f, org.id)).rejects.toThrow(/révoqué|retiré/);
    s.svc.db.prepare('UPDATE memberships SET deleted_at = NULL WHERE org_id = ?').run(org.id);
    s.svc.db.prepare("UPDATE users SET is_system_admin = 1 WHERE username = 'admin'").run();
    await syncOrg(c1, f, org.id);
    s.control.prepare('UPDATE devices SET revoked_at = 1').run();
    await expect(syncOrg(c1, f, org.id)).rejects.toThrow(/révoqué|autorisé/);
  });
});
