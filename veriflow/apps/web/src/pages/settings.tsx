import { useState } from 'react';
import { RefreshCw, ShieldCheck, Trash2, RotateCcw } from 'lucide-react';
import { ROLES } from '@veriflow/core-browser';
import { call, host, isDesktop } from '../api';
import { useApp } from '../app';
import { t } from '../i18n';
import { Badge, Confirm, Empty, Field, Modal, NeedContext, Prompt, Select, Tabs, fmtDate, useAction, useLoad } from '../ui';

type Tab = 'general' | 'account' | 'users' | 'security' | 'backup' | 'sync' | 'audit' | 'trash' | 'demo' | 'ai' | 'about';

export function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const { me, can } = useApp();
  const [tab, setTab] = useState<Tab>('general');
  const items: [Tab, string][] = [['general', 'Général'], ['account', 'Mon compte'], ...(me.user.is_system_admin ? [['users', 'Utilisateurs'] as [Tab, string]] : []), ['security', 'Sécurité'],
    ...(isDesktop ? [['backup', 'Sauvegarde'] as [Tab, string]] : []), ['sync', 'Synchronisation'], ...(can('audit.read') ? [['audit', 'Journal d\'audit'] as [Tab, string]] : []), ['trash', 'Corbeille'], ['demo', 'Démonstration'], ['ai', 'Assistance IA'], ['about', 'À propos']];
  return (
    <>
      <div className="page-head"><div><h1>Paramètres</h1></div></div>
      <Tabs value={tab} onChange={setTab} items={items} />
      {tab === 'general' && <General />}
      {tab === 'account' && <Account />}
      {tab === 'users' && <Users />}
      {tab === 'security' && <Security onLogout={onLogout} />}
      {tab === 'backup' && <Backup />}
      {tab === 'sync' && <Sync />}
      {tab === 'audit' && <Audit />}
      {tab === 'trash' && <TrashPanel />}
      {tab === 'demo' && <Demo />}
      {tab === 'ai' && <Ai />}
      {tab === 'about' && <About />}
    </>
  );
}

function General() {
  const { theme, setTheme } = useApp();
  return (
    <div className="card"><div className="grid2">
      <Field label="Apparence"><Select value={theme} options={{ system: 'Comme le système', light: 'Clair', dark: 'Sombre' }} onChange={setTheme} /></Field>
      <Field label="Langue"><Select value="fr" options={{ fr: 'Français' }} onChange={() => undefined} /></Field>
    </div></div>
  );
}

function Account() {
  const { me } = useApp();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const { run, busy } = useAction();
  return (
    <div className="card col" style={{ maxWidth: 520 }}>
      <dl className="kv"><dt>Identifiant</dt><dd>{me.user.username}</dd><dt>Nom</dt><dd>{me.user.display_name}</dd><dt>Administrateur système</dt><dd>{me.user.is_system_admin ? 'Oui' : 'Non'}</dd></dl>
      <h3>Changer de mot de passe</h3>
      <Field label="Mot de passe actuel"><input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} /></Field>
      <Field label="Nouveau mot de passe" hint="12 caractères minimum, majuscules, minuscules et chiffres"><input type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} /></Field>
      <Field label="Confirmation"><input type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
      <div className="row end"><button className="btn primary" disabled={busy || !f.next || f.next !== f.confirm} onClick={async () => { if (await run(() => call('users.changePassword', { current: f.current, next: f.next }), 'Mot de passe modifié.')) setF({ current: '', next: '', confirm: '' }); }}>Modifier</button></div>
      {!isDesktop && <Mfa />}
    </div>
  );
}

function Mfa() {
  const st = useLoad<any>(() => host('mfa.status'), []);
  const [setup, setSetup] = useState<any | null>(null);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const { run } = useAction();
  return (
    <>
      <h3>Double authentification (TOTP)</h3>
      {st.data?.enabled ? <><Badge kind="ok">Activée</Badge><Field label="Mot de passe pour désactiver"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <button className="btn danger" onClick={async () => { if (await run(() => host('mfa.disable', { password: pw }), 'Double authentification désactivée.')) { setPw(''); st.reload(); } }}>Désactiver</button></>
        : setup ? <><p className="small">Ajoutez ce secret dans votre application d'authentification (saisie manuelle), puis saisissez le code affiché.</p><div className="recovery">{setup.secret}</div><p className="muted small mono" style={{ wordBreak: 'break-all' }}>{setup.uri}</p>
          <Field label="Code à 6 chiffres"><input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
          <button className="btn primary" onClick={async () => { if (await run(() => host('mfa.enable', { code }), 'Double authentification activée.')) { setSetup(null); st.reload(); } }}>Activer</button></>
          : <button className="btn" onClick={async () => setSetup(await run(() => host('mfa.setup')))}>Configurer la double authentification</button>}
    </>
  );
}

