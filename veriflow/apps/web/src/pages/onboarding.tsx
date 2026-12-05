// Assistant de démarrage en 7 étapes : crée une vraie organisation (et une première mission) via l'API,
// ou une organisation de démonstration clairement fictive.
import { useState } from 'react';
import { ACCOUNTING_FRAMEWORKS, MISSION_TYPES, ORG_TYPES, defaultProfile, type OrgType } from '@veriflow/core-browser';
import { call } from '../api';
import { Field, Modal, Select, useAction } from '../ui';

const STEPS = ['Bienvenue', 'Organisation', 'Profil', 'Référentiel', 'Paramètres financiers', 'Première mission', 'Récapitulatif'];

export function Onboarding({ onClose }: { onClose: (createdOrgId?: string) => void }) {
  const [step, setStep] = useState(0);
  const [org, setOrg] = useState({ name: '', acronym: '', type: 'asbl_ong' as OrgType, profile: 'asbl' as 'asbl' | 'entreprise', country: '', city: '', sector: '', framework: 'AUTRE', framework_confirmed: false, currency: 'USD', fiscal_year_start: '01-01' });
  const [suggestion, setSuggestion] = useState<{ framework: string; note: string } | null>(null);
  const [mission, setMission] = useState({ create: true, reference: '', title: '', type: 'revue_ci', period_start: '', period_end: '' });
  const { run, busy } = useAction();

  const next = async () => {
    if (step === 1 && !org.name.trim()) return run(async () => { throw new Error('Le nom de l\'organisation est obligatoire.'); });
    if (step === 2) {
      const s = await run(() => call<{ framework: string; note: string }>('org.suggestFramework', { country: org.country, profile: org.profile }));
      if (s) { setSuggestion(s); if (!org.framework_confirmed) setOrg((o) => ({ ...o, framework: s.framework })); }
    }
    if (step === 5 && mission.create && (!mission.reference.trim() || !mission.title.trim())) return run(async () => { throw new Error('Référence et intitulé de la mission sont obligatoires (ou décochez la création).'); });
    setStep((x) => Math.min(STEPS.length - 1, x + 1));
  };

  const finish = async () => {
    const res = await run(async () => {
      const o = await call<any>('org.create', { data: { ...org, currency: org.currency.toUpperCase() } });
      if (mission.create) {
        await call('mission.create', { orgId: o.id, data: { reference: mission.reference, title: mission.title, type: mission.type, currency: org.currency.toUpperCase(), period_start: mission.period_start || null, period_end: mission.period_end || null } });
      }
      return o;
    }, 'Organisation créée.');
    if (res) onClose(res.id);
  };
  const demo = async () => { const r = await run(() => call<any>('demo.create'), 'Organisation de démonstration créée (données fictives).'); if (r) onClose(r.orgId ?? r.id); };

  return (
    <Modal title="Assistant de démarrage" onClose={() => onClose()} size="wide" footer={<>
      {step > 0 && <button className="btn" onClick={() => setStep(step - 1)}>Précédent</button>}
      <span className="spacer" />
      {step < STEPS.length - 1 ? <button className="btn primary" disabled={busy} onClick={next}>Suivant</button> : <button className="btn primary" disabled={busy} onClick={finish}>{busy ? 'Création…' : 'Créer l\'organisation'}</button>}
    </>}>
      <ol className="steps" aria-label="Étapes">{STEPS.map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{i + 1}. {s}</li>)}</ol>
      <div className="col" style={{ minHeight: 260 }}>
        {step === 0 && <>
          <p>VERIFLOW vous accompagne dans l'évaluation du contrôle interne, la détection d'anomalies, la rédaction des constats et la production du mémorandum Word.</p>
          <p className="muted">Cet assistant crée votre première organisation auditée. Vous pourrez tout modifier ensuite.</p>
          <div className="alert info">Vous préférez découvrir l'outil d'abord ? Créez une <b>organisation de démonstration</b> : ses données sont <b>entièrement fictives</b>, clairement signalées et supprimables à tout moment.</div>
          <div><button className="btn" disabled={busy} onClick={demo}>Créer l'organisation de démonstration</button></div>
        </>}
        {step === 1 && <div className="grid2">
          <Field label="Nom de l'organisation *"><input value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} /></Field>
          <Field label="Sigle"><input value={org.acronym} onChange={(e) => setOrg({ ...org, acronym: e.target.value })} /></Field>
          <Field label="Pays"><input value={org.country} onChange={(e) => setOrg({ ...org, country: e.target.value })} /></Field>
          <Field label="Ville"><input value={org.city} onChange={(e) => setOrg({ ...org, city: e.target.value })} /></Field>
          <Field label="Secteur d'activité" className="span2"><input value={org.sector} onChange={(e) => setOrg({ ...org, sector: e.target.value })} /></Field>
        </div>}
        {step === 2 && <div className="grid2">
          <Field label="Type d'organisation"><Select value={org.type} options={ORG_TYPES} onChange={(v) => setOrg({ ...org, type: v as OrgType, profile: defaultProfile(v as OrgType) })} /></Field>
          <Field label="Profil de contrôle" hint="détermine la bibliothèque de contrôles et de règles"><Select value={org.profile} options={{ asbl: 'ASBL / ONG / projet', entreprise: 'Entreprise' }} onChange={(v) => setOrg({ ...org, profile: v as 'asbl' | 'entreprise' })} /></Field>
        </div>}
        {step === 3 && <>
          {suggestion && <div className="alert info">{suggestion.note}</div>}
          <Field label="Référentiel comptable applicable"><Select value={org.framework} options={ACCOUNTING_FRAMEWORKS} onChange={(v) => setOrg({ ...org, framework: v, framework_confirmed: false })} /></Field>
          <label className="check"><input type="checkbox" checked={org.framework_confirmed} onChange={(e) => setOrg({ ...org, framework_confirmed: e.target.checked })} /> Je confirme ce référentiel pour cette organisation.</label>
          <p className="muted small">Aucun référentiel n'est appliqué sans votre confirmation explicite.</p>
        </>}
        {step === 4 && <div className="grid2">
          <Field label="Devise de présentation (ISO)"><input maxLength={3} value={org.currency} onChange={(e) => setOrg({ ...org, currency: e.target.value.toUpperCase() })} /></Field>
          <Field label="Début d'exercice (MM-JJ)"><input pattern="\d{2}-\d{2}" value={org.fiscal_year_start} onChange={(e) => setOrg({ ...org, fiscal_year_start: e.target.value })} /></Field>
        </div>}
        {step === 5 && <>
          <label className="check"><input type="checkbox" checked={mission.create} onChange={(e) => setMission({ ...mission, create: e.target.checked })} /> Créer une première mission maintenant</label>
          {mission.create && <div className="grid2">
            <Field label="Référence *"><input value={mission.reference} onChange={(e) => setMission({ ...mission, reference: e.target.value })} /></Field>
            <Field label="Type de mission"><Select value={mission.type} options={MISSION_TYPES} onChange={(v) => setMission({ ...mission, type: v })} /></Field>
            <Field label="Intitulé *" className="span2"><input value={mission.title} onChange={(e) => setMission({ ...mission, title: e.target.value })} /></Field>
            <Field label="Début de la période auditée"><input type="date" value={mission.period_start} onChange={(e) => setMission({ ...mission, period_start: e.target.value })} /></Field>
            <Field label="Fin de la période auditée"><input type="date" value={mission.period_end} onChange={(e) => setMission({ ...mission, period_end: e.target.value })} /></Field>
          </div>}
        </>}
        {step === 6 && <dl className="kv">
          <dt>Organisation</dt><dd>{org.name} {org.acronym && `(${org.acronym})`}</dd>
          <dt>Type / profil</dt><dd>{ORG_TYPES[org.type]} — {org.profile === 'asbl' ? 'ASBL / ONG / projet' : 'Entreprise'}</dd>
          <dt>Pays</dt><dd>{org.country || '—'}</dd>
          <dt>Référentiel</dt><dd>{(ACCOUNTING_FRAMEWORKS as Record<string, string>)[org.framework]} {org.framework_confirmed ? '(confirmé)' : '(non confirmé)'}</dd>
          <dt>Devise / exercice</dt><dd>{org.currency} — début {org.fiscal_year_start}</dd>
          <dt>Mission</dt><dd>{mission.create ? `${mission.reference} — ${mission.title}` : 'Aucune pour l\'instant'}</dd>
        </dl>}
      </div>
    </Modal>
  );
}
