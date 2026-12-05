import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  Bell, Briefcase, Building2, ClipboardCheck, Cloud, CloudOff, FileText, KeyRound, LayoutDashboard, Library, ListChecks, Lock, LogOut, Moon,
  Settings, ShieldCheck, Sun, TriangleAlert, FileWarning,
} from 'lucide-react';
import { can, ROLES, type Permission, type Role } from '@veriflow/core-browser';
import { call, host, isDesktop, onHostEvent } from './api';
import { t } from './i18n';
import { Badge, Field, Modal, useAction, useToast } from './ui';
import { Onboarding } from './pages/onboarding';
import { DashboardPage } from './pages/dashboard';
import { OrganizationsPage } from './pages/organizations';
import { MissionsPage } from './pages/missions';
import { AssessmentsPage } from './pages/assessments';
import { AnomaliesPage } from './pages/anomalies';
import { FindingsPage } from './pages/findings';
import { ActionsPage } from './pages/actions';
import { ReportsPage } from './pages/reports';
import { LibraryPage } from './pages/library';
import { SettingsPage } from './pages/settings';

export type Page = 'dashboard' | 'organizations' | 'missions' | 'assessments' | 'anomalies' | 'findings' | 'actions' | 'reports' | 'library' | 'settings';

export interface Me { user: { id: string; username: string; display_name: string; is_system_admin: boolean }; orgs: any[]; roles: Record<string, string> }
interface AppState {
  me: Me; refreshMe: () => Promise<Me>;
  org: any | null; orgId: string | null; setOrgId: (id: string | null) => void;
  missionId: string | null; setMissionId: (id: string | null) => void; missions: any[]; reloadMissions: () => void; mission: any | null;
  role: Role | null; can: (p: Permission) => boolean;
  page: Page; go: (p: Page) => void;
  theme: string; setTheme: (t: string) => void;
  sync: SyncInfo | null; refreshSync: () => void;
}
interface SyncInfo { linked: boolean; pending: number; conflicts: number; state: any; online?: boolean }
const Ctx = createContext<AppState>(null as unknown as AppState);
export const useApp = () => useContext(Ctx);

// ------------------------------------------------------------------ thème
function applyTheme(theme: string) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  const next = dark ? 'dark' : 'light';
  // Passage clair ↔ sombre en fondu bref plutôt qu'un saut brutal de luminosité (sauf au premier affichage).
  if (root.dataset.theme && root.dataset.theme !== next) {
    root.classList.add('theme-switching');
    setTimeout(() => root.classList.remove('theme-switching'), 260);
  }
  root.dataset.theme = next;
}