function Users() {
  const l = useLoad<any[]>(() => call('users.list'), []);
  const [create, setCreate] = useState<any | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; action: (pw: string) => Promise<unknown> } | null>(null);
  const { run } = useAction();
  const [resetFor, setResetFor] = useState<any | null>(null);
  return (
    <div className="card">
      <div className="row end"><button className="btn" onClick={() => setCreate({ username: '', display_name: '', email: '', new_password: '', is_system_admin: false })}>Nouvel utilisateur</button></div>
      <table className="t"><thead><tr><th>Identifiant</th><th>Nom</th><th>Admin</th><th>Dernière connexion</th><th>État</th><th /></tr></thead><tbody>
        {l.data?.map((u) => <tr key={u.id}><td className="mono">{u.username}</td><td>{u.display_name}</td><td>{u.is_system_admin ? 'Oui' : ''}</td><td>{fmtDate(u.last_login_at)}</td>
          <td>{u.disabled ? <Badge kind="danger">Désactivé</Badge> : u.locked_until && u.locked_until > new Date().toISOString() ? <Badge kind="warn">Verrouillé</Badge> : <Badge kind="ok">Actif</Badge>}</td>
          <td className="num"><button className="btn ghost sm" onClick={() => setConfirm({ title: u.disabled ? 'Réactiver le compte' : 'Désactiver le compte', action: (password) => call('users.setDisabled', { userId: u.id, disabled: !u.disabled, password }) })}>{u.disabled ? 'Réactiver' : 'Désactiver'}</button>
            <button className="btn ghost sm" onClick={() => setResetFor(u)}>Réinitialiser</button></td></tr>)}
      </tbody></table>
      {resetFor && <Prompt title={`Réinitialiser le mot de passe de ${resetFor.username}`} label="Nouveau mot de passe provisoire" hint="12 caractères min., majuscules, minuscules, chiffres" type="password" minLength={12} submitLabel="Continuer"
        onClose={() => setResetFor(null)}
        onSubmit={(np) => { const u = resetFor; setResetFor(null); setConfirm({ title: 'Réinitialiser le mot de passe', action: (password) => call('users.resetPassword', { userId: u.id, new_password: np, password }) }); }} />}
      {create && <Modal title="Nouvel utilisateur" onClose={() => setCreate(null)} footer={<><button className="btn" onClick={() => setCreate(null)}>Annuler</button><button className="btn primary" onClick={() => setConfirm({ title: 'Créer l\'utilisateur', action: async (password) => { await call('users.create', { ...create, password }); setCreate(null); } })}>Créer</button></>}>
        <div className="grid2">
          <Field label="Identifiant"><input value={create.username} onChange={(e) => setCreate({ ...create, username: e.target.value })} /></Field>
          <Field label="Nom affiché"><input value={create.display_name} onChange={(e) => setCreate({ ...create, display_name: e.target.value })} /></Field>
          <Field label="Courriel"><input type="email" value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} /></Field>
          <Field label="Mot de passe provisoire"><input type="password" autoComplete="new-password" value={create.new_password} onChange={(e) => setCreate({ ...create, new_password: e.target.value })} /></Field>
          <label className="check"><input type="checkbox" checked={create.is_system_admin} onChange={(e) => setCreate({ ...create, is_system_admin: e.target.checked })} /> Administrateur système</label>
        </div>
        <p className="muted small">Ajoutez ensuite l'utilisateur comme membre d'une organisation (Organisations › Membres) avec le rôle adapté.</p>
      </Modal>}
      {confirm && <Confirm title={confirm.title} withPassword message="Opération sensible : confirmez avec votre mot de passe." onClose={() => setConfirm(null)} onConfirm={async (pw) => { if (await run(() => confirm.action(pw!), 'Opération effectuée.')) l.reload(); }} />}
    </div>
  );
}

