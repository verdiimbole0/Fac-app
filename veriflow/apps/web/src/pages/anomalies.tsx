import { Fragment, useState } from 'react';
import { Play, Merge, FilePlus2 } from 'lucide-react';
import { ANOMALY_STATUSES, ANOMALY_STATUSES_REQUIRING_JUSTIFICATION, ANOMALY_TRANSITIONS, SEVERITIES, type AnomalyStatus } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Badge, Drawer, Empty, Field, Modal, Money, NeedContext, Select, SeverityBadge, fmtDate, useAction, useLoad } from '../ui';

const OPEN: AnomalyStatus[] = ['nouvelle', 'a_examiner', 'en_verification'];

export function AnomaliesPage() {
  const { missionId, mission, can, reloadMissions } = useApp();
  const [status, setStatus] = useState<string>('ouvertes');
  const [rule, setRule] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [toFinding, setToFinding] = useState(false);
  const [summary, setSummary] = useState<any | null>(null);
  const list = useLoad<any[]>(() => (missionId ? call('anomaly.list', { missionId, ...(status === 'ouvertes' ? { status: OPEN } : status ? { status: [status] } : {}), ...(rule ? { rule } : {}) }) : Promise.resolve([])), [missionId, status, rule]);
  const { run, busy } = useAction();
  if (!missionId) return <NeedContext what="mission" />;
  const rows = list.data ?? [];
  const rules = [...new Set(rows.map((a) => a.rule_code as string))].sort();
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const runRules = async () => {
    const r = await run(() => call<any>('rules.run', { missionId }));
    if (r) { setSummary(r); list.reload(); reloadMissions(); }
  };
  const merge = async () => {
    const ids = [...sel]; const target = ids[0];
    if (await run(() => call('anomaly.merge', { missionId, targetId: target, ids }), 'Anomalies fusionnées (les originales sont conservées).')) { setSel(new Set()); list.reload(); }
  };
  return (
    <>
      <div className="page-head"><div><h1>Anomalies</h1><p className="muted">Indicateurs à investiguer produits par des règles déterministes. Une anomalie n'est pas une conclusion : elle doit être examinée et justifiée.</p></div>
        {can('rules.run') && <button className="btn primary" disabled={busy} onClick={runRules}><Play /> {busy ? 'Analyse…' : 'Lancer la détection'}</button>}</div>
      {summary && <div className="alert ok" style={{ marginBottom: 12 }}>Détection terminée : {summary.total} anomalie(s) — {summary.created} nouvelle(s), {summary.still} déjà connue(s), {summary.not_redetected} non redétectée(s) (conservées pour traçabilité). {summary.executed.filter((x: any) => x.skipped).length} règle(s) non exécutée(s) faute de données.</div>}
      {mission?.data.last_rule_run && !summary && <p className="muted small">Dernière détection : {fmtDate(mission.data.last_rule_run.at)} par {mission.data.last_rule_run.by}.</p>}
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <Select value={status} options={[['ouvertes', 'À traiter'], ['', 'Tous les statuts'], ...Object.entries(ANOMALY_STATUSES)]} onChange={setStatus} style={{ maxWidth: 220 }} />
          <Select value={rule} allowEmpty="Toutes les règles" options={rules.map((r) => [r, r])} onChange={setRule} style={{ maxWidth: 200 }} />
          <span className="spacer" />
          {sel.size > 0 && <span className="small muted">{sel.size} sélectionnée(s)</span>}
          {can('anomaly.triage') && <button className="btn sm" disabled={sel.size < 2} onClick={merge}><Merge /> Fusionner</button>}
          {can('finding.edit') && <button className="btn sm" disabled={!sel.size} onClick={() => setToFinding(true)}><FilePlus2 /> Créer un constat</button>}
        </div>
        {!rows.length ? <Empty>Aucune anomalie pour ce filtre.</Empty> : <table className="t"><thead><tr><th /><th>Règle</th><th>Description</th><th>Gravité</th><th className="num">Montant</th><th>Statut</th><th>Assignée</th></tr></thead><tbody>
          {rows.map((a) => <tr key={a.id} className="click" onClick={() => setOpen(a.id)}>
            <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Sélectionner" checked={sel.has(a.id)} onChange={() => toggle(a.id)} /></td>
            <td className="mono">{a.rule_code}</td><td>{a.data.rule_name}<div className="muted small">{a.data.explanation.slice(0, 160)}</div>{a.data.not_redetected && <Badge kind="grey">non redétectée</Badge>}{a.data.merged_into && <Badge kind="grey">fusionnée</Badge>}</td>
            <td><SeverityBadge s={a.data.severity_confirmed ?? a.data.severity} labels={SEVERITIES} />{!a.data.severity_confirmed && <div className="muted small">proposée</div>}</td>
            <td className="num"><Money v={a.data.amount} ccy={a.data.currency ?? undefined} /></td><td><Badge kind={OPEN.includes(a.status) ? 'warn' : a.status === 'confirmee' ? 'danger' : 'grey'}>{ANOMALY_STATUSES[a.status as AnomalyStatus]}</Badge></td><td>{a.data.assignee || '—'}</td></tr>)}
        </tbody></table>}
      </div>
      {open && <AnomalyDrawer id={open} onClose={() => setOpen(null)} onChanged={() => list.reload()} />}
      {toFinding && <ToFinding ids={[...sel]} onClose={(ok) => { setToFinding(false); if (ok) { setSel(new Set()); list.reload(); } }} />}
    </>
  );
}

function AnomalyDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { can } = useApp();
  const a = useLoad<any>(() => call('anomaly.get', { id }), [id]);
  const [next, setNext] = useState('');
  const [just, setJust] = useState('');
  const [comment, setComment] = useState('');
  const { run, busy } = useAction();
  const x = a.data;
  if (!x) return <Drawer title="Anomalie" onClose={onClose}><p className="muted">Chargement…</p></Drawer>;
  const triage = can('anomaly.triage');
  const after = async (p: Promise<unknown> | undefined) => { if (await p) { a.reload(); onChanged(); } };
  const needJust = ANOMALY_STATUSES_REQUIRING_JUSTIFICATION.includes(next as AnomalyStatus);
  return (
    <Drawer title={<>{x.rule_code} — {x.data.rule_name}</>} onClose={onClose}>
      <div className="alert small">Indicateur à investiguer — ne constitue ni une preuve, ni une accusation. Conclusion uniquement après examen des pièces.</div>
      <dl className="kv" style={{ marginTop: 10 }}>
        <dt>Statut</dt><dd>{ANOMALY_STATUSES[x.status as AnomalyStatus]}</dd>
        <dt>Pourquoi</dt><dd>{x.data.explanation}</dd><dt>Description</dt><dd>{x.data.description}</dd><dt>Risque</dt><dd>{x.data.risk}</dd>
        <dt>Montant</dt><dd><Money v={x.data.amount} ccy={x.data.currency ?? undefined} /></dd>
        {x.data.missing_items?.length > 0 && <><dt>Éléments manquants</dt><dd>{x.data.missing_items.join(' ; ')}</dd></>}
        <dt>Vérification suggérée</dt><dd>{x.data.verification}</dd><dt>Limites de la règle</dt><dd>{x.data.limits}</dd>
        <dt>Détectée le</dt><dd>{fmtDate(x.data.first_seen_at)} (dernière : {fmtDate(x.data.last_seen_at)})</dd>
      </dl>
      <h3>Opérations concernées ({x.records.length})</h3>
      <div style={{ maxHeight: 200, overflow: 'auto' }}><table className="t small"><thead><tr><th>Jeu</th><th>Données</th><th>Source</th></tr></thead><tbody>
        {x.records.slice(0, 100).map((r: any) => <tr key={r.id}><td>{r.dataset}</td><td>{Object.entries(r.values).slice(0, 6).map(([k, v]) => `${k}: ${v ?? ''}`).join(' · ')}{r.corrected?.length > 0 && <Badge kind="warn">corrigé</Badge>}</td><td className="muted">{r.source?.file} l.{r.source?.row}</td></tr>)}</tbody></table></div>
      {triage && <>
        <h3>Traitement</h3>
        <div className="grid2">
          <Field label="Gravité confirmée"><Select value={x.data.severity_confirmed ?? ''} allowEmpty={`— (proposée : ${SEVERITIES[x.data.severity as keyof typeof SEVERITIES]})`} options={SEVERITIES} onChange={(v) => after(run(() => call('anomaly.update', { id, version: x.version, severity_confirmed: v || null }), 'Gravité enregistrée.'))} /></Field>
          <Field label="Assignée à"><input defaultValue={x.data.assignee} onBlur={(e) => e.target.value !== x.data.assignee && after(run(() => call('anomaly.update', { id, version: x.version, assignee: e.target.value }), 'Assignation enregistrée.'))} /></Field>
          <Field label="Nouveau statut"><Select value={next} allowEmpty="—" options={ANOMALY_TRANSITIONS[x.status as AnomalyStatus].filter((s) => s !== 'transformee_constat').map((s) => [s, ANOMALY_STATUSES[s]])} onChange={setNext} /></Field>
          <div />
          <Field label={`Justification${needJust ? ' (obligatoire, 10 caractères minimum)' : ''}`} className="span2"><textarea rows={3} value={just} onChange={(e) => setJust(e.target.value)} /></Field>
        </div>
        <div className="row end"><button className="btn primary" disabled={!next || busy} onClick={() => after(run(() => call('anomaly.setStatus', { id, status: next, justification: just, version: x.version }), 'Statut modifié.').then((r) => { if (r) { setNext(''); setJust(''); } return r; }))}>Appliquer</button></div>
        <Field label="Ajouter un commentaire"><div className="row"><input className="grow" value={comment} onChange={(e) => setComment(e.target.value)} /><button className="btn" disabled={!comment.trim()} onClick={() => after(run(() => call('anomaly.update', { id, version: x.version, comment }), 'Commentaire ajouté.').then((r) => { if (r) setComment(''); return r; }))}>Ajouter</button></div></Field>
      </>}
      <h3>Historique (jamais supprimé)</h3>
      <ol className="small" style={{ paddingLeft: 18 }}>{x.data.history.map((h: any, i: number) => <Fragment key={i}><li>{fmtDate(h.at)} — <b>{h.by}</b> : {h.action ?? `${ANOMALY_STATUSES[h.from as AnomalyStatus] ?? h.from} → ${ANOMALY_STATUSES[h.to as AnomalyStatus] ?? h.to}`}{h.justification && <> — « {h.justification} »</>}{h.comment && <> — « {h.comment} »</>}</li></Fragment>)}</ol>
    </Drawer>
  );
}

function ToFinding({ ids, onClose }: { ids: string[]; onClose: (ok?: boolean) => void }) {
  const { missionId } = useApp();
  const [f, setF] = useState({ section: 'II' as 'I' | 'II', title: '' });
  const { run, busy } = useAction();
  return (
    <Modal title="Créer un constat à partir des anomalies" size="narrow" onClose={() => onClose()} footer={<><button className="btn" onClick={() => onClose()}>Annuler</button><button className="btn primary" disabled={busy} onClick={async () => { if (await run(() => call('anomaly.toFinding', { missionId, ids, ...f }), 'Constat créé (brouillon).')) onClose(true); }}>Créer</button></>}>
      <div className="col">
        <p className="muted small">{ids.length} anomalie(s) sélectionnée(s). Seules les anomalies <b>confirmées</b> peuvent devenir un constat. Le montant proposé reste « non validé » jusqu'à votre validation.</p>
        <Field label="Section du mémorandum"><Select value={f.section} options={{ I: 'I — Constatation financière', II: 'II — Faiblesse de contrôle interne' }} onChange={(v) => setF({ ...f, section: v as 'I' | 'II' })} /></Field>
        <Field label="Titre du constat"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
