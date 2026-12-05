// Test de bout en bout de l'application de bureau RÉELLE (Electron + base chiffrée), piloté par Playwright.
// Lancé sans réseau (unshare -rn) par run-all.mjs pour prouver le fonctionnement hors ligne.
import { _electron as electron } from 'playwright';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

const root = path.resolve(import.meta.dirname, '../..');
const shots = process.env.VERIFLOW_SHOTS ?? path.join(root, 'tests/e2e/screenshots');
mkdirSync(shots, { recursive: true });
const userData = mkdtempSync(path.join(tmpdir(), 'vf-e2e-'));
const saveDir = path.join(userData, 'exports'); mkdirSync(saveDir);
const PASSWORD = 'Audit-Interne-2026x';
const results = [];
const step = async (name, fn) => { const t = Date.now(); try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`  ✔ ${name}`); } catch (e) { results.push({ name, ok: false, error: String(e?.message ?? e) }); console.log(`  ✘ ${name}\n    ${e?.stack ?? e}`); throw e; } };

async function launch() {
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(root, 'apps/desktop/dist/main.cjs')],
    env: { ...process.env, VERIFLOW_USER_DATA: userData, VERIFLOW_E2E: '1', VERIFLOW_NO_OS_VAULT: '1', VERIFLOW_E2E_SAVE_DIR: saveDir, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' },
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  page.on('pageerror', (e) => console.log('    [page error]', e.message));
  return { app, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(shots, `${name}.png`) });
const nav = (page, label) => page.locator('nav.sidebar button.nav', { hasText: label }).click();
const toast = (page, text) => page.locator('.toast', { hasText: text }).first().waitFor({ timeout: 20000 });

console.log('E2E bureau — données :', userData);
let { app, page } = await launch();

await step('Écran de création du coffre affiché au premier lancement', async () => {
  await page.getByRole('heading', { name: 'Bienvenue dans VERIFLOW' }).waitFor();
  await page.locator('.alert.warn', { hasText: 'coffre de sécurité du système n\'est pas disponible' }).waitFor();
  await shot(page, '01-setup');
});

await step('Mot de passe faible refusé', async () => {
  await page.getByLabel('Identifiant').fill('auditrice');
  await page.getByLabel('Nom affiché').fill('Awa Diallo');
  await page.getByLabel('Mot de passe', { exact: false }).first().fill('faible');
  await page.getByLabel('Confirmer le mot de passe').fill('faible');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await page.locator('.toast.err').first().waitFor();
});

let recoveryKey = ''; let backupFile = '';
await step('Création du compte administrateur et affichage unique de la clé de récupération', async () => {
  await page.getByLabel('Mot de passe', { exact: false }).first().fill(PASSWORD);
  await page.getByLabel('Confirmer le mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  const rk = page.getByLabel('Clé de récupération', { exact: true });
  await rk.waitFor({ timeout: 30000 });
  recoveryKey = (await rk.textContent()).trim();
  assert.match(recoveryKey, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){5}$/);
  await shot(page, '02-recovery-key');
  await page.getByLabel('J\'ai conservé ma clé de récupération en lieu sûr.').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
});

await step('Base de données chiffrée sur disque (aucun en-tête SQLite en clair)', async () => {
  const db = path.join(userData, 'data/veriflow.db');
  assert.ok(existsSync(db));
  const head = readFileSync(db).subarray(0, 16).toString('latin1');
  assert.notEqual(head, 'SQLite format 3\0');
  const ks = JSON.parse(readFileSync(path.join(userData, 'data/keystore.json'), 'utf8'));
  assert.equal(ks.os_protection, null);
  assert.ok(!JSON.stringify(ks).includes(PASSWORD));
});