function Security({ onLogout }: { onLogout: () => void }) {
  const st = useLoad<any>(() => host('state'), []);
  const [rk, setRk] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const { run, busy } = useAction();
  return (
    <div className="card col" style={{ maxWidth: 640 }}>
      {isDesktop ? <>
        <dl className="kv">
          <dt>Chiffrement de la base</dt><dd><ShieldCheck size={14} /> SQLCipher (AES-256), clé aléatoire de 256 bits</dd>
          <dt>Protection de la clé</dt><dd>Mot de passe (Argon2id){st.data?.osProtection ? ` + coffre du système (${st.data.osProtection})` : ' — coffre du système indisponible sur ce poste'}</dd>
          <dt>Pièces jointes</dt><dd>AES-256-GCM, une clé dérivée par pièce</dd>
          <dt>Verrouillage automatique</dt><dd>après {st.data?.autoLockMinutes ?? 15} minutes d'inactivité</dd>
          <dt>Emplacement des données</dt><dd className="mono small">{st.data?.dataDir}</dd>
        </dl>
        <Field label="Délai de verrouillage automatique (minutes)"><Select value={String(st.data?.autoLockMinutes ?? 15)} options={['5', '10', '15', '30', '60'].map((x) => [x, x])} onChange={async (v) => { if (await run(() => host('settings.autoLock', { minutes: Number(v) }), 'Délai enregistré.')) st.reload(); }} /></Field>
        <h3>Clé de récupération</h3>
        <p className="small muted">Générer une nouvelle clé invalide immédiatement l'ancienne.</p>
        {rk ? <><div className="recovery">{rk}</div><p className="small">Conservez-la en lieu sûr : elle ne sera plus affichée.</p><button className="btn" onClick={() => setRk(null)}>J'ai conservé la clé</button></>
          : <div className="row"><input type="password" placeholder="Votre mot de passe" style={{ maxWidth: 240 }} value={pw} onChange={(e) => setPw(e.target.value)} />
            <button className="btn" disabled={!pw || busy} onClick={async () => { const r = await run<any>(() => host('recovery.rotate', { password: pw })); if (r) { setRk(r.recoveryKey); setPw(''); } }}>Générer une nouvelle clé</button></div>}
        <h3>Session</h3><div><button className="btn" onClick={onLogout}>Verrouiller maintenant</button></div>
      </> : <>
        <dl className="kv"><dt>Connexion</dt><dd>HTTPS (TLS), cookie de session sécurisé (HttpOnly, SameSite=Strict), jeton anti-CSRF</dd><dt>Mots de passe</dt><dd>Argon2id, verrouillage progressif après échecs</dd><dt>Données</dt><dd>Base SQLCipher chiffrée par organisation</dd></dl>
        <Devices />
      </>}
    </div>
  );
}

function Devices() {
  const l = useLoad<any[]>(() => host('sessions.list'), []);
  const { run } = useAction();
  return (
    <>
      <h3>Sessions et appareils</h3>
      {!l.data?.length ? <p className="muted small">Aucune.</p> : <table className="t small"><tbody>{l.data.map((s) => <tr key={s.id}><td>{s.label}{s.current && <> <Badge kind="ok">cet appareil</Badge></>}</td><td>{fmtDate(s.created_at)}</td><td>{fmtDate(s.last_seen_at)}</td>
        <td className="num">{!s.current && <button className="btn ghost sm" onClick={async () => { if (await run(() => host('sessions.revoke', { id: s.id }), 'Session révoquée.')) l.reload(); }}>Révoquer</button>}</td></tr>)}</tbody></table>}
    </>
  );
}

