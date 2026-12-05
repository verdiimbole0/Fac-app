// Test de bout en bout du mode EN LIGNE : serveur réel (Fastify + SQLCipher) piloté par un navigateur (Chromium),
// puis synchronisation d'un poste de bureau réel (Electron) avec ce serveur : rejoindre, envoyer, recevoir,
// conflit présenté (jamais d'écrasement silencieux), travail hors ligne puis reprise.
import { chromium, _electron as electron } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '../..');
const shots = process.env.VERIFLOW_SHOTS ?? path.join(root, 'tests/e2e/screenshots');
mkdirSync(shots, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), 'vf-web-e2e-'));
const serverData = path.join(work, 'server-data');
const masterKey = randomBytes(32).toString('hex');
const port = 18000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;
const ADMIN_PW = 'Serveur-Central-2026!';
const DESK_PW = 'Poste-Kivu-Est-2026!';
const results = [];
const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`  ✔ ${name}`); } catch (e) { results.push({ name, ok: false, error: String(e?.message ?? e) }); console.log(`  ✘ ${name}\n    ${e?.stack ?? e}`); await cleanup(); process.exitCode = 1; throw e; } };
const shot = (page, name) => page.screenshot({ path: path.join(shots, `${name}.png`) });
const nav = (page, label) => page.locator('nav.sidebar button.nav', { hasText: label }).click();
const toast = (page, text) => page.locator('.toast', { hasText: text }).first().waitFor({ timeout: 30000 });