await step('Assistant de démarrage (7 étapes) : création d\'une organisation réelle et d\'une mission', async () => {
  await page.getByRole('dialog', { name: 'Assistant de démarrage' }).waitFor();
  await shot(page, '03-onboarding');
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByLabel('Nom de l\'organisation *').fill('ONG Espoir Kivu');
  await dlg.getByLabel('Sigle').fill('OEK');
  await dlg.getByLabel('Pays').fill('RD Congo');
  await dlg.getByRole('button', { name: 'Suivant' }).click(); // profil
  await dlg.getByRole('button', { name: 'Suivant' }).click(); // référentiel (proposition)
  await dlg.locator('.alert', { hasText: 'SYCEBNL' }).waitFor();
  await dlg.getByLabel('Je confirme ce référentiel pour cette organisation.').check();
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.getByLabel('Référence *').fill('M-2026-01');
  await dlg.getByLabel('Intitulé *').fill('Revue du contrôle interne 2026');
  await dlg.getByLabel('Début de la période auditée').fill('2026-01-01');
  await dlg.getByLabel('Fin de la période auditée').fill('2026-06-30');
  await dlg.getByRole('button', { name: 'Suivant' }).click();
  await dlg.locator('dl.kv', { hasText: 'SYCEBNL' }).waitFor();
  await dlg.getByRole('button', { name: 'Créer l\'organisation' }).click();
  await toast(page, 'Organisation créée.');
  await page.locator('select[aria-label="Organisation"] option:checked', { hasText: 'ONG Espoir Kivu' }).waitFor({ state: 'attached' });
  await page.locator('select[aria-label="Mission"] option:checked', { hasText: 'M-2026-01' }).waitFor({ state: 'attached' });
});

await step('Import CSV : aperçu, correspondance, rejet motivé, import', async () => {
  const csv = path.join(userData, 'operations.csv');
  writeFileSync(csv, 'Date;Référence;Bénéficiaire;Libellé;Montant;Devise;Mode de paiement\n05/02/2026;OP-001;Fournisseur Alpha;Achat fournitures;1250,50;USD;virement\n06/02/2026;OP-002;Fournisseur Alpha;Achat fournitures;1250,50;USD;virement\n07/02/2026;OP-003;Beta SARL;Location véhicule;;USD;espèces\n08/02/2026;OP-004;Gamma;Carburant;480;USD;espèces\n');
  await nav(page, 'Missions');
  await page.getByRole('tab', { name: 'Import de données' }).click();
  await page.locator('input[type=file][accept=".csv,.xlsx"]').setInputFiles(csv);
  const dlg = page.getByRole('dialog', { name: 'Assistant d\'import' });
  await dlg.waitFor();
  await dlg.getByRole('button', { name: 'Analyser' }).click();
  await dlg.locator('.badge', { hasText: 'Acceptées : 3' }).waitFor();
  await dlg.locator('.badge', { hasText: 'Rejetées : 1' }).waitFor();
  await shot(page, '04-import-wizard');
  await dlg.getByRole('button', { name: /Importer 3 ligne/ }).click();
  await toast(page, 'Import enregistré.');
  await page.locator('table.t td', { hasText: 'operations.csv' }).first().waitFor();
});

await step('Réimport du même fichier : aucun doublon', async () => {
  const csv = path.join(userData, 'operations.csv');
  await page.locator('input[type=file][accept=".csv,.xlsx"]').setInputFiles(csv);
  const dlg = page.getByRole('dialog', { name: 'Assistant d\'import' });
  await dlg.locator('.alert.warn', { hasText: 'déjà été importé' }).waitFor();
  await dlg.getByRole('button', { name: 'Analyser' }).click();
  await dlg.locator('.badge', { hasText: 'Nouvelles : 0' }).waitFor();
  await dlg.locator('.badge', { hasText: 'Inchangées : 3' }).waitFor();
  await page.keyboard.press('Escape');
});

await step('Détection d\'anomalies et traitement avec justification obligatoire', async () => {
  await nav(page, 'Anomalies');
  await page.getByRole('button', { name: 'Lancer la détection' }).click();
  await page.locator('.alert.ok', { hasText: 'Détection terminée' }).waitFor({ timeout: 30000 });
  const rows = page.locator('table.t tbody tr');
  assert.ok(await rows.count() > 0, 'au moins une anomalie attendue');
  await shot(page, '05-anomalies');
  await rows.first().click();
  const drawer = page.locator('aside.drawer');
  await drawer.locator('.alert', { hasText: 'Indicateur à investiguer' }).waitFor();
  await drawer.locator('select').nth(1).selectOption('confirmee');
  await drawer.getByRole('button', { name: 'Appliquer' }).click();
  await page.locator('.toast.err', { hasText: 'justification' }).first().waitFor();
  await drawer.getByLabel(/Justification/).fill('Pièces examinées : paiement en double confirmé.');
  await drawer.getByRole('button', { name: 'Appliquer' }).click();
  await toast(page, 'Statut modifié.');
  await drawer.locator('ol li', { hasText: 'Confirmée' }).first().waitFor();
  await page.keyboard.press('Escape');
});

