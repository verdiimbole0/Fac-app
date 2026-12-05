import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ACTION_STATUSES, ACTION_TRANSITIONS, PRIORITIES, type ActionStatus } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Badge, Drawer, Empty, Field, NeedContext, Select, fmtDate, useAction, useLoad } from '../ui';

const KIND: Record<string, 'grey' | 'warn' | 'ok' | 'danger'> = { a_planifier: 'grey', planifiee: 'grey', en_cours: 'warn', bloquee: 'danger', realisee_attente: 'warn', validee_cloturee: 'ok', rejetee_retest: 'danger' };

export function ActionsPage() {
  const { missionId, can } = useApp();
  const actions = useLoad<any[]>(() => (missionId ? call('action.list', { missionId }) : Promise.resolve([])), [missionId]);
  const findings = useLoad<any[]>(() => (missionId ? call('finding.list', { missionId }) : Promise.resolve([])), [missionId]);
  const [open, setOpen] = useState<any | null>(null);
  if (!missionId) return <NeedContext what="mission" />;
  const fnum = new Map((findings.data ?? []).map((f) => [f.id, f]));
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="page-head"><div><h1>Plans d'action</h1><p className="muted">Suivi de la mise en œuvre des recommandations. La clôture exige un retest documenté.</p></div>
        {can('action.edit') && <button className="btn primary" disabled={!findings.data?.length} onClick={() => setOpen({ data: { action: '', owner: '', due_date: '', priority: 'moyenne', implementation_note: '' }, finding_id: findings.data?.[0]?.id })}><Plus /> Nouvelle action</button>}</div>
      <div className="card">
        {!actions.data?.length ? <Empty>Aucune action. Les actions sont rattachées à un constat.</Empty> : <table className="t"><thead><tr><th>Constat</th><th>Action</th><th>Responsable</th><th>Échéance</th><th>Priorité</th><th>Statut</th></tr></thead><tbody>
          {actions.data.map((a) => { const late = a.data.due_date && a.data.due_date < today && a.data.status !== 'validee_cloturee';
            return <tr key={a.id} className="click" onClick={() => setOpen(a)}><td>n° {fnum.get(a.finding_id)?.data.number ?? '?'}</td><td>{a.data.action}</td><td>{a.data.owner || '—'}</td>
              <td>{fmtDate(a.data.due_date)}{late && <> <Badge kind="danger">en retard</Badge></>}</td><td>{PRIORITIES[a.data.priority as keyof typeof PRIORITIES]}</td><td><Badge kind={KIND[a.data.status]}>{ACTION_STATUSES[a.data.status as ActionStatus]}</Badge></td></tr>; })}
        </tbody></table>}
      </div>
      {open && <ActionDrawer key={open.id ?? 'new'} initial={open} findings={findings.data ?? []} onClose={() => setOpen(null)} onSaved={(a) => { actions.reload(); if (a) setOpen(a); }} />}
    </>
  );
}

function ActionDrawer({ initial, findings, onClose, onSaved }: { initial: any; findings: any[]; onClose: () => void; onSaved: (a?: any) => void }) {
  const { missionId, can, role } = useApp();
  const [a, setA] = useState<any>(initial);
  const [d, setD] = useState<any>({ ...initial.data });
  const [findingId, setFindingId] = useState<string>(initial.finding_id);
  const [st, setSt] = useState({ status: '', note: '', retest_result: '' });
  const { run, busy } = useAction();
  const edit = can('action.edit');
  const mgmt = role === 'contributeur_management';
  const save = async () => {
    const data = { action: d.action, owner: d.owner, due_date: d.due_date || null, priority: d.priority, implementation_note: d.implementation_note };
    const r = await run<any>(() => (a.id ? call('action.update', { id: a.id, version: a.version, data: mgmt ? { implementation_note: d.implementation_note } : data }) : call('action.create', { missionId, findingId, data })), 'Action enregistrée.');
    if (r) { setA(r); setD({ ...r.data }); onSaved(r); }
  };
  const transitions = a.id ? ACTION_TRANSITIONS[a.data.status as ActionStatus] : [];
  const retest = st.status === 'validee_cloturee' || st.status === 'rejetee_retest';
  return (
    <Drawer title={a.id ? 'Action' : 'Nouvelle action'} onClose={onClose}>
      <fieldset disabled={!edit && !mgmt} style={{ border: 0, padding: 0, margin: 0 }} className="col">
        {!a.id && <Field label="Constat"><Select value={findingId} options={findings.map((f) => [f.id, `n° ${f.data.number} — ${f.data.title}`])} onChange={setFindingId} /></Field>}
        <Field label="Action *"><textarea rows={3} disabled={mgmt} value={d.action} onChange={(e) => setD({ ...d, action: e.target.value })} /></Field>
        <div className="grid3">
          <Field label="Responsable"><input disabled={mgmt} value={d.owner} onChange={(e) => setD({ ...d, owner: e.target.value })} /></Field>
          <Field label="Échéance"><input disabled={mgmt} type="date" value={d.due_date ?? ''} onChange={(e) => setD({ ...d, due_date: e.target.value })} /></Field>
          <Field label="Priorité"><Select disabled={mgmt} value={d.priority} options={PRIORITIES} onChange={(v) => setD({ ...d, priority: v })} /></Field>
        </div>
        <Field label="Note de mise en œuvre (management)"><textarea rows={3} value={d.implementation_note ?? ''} onChange={(e) => setD({ ...d, implementation_note: e.target.value })} /></Field>
        <div className="row end"><button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button></div>
      </fieldset>
      {a.id && <>
        <h3>Statut : <Badge kind={KIND[a.data.status]}>{ACTION_STATUSES[a.data.status as ActionStatus]}</Badge></h3>
        {transitions.length > 0 && (edit || mgmt || can('action.retest')) && <div className="col">
          <Field label="Nouveau statut"><Select value={st.status} allowEmpty="—" options={transitions.map((s) => [s, ACTION_STATUSES[s]])} onChange={(v) => setSt({ ...st, status: v })} /></Field>
          <Field label="Note"><input value={st.note} onChange={(e) => setSt({ ...st, note: e.target.value })} /></Field>
          {retest && <Field label="Résultat du retest (obligatoire, 10 caractères minimum)"><textarea rows={3} value={st.retest_result} onChange={(e) => setSt({ ...st, retest_result: e.target.value })} /></Field>}
          <div className="row end"><button className="btn" disabled={!st.status || busy} onClick={async () => { const r = await run<any>(() => call('action.setStatus', { id: a.id, version: a.version, ...st }), 'Statut modifié.'); if (r) { setA(r); setD({ ...r.data }); setSt({ status: '', note: '', retest_result: '' }); onSaved(r); } }}>Appliquer</button></div>
        </div>}
        {a.data.retest_result && <dl className="kv"><dt>Retest</dt><dd>{a.data.retest_result}</dd><dt>Par</dt><dd>{a.data.retest_by} — {fmtDate(a.data.retest_date)}</dd></dl>}
        {Array.isArray(a.data.history) && <><h3>Historique</h3><ol className="small" style={{ paddingLeft: 18 }}>{a.data.history.map((h: any, i: number) => <li key={i}>{fmtDate(h.at)} — {h.by} : {h.from} → {h.to}{h.note ? ` — ${h.note}` : ''}</li>)}</ol></>}
      </>}
    </Drawer>
  );
}
