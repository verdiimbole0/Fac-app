import { useEffect, useState } from 'react';
import { COSO, SEVERITIES, TEST_TYPES } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Badge, Drawer, Field, NeedContext, SeverityBadge, Tabs, useAction, useLoad } from '../ui';

export function LibraryPage() {
  const { orgId } = useApp();
  const [tab, setTab] = useState<'controls' | 'rules'>('controls');
  if (!orgId) return <NeedContext what="org" />;
  return (
    <>
      <div className="page-head"><div><h1>Bibliothèque de contrôles</h1><p className="muted">Référentiel versionné de contrôles et règles de détection déterministes, adapté au profil de l'organisation.</p></div></div>
      <Tabs value={tab} onChange={setTab} items={[['controls', 'Contrôles'], ['rules', 'Règles de détection et seuils']]} />
      {tab === 'controls' ? <Controls /> : <Rules />}
    </>
  );
}

function Controls() {
  const { orgId, can } = useApp();
  const lib = useLoad<any>(() => call('controls.library', { orgId }), [orgId]);
  const [open, setOpen] = useState<any | null>(null);
  const { run } = useAction();
  const manage = can('controls.manage');
  const toggle = async (code: string, disable: boolean) => {
    const cur = await call<any>('settings.get', { orgId, key: 'controls_disabled' });
    const list: string[] = cur?.data.value ?? [];
    const value = disable ? [...new Set([...list, code])] : list.filter((x) => x !== code);
    if (await run(() => call('settings.set', { orgId, key: 'controls_disabled', value, version: cur?.version ?? undefined }), disable ? 'Contrôle désactivé pour cette organisation.' : 'Contrôle réactivé.')) lib.reload();
  };
  return (
    <div className="card">
      <p className="muted small">Version {lib.data?.version} · profil {lib.data?.profile === 'asbl' ? 'ASBL / ONG / projet' : 'Entreprise'} · {lib.data?.controls.length ?? 0} contrôles.</p>
      <table className="t"><thead><tr><th>Code</th><th>Bibliothèque</th><th>Domaine</th><th>Objectif</th><th>Risque</th><th>COSO</th><th>Actif</th></tr></thead><tbody>
        {lib.data?.controls.map((k: any) => <tr key={k.code} className="click" onClick={() => setOpen(k)}><td className="mono">{k.code}</td><td>{k.library}</td><td>{k.domain}</td><td>{k.objective}</td><td><SeverityBadge s={k.riskLevel} labels={SEVERITIES} /></td><td className="small">{(COSO as any)[k.coso]}</td>
          <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Actif" disabled={!manage} checked={!k.disabled} onChange={(e) => toggle(k.code, !e.target.checked)} /></td></tr>)}
      </tbody></table>
      {open && <Drawer title={<>{open.code} — {open.objective}</>} onClose={() => setOpen(null)}>
        <dl className="kv">
          <dt>Risque</dt><dd>{open.risk}</dd><dt>Activité de contrôle</dt><dd>{open.activity}</dd><dt>Responsable</dt><dd>{open.owner}</dd><dt>Fréquence</dt><dd>{open.frequency}</dd>
          <dt>Preuves</dt><dd>{open.evidence.join(' ; ')}</dd><dt>Méthodes de test</dt><dd>{open.testMethod.map((t: string) => (TEST_TYPES as any)[t]).join(', ')}</dd>
          <dt>Critères</dt><dd>{open.criteria}</dd><dt>Règles liées</dt><dd className="mono">{open.rule?.join(', ') || '—'}</dd><dt>Source</dt><dd>{open.source}</dd><dt>Version / date d'effet</dt><dd>{open.version} — {open.effectiveDate}</dd>
        </dl>
        <h3>Questions</h3><ol className="small" style={{ paddingLeft: 18 }}>{open.questions.map((q: any) => <li key={q.id}><b>{q.text}</b><br /><span className="muted">{q.help}</span></li>)}</ol>
      </Drawer>}
    </div>
  );
}

function Rules() {
  const { orgId, can } = useApp();
  const r = useLoad<any>(() => call('rules.list', { orgId }), [orgId]);
  const [params, setParams] = useState<Record<string, any> | null>(null);
  const { run, busy } = useAction();
  useEffect(() => { if (r.data) setParams({ ...r.data.params }); }, [r.data]);
  const manage = can('rules.configure');
  const setEnabled = async (code: string, on: boolean) => {
    const cur = await call<any>('settings.get', { orgId, key: 'rules_enabled' });
    const all: string[] = r.data.rules.map((x: any) => x.code);
    const base: string[] = Array.isArray(cur?.data.value) ? cur.data.value : all;
    const value = on ? [...new Set([...base, code])] : base.filter((x) => x !== code);
    if (await run(() => call('settings.set', { orgId, key: 'rules_enabled', value, version: cur?.version ?? undefined }), on ? 'Règle activée.' : 'Règle désactivée.')) r.reload();
  };
  const saveParams = async () => {
    const cur = await call<any>('settings.get', { orgId, key: 'rule_params' });
    const value = Object.fromEntries(Object.entries(params!).map(([k, v]) => [k, typeof r.data.params[k] === 'number' ? Number(v) : v]));
    if (await run(() => call('settings.set', { orgId, key: 'rule_params', value, version: cur?.version ?? undefined }), 'Seuils enregistrés (journalisés).')) r.reload();
  };
  return (
    <>
      <div className="card">
        <table className="t"><thead><tr><th>Code</th><th>Règle</th><th>Jeux de données</th><th>Gravité proposée</th><th>Active</th></tr></thead><tbody>
          {r.data?.rules.map((x: any) => <tr key={x.code}><td className="mono">{x.code}</td><td><b>{x.name}</b><div className="muted small">{x.description}</div><div className="muted small">Limites : {x.limits}</div></td><td className="small">{x.datasets.join(', ')}</td>
            <td><SeverityBadge s={x.severity} labels={SEVERITIES} /></td><td><input type="checkbox" aria-label="Active" disabled={!manage} checked={x.enabled} onChange={(e) => setEnabled(x.code, e.target.checked)} /></td></tr>)}
        </tbody></table>
      </div>
      {params && <div className="card">
        <h3>Seuils et paramètres</h3>
        <fieldset disabled={!manage} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="grid3">{Object.entries(params).filter(([, v]) => typeof v !== 'object').map(([k, v]) => <Field key={k} label={k}>
            {typeof r.data.params[k] === 'boolean' ? <input type="checkbox" checked={!!v} onChange={(e) => setParams({ ...params, [k]: e.target.checked })} /> : <input type={typeof r.data.params[k] === 'number' ? 'number' : 'text'} value={String(v)} onChange={(e) => setParams({ ...params, [k]: e.target.value })} />}</Field>)}</div>
        </fieldset>
        {manage ? <div className="row end" style={{ marginTop: 12 }}><button className="btn primary" disabled={busy} onClick={saveParams}>Enregistrer les seuils</button></div> : <Badge kind="grey">Lecture seule</Badge>}
      </div>}
    </>
  );
}