function Backup() {
  const [b, setB] = useState({ password: '', confirm: '', label: '', accountPassword: '' });
  const [r, setR] = useState({ password: '', accountPassword: '' });
  const { run, busy } = useAction();
  const [done, setDone] = useState<{ file: string; size: number; sha256: string } | null>(null);
  return (
    <div className="grid2">
      <div className="card col">
        <h3>Créer une sauvegarde</h3>
        <p className="small muted">Fichier .vfbak chiffré (AES-256-GCM, clé dérivée du mot de passe de sauvegarde par Argon2id) contenant la base, les pièces jointes et un manifeste d'intégrité. Conservez le mot de passe de sauvegarde séparément : sans lui, la restauration est impossible.</p>
        <Field label="Libellé"><input value={b.label} onChange={(e) => setB({ ...b, label: e.target.value })} /></Field>
        <Field label="Mot de passe de sauvegarde (12 caractères min.)"><input type="password" autoComplete="new-password" value={b.password} onChange={(e) => setB({ ...b, password: e.target.value })} /></Field>
        <Field label="Confirmation"><input type="password" autoComplete="new-password" value={b.confirm} onChange={(e) => setB({ ...b, confirm: e.target.value })} /></Field>
        <Field label="Votre mot de passe (confirmation de l'opération)"><input type="password" autoComplete="current-password" value={b.accountPassword} onChange={(e) => setB({ ...b, accountPassword: e.target.value })} /></Field>
        <button className="btn primary" disabled={busy || !b.password || b.password !== b.confirm || !b.accountPassword} onClick={async () => { const x = await run<any>(() => host('backup.create', { password: b.password, label: b.label, accountPassword: b.accountPassword }), 'Sauvegarde créée.'); if (x?.file) { setB({ password: '', confirm: '', label: '', accountPassword: '' }); setDone(x); } }}>{busy ? 'Sauvegarde…' : 'Choisir l\'emplacement et sauvegarder'}</button>
        {done && <div className="alert ok small">Sauvegarde enregistrée : <span className="mono">{done.file}</span> ({Math.round(done.size / 1024)} Ko)<br />Empreinte SHA-256 : <span className="mono" style={{ wordBreak: 'break-all' }}>{done.sha256}</span></div>}
      </div>
      <div className="card col">
        <h3>Restaurer</h3>
        <div className="alert warn small">La restauration remplace les données de ce poste par celles de la sauvegarde. Les données actuelles sont conservées dans un dossier daté (non supprimées). L'application redémarre ensuite.</div>
        <Field label="Mot de passe de la sauvegarde"><input type="password" value={r.password} onChange={(e) => setR({ ...r, password: e.target.value })} /></Field>
        <Field label="Votre mot de passe (confirmation de l'opération)"><input type="password" autoComplete="current-password" value={r.accountPassword} onChange={(e) => setR({ ...r, accountPassword: e.target.value })} /></Field>
        <button className="btn danger" disabled={busy || !r.password || !r.accountPassword} onClick={() => run(() => host('backup.restore', r))}>Choisir le fichier et restaurer</button>
      </div>
    </div>
  );
}

function JoinOrg() {
  const { refreshMe, setOrgId, refreshSync } = useApp();
  const [j, setJ] = useState({ orgId: '', serverUrl: 'https://', username: '', password: '', totp: '' });
  const { run, busy } = useAction();
  return (
    <div className="card col">
      <h3>Rejoindre une organisation du serveur</h3>
      <p className="small muted">Pour travailler sur ce poste avec une organisation déjà publiée sur le serveur par un autre poste. Son identifiant est affiché dans l'onglet Synchronisation du poste d'origine. Vous recevez sur ce poste le rôle accordé par le serveur.</p>
      <div className="grid2">
        <Field label="Identifiant de l'organisation" className="span2"><input className="mono" value={j.orgId} onChange={(e) => setJ({ ...j, orgId: e.target.value.trim().toLowerCase() })} /></Field>
        <Field label="Adresse du serveur" className="span2"><input value={j.serverUrl} onChange={(e) => setJ({ ...j, serverUrl: e.target.value })} /></Field>
        <Field label="Identifiant serveur"><input value={j.username} onChange={(e) => setJ({ ...j, username: e.target.value })} /></Field>
        <Field label="Mot de passe serveur"><input type="password" value={j.password} onChange={(e) => setJ({ ...j, password: e.target.value })} /></Field>
        <Field label="Code de vérification (si activé)"><input inputMode="numeric" value={j.totp} onChange={(e) => setJ({ ...j, totp: e.target.value })} /></Field>
      </div>
      <div><button className="btn primary" disabled={busy || !j.orgId} onClick={async () => { if (await run(() => host('sync.link', j), 'Organisation rejointe et synchronisée.')) { const id = j.orgId; setJ({ ...j, orgId: '', password: '', totp: '' }); await refreshMe(); setOrgId(id); refreshSync(); } }}>Rejoindre</button></div>
    </div>
  );
}