let server = null; let serverLog = '';
async function startServer() {
  server = spawn(process.execPath, [path.join(root, 'apps/server/dist/server.cjs')], {
    env: { ...process.env, VERIFLOW_SERVER_MASTER_KEY: masterKey, VERIFLOW_ALLOW_INSECURE_HTTP: '1', VERIFLOW_DATA_DIR: serverData, VERIFLOW_PORT: String(port), VERIFLOW_HOST: '127.0.0.1', VERIFLOW_E2E: '1', VERIFLOW_LOG: '0', VERIFLOW_BOOTSTRAP_ADMIN: 'admin', VERIFLOW_BOOTSTRAP_PASSWORD: ADMIN_PW },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => { serverLog += d; }); server.stderr.on('data', (d) => { serverLog += d; });
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(`${base}/api/v1/health`); if (r.ok) return; } catch { /* démarrage */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Serveur non démarré :\n${serverLog}`);
}
async function stopServer() { if (!server) return; const p = new Promise((r) => server.once('exit', r)); server.kill('SIGTERM'); await p; server = null; }

let browser = null; let electronApp = null;
async function cleanup() { await electronApp?.close().catch(() => {}); await browser?.close().catch(() => {}); await stopServer().catch(() => {}); }

console.log('E2E en ligne + synchronisation — dossier :', work);
await step('Le serveur refuse de démarrer sans TLS ni dérogation explicite', async () => {
  const p = spawn(process.execPath, [path.join(root, 'apps/server/dist/server.cjs')], { env: { ...process.env, VERIFLOW_SERVER_MASTER_KEY: masterKey, VERIFLOW_DATA_DIR: path.join(work, 'x'), VERIFLOW_ALLOW_INSECURE_HTTP: '', VERIFLOW_TRUST_PROXY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = ''; p.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((r) => p.once('exit', r));
  assert.notEqual(code, 0); assert.match(err, /TLS requis/);
});

await step('Démarrage du serveur (base serveur chiffrée)', async () => {
  await startServer();
  const files = readdirSync(serverData).filter((f) => f.endsWith('.db'));
  assert.ok(files.length >= 2, 'bases serveur et contrôle attendues');
  for (const f of files) assert.notEqual(readFileSync(path.join(serverData, f)).subarray(0, 16).toString('latin1'), 'SQLite format 3\0', `${f} ne doit pas être en clair`);
  assert.ok(!serverLog.includes(ADMIN_PW), 'le mot de passe initial ne doit jamais être journalisé');
});

browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'fr-FR' });
const web = await ctx.newPage();
web.on('pageerror', (e) => console.log('    [page error web]', e.message));

await step('Interface web : en-têtes de sécurité et écran de connexion', async () => {
  const r = await web.goto(base);
  const h = r.headers();
  assert.match(h['content-security-policy'] ?? '', /default-src 'self'/);
  assert.match(h['content-security-policy'] ?? '', /frame-ancestors 'none'/);
  assert.equal(h['x-content-type-options'], 'nosniff');
  await web.getByRole('heading', { name: 'Connexion' }).waitFor();
  await shot(web, '20-web-login');
});

await step('Connexion refusée avec un mauvais mot de passe (message générique)', async () => {
  await web.getByLabel('Identifiant').fill('admin');
  await web.getByLabel('Mot de passe').fill('mauvais-mot-de-passe');
  await web.getByRole('button', { name: 'Se connecter' }).click();
  await toast(web, 'Identifiant ou mot de passe incorrect');
});

await step('Connexion réussie : cookie de session HttpOnly + SameSite=Strict', async () => {
  await web.getByLabel('Mot de passe').fill(ADMIN_PW);
  await web.getByRole('button', { name: 'Se connecter' }).click();
  await web.getByRole('dialog', { name: 'Assistant de démarrage' }).waitFor({ timeout: 30000 });
  const c = (await ctx.cookies()).find((x) => x.name === 'vf_session');
  assert.ok(c, 'cookie de session attendu'); assert.equal(c.httpOnly, true); assert.equal(c.sameSite, 'Strict');
  assert.ok(!(await web.evaluate(() => document.cookie)).includes('vf_session'), 'la session ne doit pas être lisible par le script de la page');
});

await step('Création en ligne d\'une organisation et d\'une mission (assistant)', async () => {
  const dlg = web.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByLabel('Nom de l\'organisation *').fill('Association Lumière');
  await dlg.getByLabel('Pays').fill('Sénégal');
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByLabel('Je confirme ce référentiel pour cette organisation.').check();
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByLabel('Référence *').fill('W-2026-01');
  await dlg.getByLabel('Intitulé *').fill('Audit des achats en ligne');
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByRole('button', { name: 'Créer l\'organisation' }).click();
  await toast(web, 'Organisation créée.');
  await web.locator('select[aria-label="Mission"] option:checked', { hasText: 'W-2026-01' }).waitFor({ state: 'attached' });
  await web.locator('.statusbar, header', { hasText: 'En ligne — données du serveur' }).first().waitFor();
  await shot(web, '21-web-dashboard');
});

// Appels RPC du navigateur (même chemin que l'interface : cookie + jeton anti-CSRF)
const webRpc = (method, params) => web.evaluate(async ([m, p]) => {
  const csrf = decodeURIComponent((document.cookie.match(/(?:^|; )vf_csrf=([^;]+)/) ?? [])[1] ?? '');
  const r = await fetch(`/api/v1/rpc/${m}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(p) });
  return r.json();
}, [method, params]);