await step('Organisation de démonstration (fictive) créée par le pipeline réel', async () => {
  await nav(page, 'Paramètres');
  await page.getByRole('tab', { name: 'Démonstration' }).click();
  await page.getByRole('button', { name: 'Créer une organisation de démonstration' }).click();
  await toast(page, 'Démonstration créée.');
  await page.locator('select[aria-label="Organisation"] option:checked', { hasText: 'DÉMO' }).waitFor({ state: 'attached' });
  await page.locator('.sidebar .alert', { hasText: 'organisation fictive' }).waitFor();
});

await step('Tableau de bord de la démonstration', async () => {
  await nav(page, 'Tableau de bord');
  await page.getByRole('heading', { name: 'Impacts financiers (sans double comptage)' }).waitFor();
  await shot(page, '06-dashboard');
});

await step('Évaluation d\'un contrôle avec proposition de risque résiduel', async () => {
  await nav(page, 'Évaluations');
  await page.locator('table.t tbody tr').first().click();
  const drawer = page.locator('aside.drawer');
  await drawer.getByRole('button', { name: /Probabilité 4 × Impact 4/ }).first().click();
  await drawer.locator('select').filter({ has: page.locator('option[value="partiellement_efficace"]') }).nth(2).selectOption('partiellement_efficace');
  await drawer.locator('.alert', { hasText: 'Proposition calculée' }).waitFor();
  await drawer.getByRole('button', { name: 'Reprendre la proposition' }).click();
  await drawer.getByRole('button', { name: 'Enregistrer l\'évaluation' }).click();
  await toast(page, 'Évaluation enregistrée.');
  await drawer.locator('p', { hasText: 'Risque résiduel validé par Awa Diallo' }).waitFor();
  await shot(page, '07-assessment');
  await page.keyboard.press('Escape');
});

await step('Constats et impacts sans double comptage', async () => {
  await nav(page, 'Constats');
  await page.getByRole('heading', { name: 'Impacts financiers — sans double comptage' }).waitFor();
  assert.ok(await page.locator('table.t tbody tr').count() >= 2);
  await shot(page, '08-findings');
});

await step('Génération du mémorandum Word et export DOCX', async () => {
  await nav(page, 'Rapports');
  await page.getByRole('button', { name: 'Générer' }).click();
  await toast(page, 'Mémorandum généré.');
  await page.locator('.alert.ok').getByRole('button', { name: 'Exporter en DOCX' }).click();
  await page.waitForTimeout(500);
  const files = (await import('node:fs')).readdirSync(saveDir).filter((f) => f.endsWith('.docx'));
  assert.equal(files.length, 1);
  const zip = await JSZip.loadAsync(readFileSync(path.join(saveDir, files[0])));
  const xml = await zip.file('word/document.xml').async('string');
  assert.ok(xml.includes('MÉMORANDUM') || xml.includes('M&#201;MORANDUM') || xml.includes('MEMORANDUM'), 'titre du mémorandum attendu');
  await page.locator('.alert.ok').getByRole('button', { name: 'Ouvrir dans Word' }).click();
  await page.waitForTimeout(500);
  assert.ok(!(await page.locator('.toast.err', { hasText: 'Document refusé' }).count()), 'le mémorandum généré doit passer le contrôle de sécurité avant ouverture');
  await shot(page, '09-reports');
});

await step('« Ouvrir dans Word » refuse un contenu qui n\'est pas un document Word sûr', async () => {
  const exe = Buffer.from('MZ\x90\x00fake').toString('base64');
  const r = await page.evaluate((b) => window.veriflow.host('file.openWord', { fileName: 'piege.docx', contentBase64: b }), exe);
  assert.equal(r.ok, false); assert.match(r.error.message, /refusé/);
});