const asData = (row: any): Record<string, unknown> | null => {
  if (!row) return null;
  const r = row.row ?? row;
  const d = typeof r.data === 'string' ? (() => { try { return JSON.parse(r.data); } catch { return { valeur: r.data }; } })() : (r.data ?? {});
  return { ...d, ...(r.deleted_at ? { '(supprimé le)': r.deleted_at } : {}) };
};
const showVal = (v: unknown) => v === undefined || v === null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);

/** Présentation lisible d'un conflit : seuls les champs qui diffèrent entre les deux versions. */
function ConflictDiff({ local, remote }: { local: any; remote: any }) {
  const l = asData(local); const r = asData(remote);
  if (!r) return <div className="alert warn" style={{ marginTop: 6 }}>Modification refusée par le serveur : {local?.reason ?? remote?.reason ?? 'motif non précisé'}.</div>;
  const keys = [...new Set([...Object.keys(l ?? {}), ...Object.keys(r)])].filter((k) => JSON.stringify(l?.[k]) !== JSON.stringify(r[k]));
  return (
    <table className="t small" style={{ marginTop: 6 }}>
      <thead><tr><th>Champ</th><th>Version de ce poste</th><th>Version du serveur</th></tr></thead>
      <tbody>{keys.length ? keys.map((k) => <tr key={k}><td className="mono">{k}</td><td>{showVal(l?.[k])}</td><td>{showVal(r[k])}</td></tr>)
        : <tr><td colSpan={3} className="muted">Contenus identiques (seules les versions diffèrent).</td></tr>}</tbody>
    </table>
  );
}

function Sync() {
  const { orgId, sync, refreshSync, can, me } = useApp();
  const join = isDesktop && me?.user.is_system_admin ? <JoinOrg /> : null;
  const conflicts = useLoad<any[]>(() => (orgId ? call('sync.conflicts', { orgId }) : Promise.resolve([])), [orgId, sync?.conflicts]);
  const [link, setLink] = useState({ serverUrl: 'https://', username: '', password: '', totp: '' });
  const { run, busy } = useAction();
  if (!isDesktop) return <div className="card"><p>Vous utilisez la version en ligne : les données sont directement celles du serveur.</p></div>;
  if (!orgId) return <>{join ?? <NeedContext what="org" />}</>;
  return (
    <>
      <div className="card col">
        <dl className="kv"><dt>Identifiant de l'organisation</dt><dd className="mono">{orgId}</dd><dt>État</dt><dd>{sync?.linked ? (sync.online === false ? t('status.offline') : sync.state?.last_error ? `${t('status.error')} : ${sync.state.last_error}` : sync.pending ? t('status.pending') : t('status.synced')) : t('status.local')}</dd>
          {sync?.linked && <><dt>Serveur</dt><dd className="mono">{sync.state?.server_url}</dd><dt>Modifications en attente</dt><dd>{sync.pending}</dd><dt>Dernier envoi</dt><dd>{fmtDate(sync.state?.last_push_at)}</dd><dt>Dernière réception</dt><dd>{fmtDate(sync.state?.last_pull_at)}</dd></>}</dl>
        {sync?.linked ? <div className="row"><button className="btn primary" disabled={busy} onClick={async () => { await run(() => host('sync.now', { orgId }), 'Synchronisation terminée.'); refreshSync(); conflicts.reload(); }}><RefreshCw /> Synchroniser maintenant</button>
          {can('sync.manage') && <button className="btn" onClick={async () => { await run(() => host('sync.unlink', { orgId }), 'Synchronisation désactivée pour cette organisation.'); refreshSync(); }}>Dissocier</button>}</div>
          : can('sync.manage') && <>
            <p className="small muted">Associez cette organisation à un serveur VERIFLOW (HTTPS obligatoire). Le travail hors ligne reste possible ; les modifications sont envoyées dès le retour du réseau. Aucun écrasement silencieux : les conflits sont présentés ci-dessous.</p>
            <div className="grid2">
              <Field label="Adresse du serveur" className="span2"><input value={link.serverUrl} onChange={(e) => setLink({ ...link, serverUrl: e.target.value })} /></Field>
              <Field label="Identifiant serveur"><input value={link.username} onChange={(e) => setLink({ ...link, username: e.target.value })} /></Field>
              <Field label="Mot de passe serveur"><input type="password" value={link.password} onChange={(e) => setLink({ ...link, password: e.target.value })} /></Field>
              <Field label="Code de vérification (si activé)"><input inputMode="numeric" value={link.totp} onChange={(e) => setLink({ ...link, totp: e.target.value })} /></Field>
            </div>
            <div><button className="btn primary" disabled={busy} onClick={async () => { if (await run(() => host('sync.link', { orgId, ...link }), 'Organisation associée au serveur.')) { setLink({ ...link, password: '', totp: '' }); refreshSync(); } }}>Associer</button></div>
          </>}
      </div>
      <div className="card">
        <h3>Conflits à résoudre</h3>
        {!conflicts.data?.length ? <Empty>Aucun conflit.</Empty> : conflicts.data.map((c) => <div key={c.id} className="card flat" style={{ marginBottom: 8 }}>
          <b>{c.tbl}</b> <span className="mono small">{c.entity_id}</span> — détecté le {fmtDate(c.detected_at)}
          <ConflictDiff local={c.local} remote={c.remote} />
          {can('sync.manage') && <div className="row end"><button className="btn sm" onClick={async () => { if (await run(() => call('sync.resolve', { orgId, conflictId: c.id, choice: 'keep_local' }), 'Version locale conservée (sera renvoyée).')) { conflicts.reload(); refreshSync(); } }}>Garder la version locale</button>
            <button className="btn sm" onClick={async () => { if (await run(() => call('sync.resolve', { orgId, conflictId: c.id, choice: 'keep_remote' }), 'Version serveur appliquée.')) { conflicts.reload(); refreshSync(); } }}>Garder la version serveur</button></div>}
        </div>)}
      </div>
      {join}
    </>
  );
}