// ------------------------------------------------------------------ racine : accès
export function Root() {
  const [stage, setStage] = useState<'loading' | 'setup' | 'locked' | 'login' | 'ready'>('loading');
  const [info, setInfo] = useState<any>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [theme, setThemeState] = useState(() => localStorage.getItem('vf-theme') ?? 'system');
  useEffect(() => { applyTheme(theme); localStorage.setItem('vf-theme', theme); }, [theme]);

  const refresh = useCallback(async () => {
    try {
      const st = await host<any>('state');
      setInfo(st);
      if (st.stage === 'unlocked' || st.stage === 'authenticated') { setMe(await call<Me>('session.me')); setStage('ready'); }
      else setStage(isDesktop ? (st.stage === 'setup' ? 'setup' : 'locked') : 'login');
    } catch { setStage(isDesktop ? 'locked' : 'login'); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => onHostEvent('locked', () => { setStage('loading'); setMe(null); refresh(); }), [refresh]);
  useEffect(() => { const h = () => { setStage('login'); setMe(null); }; window.addEventListener('vf:unauthenticated', h); return () => window.removeEventListener('vf:unauthenticated', h); }, []);

  if (stage === 'loading') return <div className="center-screen"><p className="muted">{t('common.loading')}</p></div>;
  if (stage === 'setup') return <SetupScreen info={info} onDone={refresh} />;
  if (stage === 'locked' || stage === 'login') return <UnlockScreen info={info} onDone={refresh} />;
  if (!me) return <div className="center-screen"><p className="muted">{t('common.loading')}</p></div>;
  return <Shell initialMe={me} theme={theme} setTheme={setThemeState} onLogout={async () => { setStage('loading'); setMe(null); await host(isDesktop ? 'lock' : 'logout').catch(() => null); refresh(); }} />;
}

function Brand() { return <div className="brand" style={{ justifyContent: 'center', paddingBottom: 18 }}><div className="brand-mark">V</div>VERIFLOW</div>; }

function SetupScreen({ info, onDone }: { info: any; onDone: () => void }) {
  const [f, setF] = useState({ username: '', display_name: '', password: '', confirm: '' });
  const [recovery, setRecovery] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const { run, busy } = useAction();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password !== f.confirm) return run(async () => { throw new Error('Les deux mots de passe ne correspondent pas.'); });
    const r = await run(() => host<{ recoveryKey: string }>('setup', { username: f.username, display_name: f.display_name, password: f.password }));
    if (r) setRecovery(r.recoveryKey);
  };
  if (recovery) return (
    <div className="center-screen"><div className="auth" style={{ width: 'min(560px,100%)' }}><Brand /><div className="card col">
      <h2>Votre clé de récupération</h2>
      <p>Elle permet de rouvrir vos données si vous oubliez votre mot de passe ou changez d'ordinateur. <b>Elle ne sera plus jamais affichée.</b> Imprimez-la ou recopiez-la et conservez-la en lieu sûr, séparément de l'ordinateur.</p>
      <div className="recovery" aria-label="Clé de récupération">{recovery}</div>
      <label className="check"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> J'ai conservé ma clé de récupération en lieu sûr.</label>
      <div className="row end"><button className="btn" onClick={() => window.print()}>Imprimer</button><button className="btn primary" disabled={!ack} onClick={onDone}>Continuer</button></div>
    </div></div></div>
  );
  return (
    <div className="center-screen"><form className="auth" onSubmit={submit}><Brand /><div className="card col">
      <h2>Bienvenue dans VERIFLOW</h2>
      <p className="muted">Créez le compte administrateur de ce poste. Vos données seront chiffrées sur ce poste ; la clé est protégée par votre mot de passe{info?.osProtection ? ` et par le coffre de sécurité du système (${info.osProtection})` : ''}.</p>
      {!info?.osProtection && <div className="alert warn">Le coffre de sécurité du système n'est pas disponible sur ce poste : la clé sera protégée par votre mot de passe uniquement (Argon2id). Choisissez un mot de passe long.</div>}
      <Field label="Identifiant"><input required autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
      <Field label="Nom affiché"><input required value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></Field>
      <Field label="Mot de passe" hint="12 caractères minimum, majuscules, minuscules et chiffres"><input required type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <Field label="Confirmer le mot de passe"><input required type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></Field>
      <button className="btn primary" disabled={busy}>{busy ? 'Création du coffre chiffré…' : 'Créer mon compte'}</button>
    </div></form></div>
  );
}

function UnlockScreen({ info, onDone }: { info: any; onDone: () => void }) {
  const [f, setF] = useState({ username: '', password: '', totp: '' });
  const [needTotp, setNeedTotp] = useState(false);
  const [recover, setRecover] = useState(false);
  const { run, busy } = useAction();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => host<any>(isDesktop ? 'unlock' : 'login', isDesktop ? { username: f.username, password: f.password } : f));
    if (r?.mfaRequired) { setNeedTotp(true); return; }
    if (r) onDone();
  };
  return (
    <div className="center-screen"><form className="auth" onSubmit={submit}><Brand /><div className="card col">
      <h2>{isDesktop ? 'Déverrouiller VERIFLOW' : 'Connexion'}</h2>
      {info?.error && <div className="alert danger">{info.error}</div>}
      <Field label="Identifiant"><input required autoFocus autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
      <Field label="Mot de passe"><input required type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      {needTotp && <Field label="Code de vérification (application d'authentification)"><input inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" value={f.totp} onChange={(e) => setF({ ...f, totp: e.target.value })} /></Field>}
      <button className="btn primary" disabled={busy}>{busy ? 'Vérification…' : isDesktop ? 'Déverrouiller' : 'Se connecter'}</button>
      {isDesktop && <button type="button" className="btn ghost" onClick={() => setRecover(true)}><KeyRound /> Mot de passe oublié — utiliser la clé de récupération</button>}
    </div></form>
      {recover && <RecoveryModal onClose={() => setRecover(false)} onDone={onDone} />}
    </div>
  );
}

function RecoveryModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ recoveryKey: '', username: '', newPassword: '' });
  const { run, busy } = useAction();
  return (
    <Modal title="Récupération de l'accès" onClose={onClose} size="narrow" footer={<><button className="btn" onClick={onClose}>Annuler</button><button className="btn primary" disabled={busy} onClick={async () => { if (await run(() => host('recover', f), 'Accès rétabli. Une nouvelle clé de récupération vous sera proposée dans Paramètres > Sécurité.')) { onClose(); onDone(); } }}>Rétablir l'accès</button></>}>
      <div className="col">
        <p className="muted small">La clé de récupération déverrouille la base. Vous définissez ensuite un nouveau mot de passe pour votre compte.</p>
        <Field label="Clé de récupération"><input className="mono" value={f.recoveryKey} onChange={(e) => setF({ ...f, recoveryKey: e.target.value })} /></Field>
        <Field label="Identifiant du compte"><input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
        <Field label="Nouveau mot de passe"><input type="password" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ coquille de l'application
const NAV: [Page, ReactNode][] = [
  ['dashboard', <LayoutDashboard key="i" />], ['organizations', <Building2 key="i" />], ['missions', <Briefcase key="i" />], ['assessments', <ClipboardCheck key="i" />],
  ['anomalies', <TriangleAlert key="i" />], ['findings', <FileWarning key="i" />], ['actions', <ListChecks key="i" />], ['reports', <FileText key="i" />],
  ['library', <Library key="i" />], ['settings', <Settings key="i" />],
];

function Shell({ initialMe, theme, setTheme, onLogout }: { initialMe: Me; theme: string; setTheme: (t: string) => void; onLogout: () => void }) {
  const [me, setMe] = useState(initialMe);
  const [orgId, setOrgIdState] = useState<string | null>(() => { const s = localStorage.getItem('vf-org'); return initialMe.orgs.some((o) => o.id === s) ? s : initialMe.orgs[0]?.id ?? null; });
  const [missionId, setMissionIdState] = useState<string | null>(() => localStorage.getItem('vf-mission'));
  const [missions, setMissions] = useState<any[]>([]);
  const [page, setPage] = useState<Page>('dashboard');
  const [sync, setSync] = useState<SyncInfo | null>(null);
  const [onboarding, setOnboarding] = useState(initialMe.orgs.length === 0);
  const [mTick, setMTick] = useState(0);
  const toast = useToast();

  const org = me.orgs.find((o) => o.id === orgId) ?? null;
  const role = (org?.role ?? null) as Role | null;
  const setOrgId = (id: string | null) => { setOrgIdState(id); if (id) localStorage.setItem('vf-org', id); else localStorage.removeItem('vf-org'); setMissionId(null); };
  const setMissionId = (id: string | null) => { setMissionIdState(id); if (id) localStorage.setItem('vf-mission', id); else localStorage.removeItem('vf-mission'); };
  const refreshMe = async () => { const m = await call<Me>('session.me'); setMe(m); if (orgId && !m.orgs.some((o) => o.id === orgId)) setOrgIdState(m.orgs[0]?.id ?? null); return m; };

  useEffect(() => {
    if (!orgId) { setMissions([]); return; }
    call<any[]>('mission.list', { orgId }).then((ms) => {
      setMissions(ms);
      if (!ms.some((m) => m.id === missionId)) setMissionId(ms[0]?.id ?? null);
    }).catch(() => setMissions([]));
  }, [orgId, mTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshSync = useCallback(() => {
    if (!orgId) return setSync(null);
    Promise.all([call<SyncInfo>('sync.status', { orgId }), isDesktop ? host<{ online: boolean }>('net.status').catch(() => ({ online: false })) : Promise.resolve({ online: true })])
      .then(([s, n]) => setSync({ ...s, online: n.online })).catch(() => setSync(null));
  }, [orgId]);
  useEffect(() => { refreshSync(); const i = setInterval(refreshSync, 15000); return () => clearInterval(i); }, [refreshSync]);
  useEffect(() => onHostEvent('sync', () => refreshSync()), [refreshSync]);

  // Activité utilisateur → repousse le verrouillage automatique (bureau).
  useEffect(() => {
    if (!isDesktop) return;
    let last = 0;
    const h = () => { const n = Date.now(); if (n - last > 30000) { last = n; host('activity').catch(() => null); } };
    window.addEventListener('mousedown', h); window.addEventListener('keydown', h);
    return () => { window.removeEventListener('mousedown', h); window.removeEventListener('keydown', h); };
  }, []);

  const state: AppState = {
    me, refreshMe, org, orgId, setOrgId, missionId, setMissionId, missions, reloadMissions: () => setMTick((x) => x + 1), mission: missions.find((m) => m.id === missionId) ?? null,
    role, can: (p) => can(role, p), page, go: setPage, theme, setTheme, sync, refreshSync,
  };

  const syncStatus = !isDesktop ? { cls: 'ok', label: t('status.server'), icon: <Cloud size={13} /> }
    : !sync?.linked ? { cls: 'off', label: t('status.local'), icon: <CloudOff size={13} /> }
    : sync.online === false ? { cls: 'off', label: t('status.offline'), icon: <CloudOff size={13} /> }
      : sync.state?.last_error ? { cls: 'err', label: t('status.error'), icon: <Cloud size={13} /> }
        : sync.pending > 0 || sync.conflicts > 0 ? { cls: 'warn', label: `${t('status.pending')} (${sync.pending}${sync.conflicts ? ` · ${sync.conflicts} conflit(s)` : ''})`, icon: <Cloud size={13} /> }
          : { cls: 'ok', label: t('status.synced'), icon: <Cloud size={13} /> };

  const pages: Record<Page, ReactNode> = {
    dashboard: <DashboardPage />, organizations: <OrganizationsPage onNew={() => setOnboarding(true)} />, missions: <MissionsPage />, assessments: <AssessmentsPage />,
    anomalies: <AnomaliesPage />, findings: <FindingsPage />, actions: <ActionsPage />, reports: <ReportsPage />, library: <LibraryPage />, settings: <SettingsPage onLogout={onLogout} />,
  };

  return (
    <Ctx.Provider value={state}>
      <div className="app">
        <nav className="sidebar" aria-label="Navigation principale">
          <div className="brand"><div className="brand-mark">V</div>VERIFLOW</div>
          {NAV.map(([p, icon], i) => (
            <div key={p}>{i === 8 && <div className="nav-sep" />}
              <button className={`nav ${page === p ? 'active' : ''}`} onClick={() => setPage(p)} aria-current={page === p ? 'page' : undefined}>{icon}{t(`nav.${p}` as any)}</button>
            </div>
          ))}
          <div className="spacer" />
          {org?.is_demo && <div className="alert warn small" style={{ margin: '8px 4px' }}><b>DÉMO</b> — organisation fictive. Supprimable dans Paramètres.</div>}
        </nav>
        <header className="topbar">
          <select className="sel-inline" aria-label="Organisation" value={orgId ?? ''} onChange={(e) => setOrgId(e.target.value || null)}>
            {!me.orgs.length && <option value="">Aucune organisation</option>}
            {me.orgs.map((o) => <option key={o.id} value={o.id}>{o.is_demo ? '🧪 ' : ''}{o.name}</option>)}
          </select>
          <select className="sel-inline" aria-label="Mission" value={missionId ?? ''} onChange={(e) => setMissionId(e.target.value || null)} disabled={!missions.length}>
            {!missions.length && <option value="">Aucune mission</option>}
            {missions.map((m) => <option key={m.id} value={m.id}>{m.data.reference} — {m.data.title}</option>)}
          </select>
          <div className="spacer" />
          <span className="sync small muted" title={syncStatus.label}><span className={`dot ${syncStatus.cls}`} />{syncStatus.label}</span>
          <button className="btn ghost sm" title="Notifications" aria-label="Notifications" onClick={() => toast('info', sync?.conflicts ? `${sync.conflicts} conflit(s) de synchronisation à résoudre (Paramètres > Synchronisation).` : 'Aucune notification.')}><Bell />{!!sync?.conflicts && <Badge kind="danger">{sync.conflicts}</Badge>}</button>
          <button className="btn ghost sm" title="Thème clair / sombre" aria-label="Changer de thème" onClick={() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')}>{document.documentElement.dataset.theme === 'dark' ? <Sun /> : <Moon />}</button>
          <span className="small who" title={`${me.user.display_name}${role ? ' · ' + ROLES[role] : ''}`}><b>{me.user.display_name}</b>{role && <span className="muted"> · {ROLES[role]}</span>}</span>
          <button className="btn ghost sm" onClick={onLogout} title={isDesktop ? 'Verrouiller' : 'Se déconnecter'} aria-label={isDesktop ? 'Verrouiller' : 'Se déconnecter'}>{isDesktop ? <Lock /> : <LogOut />}</button>
        </header>
        <main className="main" id="main">{pages[page]}</main>
        <footer className="statusbar">
          <span>{syncStatus.icon} {syncStatus.label}</span>
          {isDesktop && <span><ShieldCheck size={12} /> {t('status.encrypted')}</span>}
          {sync?.state?.last_pull_at && <span>Dernière synchronisation : {new Date(sync.state.last_pull_at).toLocaleString('fr-FR')}</span>}
          <span className="spacer" />
          <span>{org ? org.name : t('common.selectOrg')}</span>
        </footer>
      </div>
      {onboarding && <Onboarding onClose={async (orgCreated) => { setOnboarding(false); const m = await refreshMe(); if (orgCreated) { setOrgId(orgCreated); setMTick((x) => x + 1); } else if (!orgId && m.orgs[0]) setOrgId(m.orgs[0].id); }} />}
    </Ctx.Provider>
  );
}