await step('Journal d\'audit intègre', async () => {
  await nav(page, 'Paramètres');
  await page.getByRole('tab', { name: 'Journal d\'audit' }).click();
  await page.getByRole('button', { name: 'Vérifier l\'intégrité' }).click();
  await page.locator('.alert.ok', { hasText: 'Chaîne intègre' }).waitFor();
});

await step('Réinitialisation d\'un mot de passe : saisie dans une fenêtre de l\'application (window.prompt est inopérant sous Electron)', async () => {
  await page.getByRole('tab', { name: 'Utilisateurs' }).click();
  await page.getByRole('button', { name: 'Réinitialiser' }).first().click();
  const dlg = page.getByRole('dialog', { name: /Réinitialiser le mot de passe/ });
  await dlg.waitFor();
  const next = dlg.getByRole('button', { name: 'Continuer' });
  await dlg.getByLabel(/Nouveau mot de passe provisoire/).fill('court');
  assert.equal(await next.isDisabled(), true, 'mot de passe trop court accepté');
  await page.keyboard.press('Escape');
  await dlg.waitFor({ state: 'detached' });
  // Le focus revient au bouton qui a ouvert la fenêtre.
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Réinitialiser');
});

await step('Thème sombre', async () => {
  await page.getByRole('button', { name: 'Changer de thème' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await shot(page, '10-dark');
  await page.getByRole('button', { name: 'Changer de thème' }).click();
});

await step('Page sans accès réseau : toute requête externe est bloquée', async () => {
  const r = await page.evaluate(() => fetch('https://example.com').then(() => 'ok', () => 'blocked'));
  assert.equal(r, 'blocked');
  const hasNode = await page.evaluate(() => typeof (globalThis).require !== 'undefined' || typeof (globalThis).process !== 'undefined');
  assert.equal(hasNode, false);
});

await step('Verrouillage, mot de passe erroné refusé, déverrouillage', async () => {
  await page.getByRole('button', { name: 'Verrouiller' }).first().click();
  await page.getByRole('heading', { name: 'Déverrouiller VERIFLOW' }).waitFor();
  await page.getByLabel('Identifiant').fill('auditrice');
  await page.getByLabel('Mot de passe').fill('Mauvais-Mot-2026');
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.locator('.toast.err', { hasText: 'incorrect' }).first().waitFor();
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.locator('nav.sidebar').waitFor();
});

await step('Persistance après redémarrage de l\'application', async () => {
  await app.close();
  ({ app, page } = await launch());
  await page.getByRole('heading', { name: 'Déverrouiller VERIFLOW' }).waitFor();
  await page.getByLabel('Identifiant').fill('auditrice');
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.locator('select[aria-label="Organisation"] option', { hasText: 'ONG Espoir Kivu' }).waitFor({ state: 'attached' });
});

await step('Récupération d\'accès avec la clé de récupération', async () => {
  await page.getByRole('button', { name: 'Verrouiller' }).first().click();
  await page.getByRole('button', { name: /clé de récupération/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Récupération de l\'accès' });
  await dlg.getByLabel('Clé de récupération', { exact: true }).fill(recoveryKey.toLowerCase());
  await dlg.getByLabel('Identifiant du compte').fill('auditrice');
  await dlg.getByLabel('Nouveau mot de passe').fill('Nouveau-Secret-2026');
  await dlg.getByRole('button', { name: 'Rétablir l\'accès' }).click();
  await page.locator('nav.sidebar').waitFor();
  await page.getByRole('button', { name: 'Verrouiller' }).first().click();
  await page.getByLabel('Identifiant').fill('auditrice');
  await page.getByLabel('Mot de passe').fill('Nouveau-Secret-2026');
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.locator('nav.sidebar').waitFor();
});

await step('Sauvegarde chiffrée .vfbak', async () => {
  const refused = await page.evaluate(() => window.veriflow.host('backup.create', { password: 'Sauvegarde-Forte-2026', label: 'e2e', accountPassword: 'pas-le-bon' }));
  assert.equal(refused.ok, false, 'sauvegarde sans réauthentification refusée');
  const r = await page.evaluate(() => window.veriflow.host('backup.create', { password: 'Sauvegarde-Forte-2026', label: 'e2e', accountPassword: 'Nouveau-Secret-2026' }));
  assert.equal(r.ok, true, JSON.stringify(r));
  const head = readFileSync(r.result.file).subarray(0, 6).toString('latin1');
  assert.equal(head, 'VFBAK\x01');
  assert.ok(!readFileSync(r.result.file).includes(Buffer.from('ONG Espoir Kivu')));
  backupFile = r.result.file;
});

await step('Journal d\'audit : déverrouillages, récupération, sauvegarde et export tracés', async () => {
  const me = await page.evaluate(() => window.veriflow.rpc('session.me', {}));
  const orgId = me.result.orgs.find((o) => o.name === 'ONG Espoir Kivu').id;
  const log = await page.evaluate((id) => window.veriflow.rpc('audit.list', { orgId: id, limit: 500 }), orgId);
  const actions = log.result.map((a) => a.action);
  for (const a of ['auth.unlock', 'auth.recovery', 'backup.create', 'export.file', 'export.open_word']) assert.ok(actions.includes(a), `${a} attendu dans le journal`);
  assert.ok(!JSON.stringify(log.result).includes('Sauvegarde-Forte-2026'), 'aucun mot de passe dans le journal');
});

await step('Sauvegarde altérée refusée, données intactes ; restauration réelle de la sauvegarde', async () => {
  const bad = readFileSync(backupFile); bad[bad.length - 20] ^= 0xff;
  const badFile = path.join(userData, 'altere.vfbak'); writeFileSync(badFile, bad);
  const r1 = await page.evaluate((f) => window.veriflow.host('backup.restore', { password: 'Sauvegarde-Forte-2026', accountPassword: 'Nouveau-Secret-2026', file: f }), badFile);
  assert.equal(r1.ok, false);
  assert.ok((await page.evaluate(() => window.veriflow.rpc('session.me', {}))).ok, 'session et données intactes après un refus');
  // création d'un élément APRÈS la sauvegarde : il doit disparaître à la restauration
  const me = await page.evaluate(() => window.veriflow.rpc('session.me', {}));
  const orgId = me.result.orgs.find((o) => o.name === 'ONG Espoir Kivu').id;
  const tmp = await page.evaluate((id) => window.veriflow.rpc('mission.create', { orgId: id, data: { reference: 'APRES-SAUVEGARDE', title: 'Créée après la sauvegarde', type: 'revue_ci' } }), orgId);
  assert.ok(tmp.ok);
  const r2 = await page.evaluate((f) => window.veriflow.host('backup.restore', { password: 'Sauvegarde-Forte-2026', accountPassword: 'Nouveau-Secret-2026', file: f }), backupFile);
  assert.equal(r2.ok, true, JSON.stringify(r2));
  await page.getByLabel('Identifiant').waitFor();
  await page.getByLabel('Identifiant').fill('auditrice');
  await page.getByLabel('Mot de passe').fill('Nouveau-Secret-2026');
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.locator('nav.sidebar').waitFor();
  const ms = await page.evaluate((id) => window.veriflow.rpc('mission.list', { orgId: id }), orgId);
  assert.ok(ms.result.some((m) => m.data.reference === 'M-2026-01'), 'données de la sauvegarde présentes');
  assert.ok(!ms.result.some((m) => m.data.reference === 'APRES-SAUVEGARDE'), 'état ramené à la date de la sauvegarde');
  const log = await page.evaluate((id) => window.veriflow.rpc('audit.list', { orgId: id, limit: 50 }), orgId);
  assert.ok(log.result.some((a) => a.action === 'backup.restore'), 'restauration tracée');
  const v = await page.evaluate((id) => window.veriflow.rpc('audit.verify', { orgId: id }), orgId);
  assert.equal(v.result.ok, true, 'chaîne du journal intègre après restauration');
});

await app.close();
writeFileSync(path.join(shots, 'desktop-results.json'), JSON.stringify({ at: new Date().toISOString(), network: process.env.VERIFLOW_OFFLINE === '1' ? 'aucun (unshare -rn)' : 'disponible', results }, null, 1));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} étapes réussies.`);