function Audit() {
  const { orgId } = useApp();
  const l = useLoad<any[]>(() => (orgId ? call('audit.list', { orgId, limit: 200 }) : Promise.resolve([])), [orgId]);
  const [ver, setVer] = useState<any | null>(null);
  const { run } = useAction();
  if (!orgId) return <NeedContext what="org" />;
  return (
    <div className="card">
      <div className="row between"><p className="muted small" style={{ margin: 0 }}>Journal append-only chaîné par empreintes : toute modification ou suppression est détectable. Les contenus sensibles (mots de passe, fichiers) n'y figurent jamais.</p>
        <button className="btn" onClick={async () => setVer(await run(() => call('audit.verify', { orgId })))}><ShieldCheck /> Vérifier l'intégrité</button></div>
      {ver && <div className={`alert ${ver.ok ? 'ok' : 'danger'}`} style={{ margin: '10px 0' }}>{ver.ok ? `Chaîne intègre (${ver.count} entrées).` : `Rupture détectée à l'entrée ${ver.brokenAt} : ${ver.reason ?? 'altération'}.`}</div>}
      <table className="t small"><thead><tr><th>#</th><th>Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>Détails</th></tr></thead><tbody>
        {l.data?.map((a) => <tr key={a.seq}><td>{a.seq}</td><td>{fmtDate(a.at)}</td><td>{a.username ?? '—'}</td><td className="mono">{a.action}</td><td>{a.entity ?? ''} <span className="mono muted">{a.entity_id?.slice(0, 8)}</span></td><td className="muted">{JSON.stringify(a.details).slice(0, 140)}</td></tr>)}
      </tbody></table>
    </div>
  );
}

