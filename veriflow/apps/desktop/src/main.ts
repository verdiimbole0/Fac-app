// Processus principal Electron de VERIFLOW.
// Sécurité : contextIsolation, sandbox, aucun Node dans la page, protocole app:// dédié avec CSP stricte,
// navigation et nouvelles fenêtres bloquées, permissions refusées, IPC limité à deux canaux validés,
// clé de base de données uniquement en mémoire pendant la session (effacée au verrouillage).
import { app, BrowserWindow, dialog, ipcMain, net, protocol, safeStorage, session, shell, type IpcMainInvokeEvent } from 'electron';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import {
  appendAudit, verifyPassword, createBackup, createKeystore, createLocalUser, createVeriflow, hashPassword, KeystoreError, openDatabase, removeUser, restoreBackup, rotateRecoveryKey,
  setUserPassword, toPublicError, unlockWithPassword, unlockWithRecovery, validateKeystore, DatabaseLockedError,
  type KeystoreFile, type OsProtector, type Session, type Veriflow,
} from '@veriflow/services';
import { linkOrg, linkedOrgs, normalizeServerUrl, ping, syncOrg, unlinkOrg, type Fetch } from './syncClient';
import { checkFile } from '@veriflow/core';

const APP_VERSION = app.getVersion();
// Points d'entrée de test (dialogues contournés, coffre simulé) : jamais actifs dans l'application installée.
const isTest = process.env.VERIFLOW_E2E === '1' && !app.isPackaged;
if (process.env.VERIFLOW_USER_DATA) app.setPath('userData', process.env.VERIFLOW_USER_DATA); // tests / installations portables
const DATA = () => path.join(app.getPath('userData'), 'data');
const P = { keystore: () => path.join(DATA(), 'keystore.json'), db: () => path.join(DATA(), 'veriflow.db'), att: () => path.join(DATA(), 'attachments'), prefs: () => path.join(DATA(), 'preferences.json'), exports: () => path.join(app.getPath('temp'), 'veriflow-exports') };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('lang', 'fr'); // messages natifs (validation des formulaires) en français
// Version installée : refus des options de débogage à distance, qui permettraient à un autre programme de piloter
// l'application déverrouillée (les options d'inspection Node sont, elles, neutralisées par les fusibles Electron).
if (app.isPackaged && ['remote-debugging-port', 'remote-debugging-pipe', 'inspect', 'inspect-brk'].some((f) => app.commandLine.hasSwitch(f))) {
  console.error('VERIFLOW : options de débogage refusées dans la version installée.');
  app.exit(1);
}
if (!app.requestSingleInstanceLock()) app.quit();

// ------------------------------------------------------------------ coffre du système
const osProtector: OsProtector = {
  name: process.platform === 'win32' ? 'Windows DPAPI' : process.platform === 'darwin' ? 'Trousseau macOS' : 'Trousseau du système (libsecret)',
  available: () => {
    if (isTest && process.env.VERIFLOW_NO_OS_VAULT === '1') return false;
    if (!safeStorage.isEncryptionAvailable()) return false;
    return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'; // « basic_text » n'est pas un vrai coffre
  },
  encrypt: (b) => safeStorage.encryptString(b.toString('base64')),
  decrypt: (b) => Buffer.from(safeStorage.decryptString(b), 'base64'),
};

// ------------------------------------------------------------------ état de session
let win: BrowserWindow | null = null;
let svc: Veriflow | null = null;
let dbKey: Buffer | null = null;
let ks: KeystoreFile | null = null;
let sess: Session | null = null;
let lastActivity = Date.now();
let syncing = false;
let skipKeystoreHook = false;
let startupError: string | null = null;

const prefs = { autoLockMinutes: 15 };
function loadPrefs() { try { Object.assign(prefs, z.object({ autoLockMinutes: z.number().int().min(1).max(240) }).partial().parse(JSON.parse(readFileSync(P.prefs(), 'utf8')))); } catch { /* défauts */ } }
function savePrefs() { writeFileSync(P.prefs(), JSON.stringify(prefs), { mode: 0o600 }); }
function loadKeystore(): KeystoreFile | null {
  if (!existsSync(P.keystore())) return null;
  return validateKeystore(JSON.parse(readFileSync(P.keystore(), 'utf8')));
}
function saveKeystore() { if (!ks) return; const tmp = P.keystore() + '.tmp'; writeFileSync(tmp, JSON.stringify(ks, null, 1), { mode: 0o600 }); renameSync(tmp, P.keystore()); }