let orgId = ''; let missionId = '';
await step('Requête sans jeton anti-CSRF refusée par le serveur', async () => {
  const me = await webRpc('session.me', {});
  orgId = me.result.orgs.find((o) => o.name === 'Association Lumière').id;
  missionId = (await webRpc('mission.list', { orgId })).result[0].id;
  const status = await web.evaluate(async () => (await fetch('/api/v1/rpc/session.me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status);
  assert.equal(status, 403);
});

await step('Injection de contenu actif (XSS) dans un champ : affichée comme texte, jamais exécutée', async () => {
  const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
  const r = await webRpc('mission.create', { orgId, data: { reference: 'XSS-1', title: payload, type: 'revue_ci' } });
  assert.ok(r.ok, JSON.stringify(r));
  await web.reload();
  await nav(web, 'Missions');
  const row = web.locator('table.t tr', { hasText: 'XSS-1' }).first();
  await row.waitFor({ timeout: 20000 });
  assert.ok((await row.textContent()).includes(payload), 'le contenu doit apparaître littéralement');
  assert.equal(await web.evaluate(() => window.__xss), undefined);
  assert.equal(await web.locator('img[src="x"]').count(), 0);
  assert.ok((await webRpc('mission.delete', { missionId: r.result.id })).ok);
});

// ---------- Poste de bureau ----------
const userData = mkdtempSync(path.join(tmpdir(), 'vf-e2e-desk-'));
electronApp = await electron.launch({ args: ['--no-sandbox', path.join(root, 'apps/desktop/dist/main.cjs')], env: { ...process.env, VERIFLOW_USER_DATA: userData, VERIFLOW_E2E: '1', VERIFLOW_NO_OS_VAULT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
const desk = await electronApp.firstWindow();
desk.on('pageerror', (e) => console.log('    [page error bureau]', e.message));
const deskRpc = (method, params) => desk.evaluate(([m, p]) => window.veriflow.rpc(m, p), [method, params]);

await step('Poste : création du coffre local', async () => {
  await desk.getByRole('heading', { name: 'Bienvenue dans VERIFLOW' }).waitFor();
  await desk.getByLabel('Identifiant').fill('terrain');
  await desk.getByLabel('Nom affiché').fill('Équipe terrain');
  await desk.getByLabel('Mot de passe', { exact: false }).first().fill(DESK_PW);
  await desk.getByLabel('Confirmer le mot de passe').fill(DESK_PW);
  await desk.getByRole('button', { name: 'Créer mon compte' }).click();
  await desk.getByLabel('J\'ai conservé ma clé de récupération en lieu sûr.').check({ timeout: 30000 });
  await desk.getByRole('button', { name: 'Continuer' }).click();
  await desk.getByRole('dialog', { name: 'Assistant de démarrage' }).waitFor();
  await desk.keyboard.press('Escape');
});

await step('Poste : rejoindre l\'organisation du serveur (identifiants serveur) et recevoir ses données', async () => {
  await nav(desk, 'Paramètres');
  await desk.getByRole('tab', { name: 'Synchronisation' }).click();
  const card = desk.locator('.card', { hasText: 'Rejoindre une organisation du serveur' });
  await card.getByLabel('Identifiant de l\'organisation').fill(orgId);
  await card.getByLabel('Adresse du serveur').fill(base);
  await card.getByLabel('Identifiant serveur').fill('admin');
  await card.getByLabel('Mot de passe serveur').fill('faux');
  await card.getByRole('button', { name: 'Rejoindre' }).click();
  await toast(desk, 'Identifiant ou mot de passe incorrect');
  await card.getByLabel('Mot de passe serveur').fill(ADMIN_PW);
  await card.getByRole('button', { name: 'Rejoindre' }).click();
  await toast(desk, 'Organisation rejointe et synchronisée.');
  await desk.locator('select[aria-label="Organisation"] option:checked', { hasText: 'Association Lumière' }).waitFor({ state: 'attached', timeout: 20000 });
  const ms = await deskRpc('mission.list', { orgId });
  assert.equal(ms.result.length, 1); assert.equal(ms.result[0].data.reference, 'W-2026-01');
  await shot(desk, '22-desktop-joined');
});

await step('Poste → serveur : une modification faite sur le poste apparaît dans l\'interface web', async () => {
  const m = (await deskRpc('mission.get', { missionId })).result;
  const u = await deskRpc('mission.update', { missionId, version: m.version, data: { title: 'Audit des achats — mis à jour sur le terrain' } });
  assert.ok(u.ok, JSON.stringify(u));
  await desk.getByRole('button', { name: 'Synchroniser maintenant' }).click();
  await toast(desk, 'Synchronisation terminée.');
  assert.equal((await webRpc('mission.get', { missionId })).result.data.title, 'Audit des achats — mis à jour sur le terrain');
  await web.reload();
  await nav(web, 'Missions');
  await web.locator('input[value="Audit des achats — mis à jour sur le terrain"], td:has-text("Audit des achats — mis à jour sur le terrain")').first().waitFor({ timeout: 20000 });
  await shot(web, '22b-web-mission-updated');
});

await step('Modifications concurrentes : conflit présenté au poste, aucune donnée écrasée, résolution explicite', async () => {
  const mw = (await webRpc('mission.get', { missionId })).result;
  assert.ok((await webRpc('mission.update', { missionId, version: mw.version, data: { title: 'Titre fixé au siège' } })).ok);
  const md = (await deskRpc('mission.get', { missionId })).result;
  assert.ok((await deskRpc('mission.update', { missionId, version: md.version, data: { title: 'Titre fixé sur le terrain' } })).ok);
  await desk.getByRole('button', { name: 'Synchroniser maintenant' }).click();
  await toast(desk, 'Synchronisation terminée.');
  const conflictCard = desk.locator('.card.flat', { hasText: 'missions' }).first();
  await conflictCard.waitFor({ timeout: 20000 });
  await conflictCard.getByText('Titre fixé au siège').waitFor();
  await conflictCard.getByText('Titre fixé sur le terrain').waitFor();
  await shot(desk, '23-desktop-conflict');
  // le serveur a conservé la version du siège tant que personne n'a tranché
  assert.equal((await webRpc('mission.get', { missionId })).result.data.title, 'Titre fixé au siège');
  await conflictCard.getByRole('button', { name: 'Garder la version locale' }).click();
  await toast(desk, 'Version locale conservée');
  await desk.getByRole('button', { name: 'Synchroniser maintenant' }).click();
  await toast(desk, 'Synchronisation terminée.');
  assert.equal((await webRpc('mission.get', { missionId })).result.data.title, 'Titre fixé sur le terrain');
});

await step('Travail hors ligne : serveur arrêté, saisie conservée sur le poste, envoi au retour du serveur', async () => {
  await stopServer();
  const m = (await deskRpc('mission.get', { missionId })).result;
  assert.ok((await deskRpc('mission.update', { missionId, version: m.version, data: { title: 'Saisi hors ligne' } })).ok);
  await desk.getByRole('button', { name: 'Synchroniser maintenant' }).click();
  await desk.locator('.toast.err', { hasText: /injoignable|hors ligne/i }).first().waitFor({ timeout: 30000 });
  assert.equal((await deskRpc('mission.get', { missionId })).result.data.title, 'Saisi hors ligne');
  await shot(desk, '24-desktop-offline');
  await desk.locator('.statusbar', { hasText: 'Hors ligne' }).waitFor({ timeout: 40000 });
  await startServer();
  await desk.getByRole('button', { name: 'Synchroniser maintenant' }).click();
  await toast(desk, 'Synchronisation terminée.');
  await desk.locator('.statusbar', { hasText: 'Synchronisé' }).waitFor({ timeout: 40000 });
  assert.equal((await webRpc('mission.get', { missionId })).result.data.title, 'Saisi hors ligne', 'session web conservée après redémarrage et donnée reçue');
});

await step('Déconnexion web : la session est invalidée côté serveur', async () => {
  await web.locator('button[aria-label="Se déconnecter"], button[title="Se déconnecter"]').first().click();
  await web.getByRole('heading', { name: 'Connexion' }).waitFor();
  const status = await web.evaluate(async () => (await fetch('/api/v1/rpc/session.me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status);
  assert.ok(status === 401 || status === 403);
});

await step('Journal d\'audit serveur : connexions, association du poste et envois tracés, chaîne intègre', async () => {
  // reconnexion pour lire le journal
  await web.getByLabel('Identifiant').fill('admin');
  await web.getByLabel('Mot de passe').fill(ADMIN_PW);
  await web.getByRole('button', { name: 'Se connecter' }).click();
  await web.locator('nav.sidebar').waitFor({ timeout: 30000 });
  const log = (await webRpc('audit.list', { orgId, limit: 500 })).result.map((a) => a.action);
  for (const a of ['sync.link', 'sync.push']) assert.ok(log.includes(a), `${a} attendu dans le journal`);
  const v = (await webRpc('audit.verify', { orgId })).result;
  assert.equal(v.ok, true);
  assert.ok(!serverLog.includes(ADMIN_PW) && !serverLog.includes(DESK_PW), 'aucun mot de passe dans les journaux du serveur');
});

await cleanup();
const { writeFileSync } = await import('node:fs');
writeFileSync(path.join(shots, 'web-sync-results.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
console.log(`\nE2E en ligne + synchronisation : ${results.filter((r) => r.ok).length}/${results.length} étapes réussies.`);