function TrashPanel() {
  const { orgId, can, refreshMe, reloadMissions } = useApp();
  const l = useLoad<any[]>(() => (orgId ? call('trash.list', { orgId }) : Promise.resolve([])), [orgId]);
  const [purge, setPurge] = useState<any | null>(null);
  const { run } = useAction();
  if (!orgId) return <NeedContext what="org" />;
  return (
    <div className="card">
      {!l.data?.length ? <Empty>La corbeille est vide.</Empty> : <table className="t"><thead><tr><th>Type</th><th>Élément</th><th>Supprimé le</th><th /></tr></thead><tbody>
        {l.data.map((e) => <tr key={e.table + e.id}><td>{e.table}</td><td>{e.label}</td><td>{fmtDate(e.deleted_at)}</td><td className="num">
          {can('org.manage') && <button className="btn ghost sm" onClick={async () => { if (await run(() => call('trash.restore', { orgId, table: e.table, id: e.id }), 'Élément restauré.')) { l.reload(); reloadMissions(); refreshMe(); } }}><RotateCcw /> Restaurer</button>}
          {can('trash.purge') && !['organizations', 'missions'].includes(e.table) && <button className="btn ghost sm" onClick={() => setPurge(e)}><Trash2 /> Purger</button>}</td></tr>)}
      </tbody></table>}
      {purge && <Confirm title="Suppression définitive" danger withPassword confirmLabel="Purger" message={<>« {purge.label} » sera supprimé définitivement. Cette action est irréversible et journalisée.</>} onClose={() => setPurge(null)} onConfirm={async (password) => { if (await run(() => call('trash.purge', { orgId, table: purge.table, id: purge.id, password }), 'Élément purgé.')) l.reload(); }} />}
    </div>
  );
}

function Demo() {
  const { me, refreshMe, setOrgId } = useApp();
  const demos = me.orgs.filter((o) => o.is_demo);
  const [del, setDel] = useState<any | null>(null);
  const { run, busy } = useAction();
  return (
    <div className="card col">
      <p>L'organisation de démonstration « Association Horizon » est <b>entièrement fictive</b> : noms, montants et opérations sont inventés pour illustrer le fonctionnement (import, détection, constats, mémorandum).</p>
      {demos.map((o) => <div key={o.id} className="row"><Badge kind="demo">DÉMO</Badge> {o.name} <span className="spacer" /><button className="btn danger sm" onClick={() => setDel(o)}><Trash2 /> Supprimer définitivement</button></div>)}
      <div><button className="btn" disabled={busy} onClick={async () => { const r = await run<any>(() => call('demo.create'), 'Démonstration créée.'); if (r) { await refreshMe(); setOrgId(r.orgId); } }}>{busy ? 'Création…' : 'Créer une organisation de démonstration'}</button></div>
      {del && <Confirm title="Supprimer la démonstration" danger message="Toutes les données fictives de cette organisation seront supprimées définitivement." onClose={() => setDel(null)} onConfirm={async () => { if (await run(() => call('demo.delete', { orgId: del.id }), 'Démonstration supprimée.')) { setOrgId(null); await refreshMe(); } }} />}
    </div>
  );
}

function Ai() {
  return (
    <div className="card col" style={{ maxWidth: 680 }}>
      <div className="row"><Badge kind="grey">Désactivée</Badge><b>Assistance IA</b></div>
      <p>L'assistance IA est <b>désactivée par défaut</b> et n'est pas requise : toutes les fonctions (détection, constats, montants, mémorandum) sont déterministes et fonctionnent sans IA ni connexion.</p>
      <ul className="small">
        <li>Toute proposition d'IA serait libellée « <span className="ai-label">{t('ai.label')}</span> » et ne serait jamais intégrée sans validation humaine.</li>
        <li>Les données seraient pseudonymisées avant tout envoi (noms, identifiants, comptes) ; aucun montant ni recommandation n'est inventé.</li>
        <li>Aucune clé d'API n'est stockée dans le code ; une clé serait conservée chiffrée dans le coffre de l'application.</li>
      </ul>
      <p className="muted small">Cette version ne comporte pas de connecteur IA activable (voir KNOWN_LIMITATIONS.md).</p>
    </div>
  );
}

function About() {
  const st = useLoad<any>(() => host('state'), []);
  return (
    <div className="card"><dl className="kv">
      <dt>Logiciel</dt><dd>VERIFLOW</dd><dt>Version</dt><dd>{st.data?.appVersion ?? '—'}</dd><dt>Mode</dt><dd>{isDesktop ? 'Application de bureau (locale, hors ligne)' : 'Application en ligne'}</dd>
      <dt>Rôles disponibles</dt><dd>{Object.values(ROLES).join(', ')}</dd>
      <dt>Avertissement</dt><dd>VERIFLOW est un outil d'aide : les anomalies sont des indicateurs à investiguer, jamais des preuves de fraude. Les conclusions relèvent du jugement professionnel de l'auditeur.</dd>
    </dl></div>
  );
}
