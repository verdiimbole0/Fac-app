import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ANSWERS, COSO, RATINGS, SEVERITIES, TEST_TYPES, matrixCells, proposeResidual, riskLevel, type Rating } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Badge, Drawer, Empty, Field, Modal, NeedContext, Select, SeverityBadge, Tabs, useAction, useLoad } from '../ui';

const RATING_KIND: Record<string, 'ok' | 'warn' | 'danger' | 'grey'> = { efficace: 'ok', partiellement_efficace: 'warn', inefficace: 'danger', inexistant: 'danger', non_teste: 'grey', non_applicable: 'grey' };

export function RiskMatrix({ p, i, onPick, label }: { p: number | null; i: number | null; onPick?: (p: number, i: number) => void; label: string }) {
  const cells = matrixCells();
  return (
    <div><div className="small muted" style={{ marginBottom: 4 }}>{label}</div>
      <div className="matrix" role="grid" aria-label={label}>
        {[5, 4, 3, 2, 1].map((pp) => [<span key={`l${pp}`} className="muted">P{pp}</span>, ...[1, 2, 3, 4, 5].map((ii) => {
          const c = cells.find((x) => x.p === pp && x.i === ii)!;
          return <button type="button" key={`${pp}-${ii}`} className={`c lv-${c.level} ${p === pp && i === ii ? 'sel' : ''}`} title={`Probabilité ${pp} × Impact ${ii} : ${SEVERITIES[c.level]}`} onClick={() => onPick?.(pp, ii)} disabled={!onPick}>{p === pp && i === ii ? '●' : ''}</button>;
        })])}
        <span />{[1, 2, 3, 4, 5].map((ii) => <span key={ii} className="muted" style={{ textAlign: 'center' }}>I{ii}</span>)}
      </div>
    </div>
  );
}