const host = {
  appVersion: APP_VERSION,
  onUserPasswordSet: async (username: string, password: string) => { if (skipKeystoreHook || !ks || !dbKey) return; await setUserPassword(ks, dbKey, username, password, osProtector); saveKeystore(); },
  onUserRemoved: async (username: string) => { if (!ks) return; removeUser(ks, username); saveKeystore(); },
  ai: null,
};

function openService(key: Buffer) {
  const db = openDatabase(P.db(), key);
  svc = createVeriflow({ db, mode: 'client', attachmentsDir: P.att(), host });
  dbKey = key;
}
function sessionFor(username: string): Session {
  const u = svc!.db.prepare('SELECT id, username, display_name, is_system_admin, disabled FROM users WHERE username = ? COLLATE NOCASE').get(username) as any;
  if (!u || u.disabled) throw new KeystoreError('Compte inconnu ou désactivé sur ce poste.', 'unknown_user');
  svc!.db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), u.id);
  return { userId: u.id, username: u.username, displayName: u.display_name, isSystemAdmin: !!u.is_system_admin };
}
function lock(reason = 'manual') {
  try { svc?.db.close(); } catch { /* déjà fermée */ }
  svc = null; sess = null;
  if (dbKey) { dbKey.fill(0); dbKey = null; }
  if (reason !== 'quit') win?.webContents.send('vf:event', 'locked', { reason });
}

// ------------------------------------------------------------------ actions de l'hôte (validées)
const S = z.string().max(500);
const PW = z.string().min(1).max(200);
/**
 * Requêtes de synchronisation : session réseau dédiée, en mémoire, distincte de celle de la page (dont tout accès
 * réseau est bloqué). Seul le processus principal l'utilise ; aucun cookie ni cache n'est conservé sur disque.
 */
let syncSession: Electron.Session | null = null;
const fetcher: Fetch = (url, init) => {
  if (!syncSession) {
    syncSession = session.fromPartition('veriflow-sync');
    syncSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    syncSession.setPermissionCheckHandler(() => false);
  }
  return syncSession.fetch(url, { ...(init as any), cache: 'no-store', credentials: 'omit' }) as any;
};

async function saveDialog(defaultName: string, filters: Electron.FileFilter[]) {
  const r = isTest && process.env.VERIFLOW_E2E_SAVE_DIR ? { canceled: false, filePath: path.join(process.env.VERIFLOW_E2E_SAVE_DIR, defaultName) } : await dialog.showSaveDialog(win!, { defaultPath: defaultName, filters });
  return r.canceled || !r.filePath ? null : r.filePath;
}

/** Format des identifiants générés par VERIFLOW (même règle que le service et le serveur). */
const ZID = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'Identifiant invalide.');
/** Réauthentification pour les opérations sensibles (sauvegarde, restauration) : mot de passe du compte connecté. */
async function reauth(accountPassword: string) {
  const h = (svc!.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(sess!.userId) as { password_hash: string } | undefined)?.password_hash;
  if (!h || !(await verifyPassword(h, accountPassword))) throw new Error('Mot de passe du compte incorrect : opération refusée.');
}
/** Journalise une action propre au poste (déverrouillage, sauvegarde, export…) dans le journal chaîné. */
function hostAudit(action: string, details: Record<string, unknown> = {}, orgId: string | null = null) {
  if (svc && sess) appendAudit(svc.db, { user_id: sess.userId, org_id: orgId, action, details });
}
const hostActions: Record<string, (p: any) => Promise<unknown> | unknown> = {
  state: () => ({ stage: startupError ? 'error' : !ks ? 'setup' : sess ? 'unlocked' : 'locked', error: startupError, osProtection: ks ? ks.os_protection : (osProtector.available() ? osProtector.name : null), autoLockMinutes: prefs.autoLockMinutes, dataDir: DATA(), appVersion: APP_VERSION }),
  setup: async (p) => {
    const x = z.object({ username: z.string().regex(/^[a-zA-Z0-9._-]{3,40}$/, 'Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -).'), display_name: z.string().trim().min(1).max(200), password: PW }).strict().parse(p);
    if (ks || existsSync(P.db())) throw new Error('VERIFLOW est déjà initialisé sur ce poste.');
    const { checkPasswordStrength } = await import('@veriflow/services');
    checkPasswordStrength(x.password, x.username);
    const created = await createKeystore(x.username, x.password, osProtector);
    ks = created.file; saveKeystore();
    openService(created.key);
    skipKeystoreHook = true;
    try { await createLocalUser({ svc: svc! }, { username: x.username, display_name: x.display_name, password: x.password, is_system_admin: true }); } finally { skipKeystoreHook = false; }
    sess = sessionFor(x.username); lastActivity = Date.now();
    return { recoveryKey: created.recoveryKey };
  },
  unlock: async (p) => {
    const x = z.object({ username: z.string().max(100), password: PW }).strict().parse(p);
    if (!ks) throw new Error('Aucun coffre sur ce poste.');
    if (sess) return { ok: true };
    try {
      const key = await unlockWithPassword(ks, x.username, x.password, osProtector);
      saveKeystore();
      openService(key);
      sess = sessionFor(x.username); lastActivity = Date.now();
      hostAudit('auth.unlock');
      return { ok: true };
    } catch (e) { saveKeystore(); if (svc && !sess) lock('failed'); throw e; }
  },
  recover: async (p) => {
    const x = z.object({ recoveryKey: z.string().max(100), username: z.string().max(100), newPassword: PW }).strict().parse(p);
    if (!ks) throw new Error('Aucun coffre sur ce poste.');
    const key = await unlockWithRecovery(ks, x.recoveryKey);
    openService(key);
    try {
      const { checkPasswordStrength } = await import('@veriflow/services');
      checkPasswordStrength(x.newPassword, x.username);
      const u = svc!.db.prepare('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE AND disabled = 0').get(x.username) as any;
      if (!u) throw new Error('Compte inconnu ou désactivé.');
      svc!.db.prepare('UPDATE users SET password_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?').run(await hashPassword(x.newPassword), u.id);
      await setUserPassword(ks, key, u.username, x.newPassword, osProtector); saveKeystore();
      sess = sessionFor(u.username); lastActivity = Date.now();
      hostAudit('auth.recovery', { username: u.username });
      return { ok: true };
    } catch (e) { lock('failed'); throw e; }
  },
  lock: () => { lock(); return { ok: true }; },
  activity: () => { lastActivity = Date.now(); return { ok: true }; },
  'net.status': async () => {
    // Le serveur peut être sur le réseau local sans accès Internet : c'est sa joignabilité qui compte.
    const orgs = svc ? linkedOrgs(svc.db) : [];
    if (!orgs.length) return { online: net.isOnline() };
    const url = (svc!.db.prepare('SELECT server_url FROM sync_state WHERE org_id = ?').get(orgs[0]) as any).server_url;
    return { online: await ping(fetcher, url) };
  },
  'settings.autoLock': (p) => { prefs.autoLockMinutes = z.object({ minutes: z.number().int().min(1).max(240) }).strict().parse(p).minutes; savePrefs(); return { ok: true }; },
  'recovery.rotate': async (p) => {
    const { password } = z.object({ password: PW }).strict().parse(p);
    await unlockWithPassword(ks!, sess!.username, password, osProtector).catch((e) => { saveKeystore(); throw e; });
    const recoveryKey = await rotateRecoveryKey(ks!, dbKey!); saveKeystore();
    hostAudit('security.recovery_rotate');
    return { recoveryKey };
  },
  'backup.create': async (p) => {
    const x = z.object({ password: z.string().max(200), accountPassword: z.string().max(200), label: z.string().max(200).default('') }).strict().parse(p);
    await reauth(x.accountPassword);
    const file = await saveDialog(`VERIFLOW_${new Date().toISOString().slice(0, 10)}.vfbak`, [{ name: 'Sauvegarde VERIFLOW', extensions: ['vfbak'] }]);
    if (!file) return { cancelled: true };
    const r = await createBackup(svc!.db, dbKey!, P.att(), x.password, file, { appVersion: APP_VERSION, label: x.label, tmpDir: app.getPath('temp') });
    hostAudit('backup.create', { size: r.size, sha256: r.sha256, label: x.label });
    return { file: r.file, size: r.size, sha256: r.sha256 };
  },
  'backup.restore': async (p) => {
    const x = z.object({ password: z.string().max(200), accountPassword: z.string().max(200), file: z.string().max(1000).optional() }).strict().parse(p);
    if (!sess?.isSystemAdmin) throw new Error('Restauration réservée à l\'administrateur système.');
    await reauth(x.accountPassword);
    let file = isTest ? x.file : undefined;
    if (!file) { const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Sauvegarde VERIFLOW', extensions: ['vfbak'] }] }); if (r.canceled || !r.filePaths[0]) return { cancelled: true }; file = r.filePaths[0]; }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const stage = path.join(app.getPath('userData'), `restore-${stamp}`);
    mkdirSync(stage, { recursive: true });
    const key = Buffer.from(dbKey!);
    const res = await restoreBackup(readFileSync(file), x.password, path.join(stage, 'veriflow.db'), path.join(stage, 'attachments'), key);
    const who = sess!.userId;
    lock('restore');
    const prev = path.join(app.getPath('userData'), `previous-${stamp}`);
    mkdirSync(prev, { recursive: true });
    for (const f of ['veriflow.db', 'veriflow.db-wal', 'veriflow.db-shm', 'attachments']) if (existsSync(path.join(DATA(), f))) renameSync(path.join(DATA(), f), path.join(prev, f));
    renameSync(path.join(stage, 'veriflow.db'), P.db());
    renameSync(path.join(stage, 'attachments'), P.att());
    rmSync(stage, { recursive: true, force: true });
    { const rdb = openDatabase(P.db(), key); try { appendAudit(rdb, { user_id: who, org_id: null, action: 'backup.restore', details: { attachments: res.attachments, file: path.basename(file) } }); } finally { rdb.close(); } }
    key.fill(0);
    win?.webContents.send('vf:event', 'locked', { reason: 'restore' });
    return { ok: true, attachments: res.attachments, previousData: prev };
  },
  'file.save': async (p) => {
    const x = z.object({ fileName: z.string().max(255), contentBase64: z.string() }).strict().parse(p);
    const safe = path.basename(x.fileName).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') || 'export';
    const file = await saveDialog(safe, [{ name: 'Fichier', extensions: [path.extname(safe).slice(1) || '*'] }]);
    if (!file) return { cancelled: true };
    writeFileSync(file, Buffer.from(x.contentBase64, 'base64'));
    hostAudit('export.file', { fileName: path.basename(file) });
    return { file };
  },
  'file.openWord': async (p) => {
    const x = z.object({ fileName: z.string().max(255), contentBase64: z.string() }).strict().parse(p);
    const safe = path.basename(x.fileName).replace(/[^A-Za-z0-9._-]/g, '_');
    if (!safe.toLowerCase().endsWith('.docx')) throw new Error('Seuls les documents Word peuvent être ouverts.');
    // Défense en profondeur : le contenu confié à Word doit être un document Word valide, sans macro, ActiveX,
    // objet incorporé ni lien externe (même si l'interface était compromise).
    const buf = Buffer.from(x.contentBase64, 'base64');
    const chk = checkFile(safe, buf);
    if (!chk.ok || chk.kind !== 'docx' || chk.warnings.length) throw new Error(`Document refusé : ${chk.reason ?? chk.warnings.join(' ')}`);
    mkdirSync(P.exports(), { recursive: true, mode: 0o700 });
    const file = path.join(P.exports(), safe);
    writeFileSync(file, buf, { mode: 0o600 });
    hostAudit('export.open_word', { fileName: safe });
    if (isTest) return { file };
    const err = await shell.openPath(file);
    if (err) throw new Error(`Impossible d'ouvrir le document (Word ou un traitement de texte compatible est-il installé ?) : ${err}`);
    return { file };
  },
  'sync.link': async (p) => {
    const x = z.object({ orgId: ZID, serverUrl: S, username: z.string().max(100), password: PW, totp: z.string().max(10).default('') }).strict().parse(p);
    const local = !!svc!.db.prepare('SELECT 1 FROM organizations WHERE id = ? AND deleted_at IS NULL').get(x.orgId);
    // Publier une organisation du poste : rôle de gestion requis. Rejoindre une organisation du serveur : administrateur du poste.
    if (local ? !['admin_systeme', 'admin_org', 'chef_mission'].includes(svc!.roleFor(sess!, x.orgId) ?? '') : !sess!.isSystemAdmin) throw new Error('Permission insuffisante pour associer cette organisation.');
    const r = await linkOrg(svc!, fetcher, { ...x, deviceName: `${hostname()} (VERIFLOW ${APP_VERSION})`, localUserId: sess!.userId });
    hostAudit('sync.link', { server: new URL(normalizeServerUrl(x.serverUrl)).host, joined: !local, role: r.role }, x.orgId);
    if (!local) await syncOrg(svc!, fetcher, x.orgId);
    return { ...r, joined: !local };
  },
  'sync.unlink': (p) => { const { orgId } = z.object({ orgId: ZID }).strict().parse(p); if (!svc!.roleFor(sess!, orgId)) throw new Error('Accès refusé.'); unlinkOrg(svc!.db, orgId); return { ok: true }; },
  'sync.now': async (p) => {
    const { orgId } = z.object({ orgId: ZID }).strict().parse(p);
    if (!svc!.roleFor(sess!, orgId)) throw new Error('Accès refusé.');
    if (syncing) throw new Error('Une synchronisation est déjà en cours.');
    syncing = true;
    try { const r = await syncOrg(svc!, fetcher, orgId); win?.webContents.send('vf:event', 'sync', r); return r; } finally { syncing = false; }
  },
};
const NEEDS_SESSION = new Set(['recovery.rotate', 'backup.create', 'backup.restore', 'file.save', 'file.openWord', 'sync.link', 'sync.unlink', 'sync.now', 'settings.autoLock']);

function trusted(e: IpcMainInvokeEvent) {
  return !!win && e.sender === win.webContents && e.senderFrame?.url.startsWith('app://veriflow/') === true;
}

ipcMain.handle('vf:rpc', async (e, name: unknown, params: unknown) => {
  if (!trusted(e)) return { ok: false, error: { code: 'forbidden', message: 'Origine non autorisée.' } };
  if (!svc || !sess) return { ok: false, error: { code: 'locked', message: 'Session verrouillée.' } };
  if (typeof name !== 'string' || name.length > 60) return { ok: false, error: { code: 'invalid', message: 'Méthode invalide.' } };
  lastActivity = Date.now();
  return svc.call(name, params ?? {}, sess);
});
ipcMain.handle('vf:host', async (e, action: unknown, params: unknown) => {
  if (!trusted(e)) return { ok: false, error: { code: 'forbidden', message: 'Origine non autorisée.' } };
  if (typeof action !== 'string' || !Object.hasOwn(hostActions, action)) return { ok: false, error: { code: 'invalid', message: 'Action inconnue.' } };
  if (NEEDS_SESSION.has(action) && (!svc || !sess)) return { ok: false, error: { code: 'locked', message: 'Session verrouillée.' } };
  try { return { ok: true, result: await hostActions[action](params ?? {}) }; }
  catch (err) {
    if (err instanceof z.ZodError) return { ok: false, error: { code: 'invalid', message: `Données invalides : ${err.issues.map((i) => `${i.path.join('.') || 'paramètres'} — ${i.message}`).join(' ; ')}` } };
    if (err instanceof KeystoreError) return { ok: false, error: { code: err.code === 'locked' ? 'locked' : 'invalid', message: err.message } };
    if (err instanceof DatabaseLockedError) return { ok: false, error: { code: 'locked', message: 'Base de données illisible avec cette clé.' } };
    return { ok: false, error: toPublicError(err) };
  }
});

// ------------------------------------------------------------------ fenêtre et protocole
const WEB = path.join(__dirname, 'web');
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'";

function serveApp() {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    if (u.host !== 'veriflow') return new Response('Interdit', { status: 403 });
    const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
    const file = path.normalize(path.join(WEB, rel));
    if (!file.startsWith(WEB + path.sep) || !existsSync(file)) return new Response('Introuvable', { status: 404 });
    return new Response(readFileSync(file), { headers: { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'cross-origin-opener-policy': 'same-origin' } });
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1024, minHeight: 680, show: false, title: 'VERIFLOW', backgroundColor: '#f5f5f7',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, spellcheck: false, devTools: !app.isPackaged || isTest },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win?.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://veriflow/')) e.preventDefault(); });
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
  void win.loadURL('app://veriflow/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('web-contents-created', (_e, wc) => wc.on('will-navigate', (ev, url) => { if (!url.startsWith('app://veriflow/')) ev.preventDefault(); }));

app.whenReady().then(() => {
  mkdirSync(DATA(), { recursive: true, mode: 0o700 });
  loadPrefs();
  try { ks = loadKeystore(); } catch { startupError = 'Le coffre de clé de ce poste est illisible ou altéré. Restaurez une sauvegarde ou contactez l\'administrateur.'; }
  if (!ks && existsSync(P.db())) startupError = 'Une base de données existe mais son coffre de clé est absent : ouverture impossible (aucune donnée ne sera lue). Restaurez le fichier keystore.json ou une sauvegarde.';
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|devtools|data|blob):/.test(d.url) })); // la page n'accède jamais au réseau
  serveApp();
  createWindow();
  // Verrouillage automatique et synchronisation périodique
  setInterval(() => {
    if (sess && Date.now() - lastActivity > prefs.autoLockMinutes * 60_000) lock('idle');
  }, 15_000);
  setInterval(async () => {
    if (!svc || !sess || syncing || !net.isOnline()) return;
    for (const orgId of linkedOrgs(svc.db)) {
      syncing = true;
      try { const r = await syncOrg(svc, fetcher, orgId); win?.webContents.send('vf:event', 'sync', r); } catch { win?.webContents.send('vf:event', 'sync', { error: true }); } finally { syncing = false; }
    }
  }, 60_000);
});
app.on('window-all-closed', () => { lock('quit'); app.quit(); });
app.on('before-quit', () => lock('quit'));