export function AssessmentsPage() {
  const { orgId, missionId } = useApp();
  const lib = useLoad<any>(() => (orgId ? call('controls.library', { orgId }) : Promise.resolve(null)), [orgId]);
  const ass = useLoad<any[]>(() => (missionId ? call('assessment.list', { missionId }) : Promise.resolve([])), [missionId]);
  const [tab, setTab] = useState<'controls' | 'samples'>('controls');
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('');
  const [open, setOpen] = useState<any | null>(null);
  const byCode = useMemo(() => new Map((ass.data ?? []).map((a) => [a.control_code, a])), [ass.data]);
  if (!orgId) return <NeedContext what="org" />;
  if (!missionId) return <NeedContext what="mission" />;
  const controls: any[] = (lib.data?.controls ?? []).filter((k: any) => !k.disabled);
  const domains = [...new Set(controls.map((k) => k.domain))];
  const shown = controls.filter((k) => (!domain || k.domain === domain) && (!q || `${k.code} ${k.objective} ${k.risk}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div className="page-head"><div><h1>Évaluations</h1><p className="muted">Questionnaires, tests de conception, de mise en œuvre et d'efficacité, risques inhérents et résiduels. Bibliothèque v{lib.data?.version}.</p></div></div>
      <Tabs value={tab} onChange={setTab} items={[['controls', `Contrôles (${byCode.size}/${controls.length} évalués)`], ['samples', 'Échantillons']]} />
      {tab === 'samples' ? <Samples /> : <div className="card">
        <div className="row" style={{ marginBottom: 10 }}><input placeholder="Rechercher un contrôle…" style={{ maxWidth: 280 }} value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={domain} allowEmpty="Tous les domaines" options={domains.map((d) => [d, d])} onChange={setDomain} style={{ maxWidth: 280 }} /></div>
        <table className="t"><thead><tr><th>Code</th><th>Domaine</th><th>Objectif de contrôle</th><th>Risque</th><th>Efficacité</th><th>Résiduel</th></tr></thead><tbody>
          {shown.map((k) => { const a = byCode.get(k.code); const res = a?.data.residual_probability && a?.data.residual_impact ? riskLevel(a.data.residual_probability, a.data.residual_impact) : null;
            return <tr key={k.code} className="click" onClick={() => setOpen(k)}><td className="mono">{k.code}</td><td>{k.domain}</td><td>{k.objective}</td><td><SeverityBadge s={k.riskLevel} labels={SEVERITIES} /></td>
              <td>{a ? <Badge kind={RATING_KIND[a.data.operating]}>{RATINGS[a.data.operating as Rating]}</Badge> : <span className="muted small">Non évalué</span>}</td><td>{res ? <SeverityBadge s={res} labels={SEVERITIES} /> : '—'}</td></tr>; })}
        </tbody></table>
        {!shown.length && <Empty>Aucun contrôle.</Empty>}
      </div>}
      {open && <AssessmentDrawer control={open} current={byCode.get(open.code)} onClose={() => setOpen(null)} onSaved={() => ass.reload()} />}
    </>
  );
}

const EMPTY = { answers: {}, design: 'non_teste', implementation: 'non_teste', operating: 'non_teste', test_types: [], test_procedure: '', test_result: '', sample_id: null, exceptions_count: 0, conclusion: '', inherent_probability: null, inherent_impact: null, residual_probability: null, residual_impact: null, residual_validated_by: '', attachment_ids: [], performed_by: '', performed_at: null };

function AssessmentDrawer({ control, current, onClose, onSaved }: { control: any; current: any; onClose: () => void; onSaved: () => void }) {
  const { missionId, can, me } = useApp();
  const [d, setD] = useState<any>(() => ({ ...EMPTY, ...(current?.data ?? {}), test_types: current?.data.test_types ?? control.testMethod }));
  const [version, setVersion] = useState<number | undefined>(current?.version);
  const samples = useLoad<any[]>(() => call('samples.list', { missionId }), [missionId]);
  const { run, busy } = useAction();
  const ro = !can('assessment.edit');
  const set = (k: string, v: unknown) => setD((x: any) => ({ ...x, [k]: v }));
  const proposal = d.inherent_probability && d.inherent_impact ? proposeResidual(d.inherent_probability, d.inherent_impact, d.operating) : null;
  const save = async () => {
    const data = { ...d, residual_validated_by: '', performed_by: d.performed_by || me.user.display_name, performed_at: d.performed_at || new Date().toISOString().slice(0, 10), exceptions_count: Number(d.exceptions_count) || 0 };
    const r = await run(() => call<any>('assessment.save', { missionId, controlCode: control.code, data, version }), 'Évaluation enregistrée.');
    if (r) { setVersion(r.version); setD({ ...d, ...r.data }); onSaved(); }
  };
  return (
    <Drawer title={<>{control.code} — {control.objective}</>} onClose={onClose}>
      <dl className="kv small">
        <dt>Risque couvert</dt><dd>{control.risk}</dd><dt>Activité attendue</dt><dd>{control.activity}</dd><dt>Responsable / fréquence</dt><dd>{control.owner} — {control.frequency}</dd>
        <dt>Preuves attendues</dt><dd>{control.evidence.join(' ; ')}</dd><dt>Critères</dt><dd>{control.criteria}</dd><dt>COSO</dt><dd>{(COSO as any)[control.coso]}</dd>
        {control.rule?.length > 0 && <><dt>Règles liées</dt><dd className="mono">{control.rule.join(', ')}</dd></>}
        <dt>Source</dt><dd>{control.source} (v{control.version}, {control.effectiveDate})</dd>
      </dl>
      <fieldset disabled={ro} style={{ border: 0, padding: 0, margin: 0 }} className="col">
        <h3>Questionnaire</h3>
        {control.questions.map((qq: any) => { const a = d.answers[qq.id] ?? { answer: 'non_verifie', comment: '', documents: [] };
          return <div key={qq.id} className="card flat"><b className="small">{qq.text}</b><div className="muted small">{qq.help}</div>
            <div className="row" style={{ marginTop: 6 }}><Select value={a.answer} options={ANSWERS} onChange={(v) => set('answers', { ...d.answers, [qq.id]: { ...a, answer: v } })} style={{ maxWidth: 200 }} />
              <input className="grow" placeholder="Commentaire" value={a.comment} onChange={(e) => set('answers', { ...d.answers, [qq.id]: { ...a, comment: e.target.value } })} /></div>
            {qq.documents?.length > 0 && <div className="muted small">Documents : {qq.documents.join(', ')}</div>}</div>; })}
        <h3>Tests</h3>
        <div className="row">{Object.entries(TEST_TYPES).map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={d.test_types.includes(k)} onChange={(e) => set('test_types', e.target.checked ? [...d.test_types, k] : d.test_types.filter((x: string) => x !== k))} />{l}</label>)}</div>
        <Field label="Procédure de test"><textarea rows={2} value={d.test_procedure} onChange={(e) => set('test_procedure', e.target.value)} /></Field>
        <Field label="Résultat du test"><textarea rows={2} value={d.test_result} onChange={(e) => set('test_result', e.target.value)} /></Field>
        <div className="grid2">
          <Field label="Échantillon"><Select value={d.sample_id ?? ''} allowEmpty="—" options={(samples.data ?? []).map((s) => [s.id, s.data.name])} onChange={(v) => set('sample_id', v || null)} /></Field>
          <Field label="Nombre d'exceptions"><input type="number" min={0} value={d.exceptions_count} onChange={(e) => set('exceptions_count', e.target.value)} /></Field>
          <Field label="Conception"><Select value={d.design} options={RATINGS} onChange={(v) => set('design', v)} /></Field>
          <Field label="Mise en œuvre"><Select value={d.implementation} options={RATINGS} onChange={(v) => set('implementation', v)} /></Field>
          <Field label="Efficacité opérationnelle"><Select value={d.operating} options={RATINGS} onChange={(v) => set('operating', v)} /></Field>
        </div>
        <Field label="Conclusion"><textarea rows={2} value={d.conclusion} onChange={(e) => set('conclusion', e.target.value)} /></Field>
        <h3>Risques</h3>
        <div className="row" style={{ alignItems: 'flex-start', gap: 28 }}>
          <RiskMatrix label="Risque inhérent" p={d.inherent_probability} i={d.inherent_impact} onPick={ro ? undefined : (p, i) => setD({ ...d, inherent_probability: p, inherent_impact: i })} />
          <RiskMatrix label="Risque résiduel (validation humaine)" p={d.residual_probability} i={d.residual_impact} onPick={ro ? undefined : (p, i) => setD({ ...d, residual_probability: p, residual_impact: i })} />
        </div>
        {proposal && <div className="alert small">Proposition calculée (à valider) : probabilité {proposal.probability} × impact {proposal.impact} = <b>{SEVERITIES[proposal.level]}</b>. {proposal.method}
          {!ro && <div><button type="button" className="btn sm" onClick={() => setD({ ...d, residual_probability: proposal.probability, residual_impact: proposal.impact })}>Reprendre la proposition</button></div>}</div>}
        {d.residual_validated_by && <p className="muted small">Risque résiduel validé par {d.residual_validated_by}.</p>}
      </fieldset>
      {!ro && <div className="row end" style={{ marginTop: 12 }}><button className="btn primary" disabled={busy} onClick={save}>Enregistrer l'évaluation</button></div>}
    </Drawer>
  );
}

function Samples() {
  const { missionId, can } = useApp();
  const l = useLoad<any[]>(() => call('samples.list', { missionId }), [missionId]);
  const [edit, setEdit] = useState<any | null>(null);
  const { run, busy } = useAction();
  const save = async () => {
    const data = { ...edit.data, population_size: edit.data.population_size === '' || edit.data.population_size == null ? null : Number(edit.data.population_size), size: Number(edit.data.size) || 0 };
    if (await run(() => (edit.id ? call('samples.update', { id: edit.id, version: edit.version, data }) : call('samples.create', { missionId, data })), 'Échantillon enregistré.')) { setEdit(null); l.reload(); }
  };
  const items: any[] = edit?.data.items ?? [];
  return (
    <div className="card">
      {can('assessment.edit') && <div className="row end"><button className="btn" onClick={() => setEdit({ data: { name: '', population: '', population_size: '', method: 'jugement', size: 0, selection_criteria: '', items: [], conclusion: '' } })}><Plus /> Nouvel échantillon</button></div>}
      {!l.data?.length ? <Empty>Aucun échantillon.</Empty> : <table className="t"><thead><tr><th>Nom</th><th>Méthode</th><th className="num">Taille</th><th className="num">Exceptions</th></tr></thead><tbody>
        {l.data.map((s) => <tr key={s.id} className="click" onClick={() => setEdit(s)}><td>{s.data.name}</td><td>{s.data.method}</td><td className="num">{s.data.size}</td><td className="num">{s.data.items.filter((x: any) => x.result === 'exception').length}</td></tr>)}</tbody></table>}
      {edit && <Modal title="Échantillon" size="wide" onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Annuler</button><button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button></>}>
        <div className="grid3">
          <Field label="Nom *"><input value={edit.data.name} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, name: e.target.value } })} /></Field>
          <Field label="Méthode"><Select value={edit.data.method} options={{ aleatoire: 'Aléatoire', systematique: 'Systématique', jugement: 'Jugement', monetaire: 'Unité monétaire', exhaustif: 'Exhaustif' }} onChange={(v) => setEdit({ ...edit, data: { ...edit.data, method: v } })} /></Field>
          <Field label="Taille"><input type="number" min={0} value={edit.data.size} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, size: e.target.value } })} /></Field>
          <Field label="Population" className="span2"><input value={edit.data.population} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, population: e.target.value } })} /></Field>
          <Field label="Taille de la population"><input type="number" min={0} value={edit.data.population_size ?? ''} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, population_size: e.target.value } })} /></Field>
          <Field label="Critères de sélection" className="span3"><textarea rows={2} value={edit.data.selection_criteria} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, selection_criteria: e.target.value } })} /></Field>
        </div>
        <h3>Éléments testés</h3>
        {items.map((it, i) => <div key={i} className="row" style={{ marginBottom: 4 }}>
          <input placeholder="Référence" style={{ maxWidth: 200 }} value={it.ref} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, items: items.map((x, j) => (j === i ? { ...x, ref: e.target.value } : x)) } })} />
          <Select value={it.result} options={{ non_teste: 'Non testé', conforme: 'Conforme', exception: 'Exception' }} onChange={(v) => setEdit({ ...edit, data: { ...edit.data, items: items.map((x, j) => (j === i ? { ...x, result: v } : x)) } })} style={{ maxWidth: 160 }} />
          <input className="grow" placeholder="Commentaire" value={it.comment} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, items: items.map((x, j) => (j === i ? { ...x, comment: e.target.value } : x)) } })} /></div>)}
        <button className="btn sm" onClick={() => setEdit({ ...edit, data: { ...edit.data, items: [...items, { ref: '', record_id: null, result: 'non_teste', comment: '' }] } })}><Plus /> Ajouter un élément</button>
        <Field label="Conclusion"><textarea rows={2} value={edit.data.conclusion} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, conclusion: e.target.value } })} /></Field>
      </Modal>}
    </div>
  );
}
