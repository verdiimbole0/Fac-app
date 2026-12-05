import { useState } from 'react';
import { Paperclip, Plus, Trash2 } from 'lucide-react';
import { FINDING_CATEGORIES, FINDING_STATUSES, IMPACT_STATUSES, PRIORITIES, SEVERITIES, riskLevel, type FindingStatus } from '@veriflow/core-browser';
import { call, fileToBase64, saveFile } from '../api';
import { useApp } from '../app';
import { RiskMatrix } from './assessments';
import { Badge, Confirm, Drawer, Empty, Field, ListInput, Money, NeedContext, Select, SeverityBadge, fmtDate, useAction, useLoad } from '../ui';

const NEXT: Record<FindingStatus, FindingStatus[]> = { brouillon: ['en_revue'], en_revue: ['valide', 'brouillon'], valide: ['communique', 'en_revue'], communique: ['clos', 'valide'], clos: [] };
const ST_KIND: Record<string, 'grey' | 'warn' | 'ok'> = { brouillon: 'grey', en_revue: 'warn', valide: 'ok', communique: 'ok', clos: 'grey' };

export function FindingsPage() {
  const { missionId, mission, can } = useApp();
  const list = useLoad<any[]>(() => (missionId ? call('finding.list', { missionId }) : Promise.resolve([])), [missionId]);
  const imp = useLoad<any>(() => (missionId ? call('finding.impacts', { missionId }) : Promise.resolve(null)), [missionId]);
  const [open, setOpen] = useState<any | null>(null);
  if (!missionId) return <NeedContext what="mission" />;
  const rows = [...(list.data ?? [])].sort((a, b) => (a.data.section === b.data.section ? (a.data.number ?? 0) - (b.data.number ?? 0) : a.data.section < b.data.section ? -1 : 1));
  const reload = () => { list.reload(); imp.reload(); };
  const ccy = mission?.data.currency;
  return (
    <>
      <div className="page-head"><div><h1>Constats</h1><p className="muted">Section I : constatations financières · Section II : faiblesses de contrôle interne. Validation par un réviseur distinct du rédacteur.</p></div>
        {can('finding.edit') && <button className="btn primary" onClick={() => setOpen({ data: { section: 'II', title: '', category: 'controle_interne', causes: [], risks: [], consequences: [], recommendations: [], impact_amount: null, impact_status: 'non_quantifie', severity: 'moderee', status: 'brouillon' } })}><Plus /> Nouveau constat</button>}</div>
      {imp.data && <div className="card" style={{ marginBottom: 14 }}>
        <h3>Impacts financiers — sans double comptage</h3>
        <div className="grid4">
          <div className="kpi"><span className="v"><Money v={imp.data.uniqueConfirmed} /></span><span className="l">Montant unique des constats validés ({ccy})</span></div>
          <div className="kpi"><span className="v"><Money v={imp.data.uniqueAll} /></span><span className="l">Montant unique, tous constats</span></div>
          <div className="kpi"><span className="v"><Money v={imp.data.gross} /></span><span className="l">Somme brute (non cumulable)</span></div>
          <div className="kpi"><span className="v"><Money v={imp.data.overlapping} /></span><span className="l">Dont opérations communes</span></div>
        </div>
        {imp.data.sharedOperations.length > 0 && <p className="small muted" style={{ marginTop: 8 }}>{imp.data.sharedOperations.length} opération(s) figurent dans plusieurs constats (ex. constats n° {[...new Set(imp.data.sharedOperations.flatMap((o: any) => o.findingNumbers))].slice(0, 10).join(', ')}) : leurs montants ne sont comptés qu'une fois.</p>}
        {imp.data.warnings.map((w: string) => <div key={w} className="alert warn small" style={{ marginTop: 6 }}>{w}</div>)}
      </div>}
      <div className="card">
        {!rows.length ? <Empty>Aucun constat. Créez-en un, ou transformez des anomalies confirmées.</Empty> : <table className="t"><thead><tr><th>N°</th><th>Sect.</th><th>Titre</th><th>Gravité</th><th className="num">Impact</th><th>Statut</th></tr></thead><tbody>
          {rows.map((f) => <tr key={f.id} className="click" onClick={() => setOpen(f)}><td>{f.data.number}</td><td>{f.data.section}</td><td>{f.data.title}{f.data.ai_assisted && <> <span className="ai-label">Suggestion IA – à valider</span></>}</td><td><SeverityBadge s={f.data.severity} labels={SEVERITIES} /></td>
            <td className="num"><Money v={f.data.impact_amount} />{f.data.impact_amount !== null && <div className="muted small">{IMPACT_STATUSES[f.data.impact_status as keyof typeof IMPACT_STATUSES]}</div>}</td>
            <td><Badge kind={ST_KIND[f.data.status]}>{FINDING_STATUSES[f.data.status as FindingStatus]}</Badge></td></tr>)}
        </tbody></table>}
      </div>
      {open && <FindingDrawer key={open.id ?? 'new'} initial={open} onClose={() => setOpen(null)} onSaved={(f) => { reload(); if (f) setOpen(f); }} />}
    </>
  );
}

function FindingDrawer({ initial, onClose, onSaved }: { initial: any; onClose: () => void; onSaved: (f?: any) => void }) {
  const { missionId, orgId, can, role } = useApp();
  const [f, setF] = useState<any>(initial);
  const [d, setD] = useState<any>({ ...initial.data });
  const [del, setDel] = useState(false);
  const { run, busy } = useAction();
  const mgmtOnly = role === 'contributeur_management';
  const locked = ['valide', 'communique', 'clos'].includes(f.data.status);
  const canEdit = can('finding.edit') && !locked;
  const set = (k: string, v: unknown) => setD((x: any) => ({ ...x, [k]: v }));
  const atts = useLoad<any[]>(() => (f.id ? call('attachment.list', { orgId, ownerType: 'finding', ownerId: f.id }) : Promise.resolve([])), [f.id]);
  const save = async () => {
    const data = mgmtOnly ? { management_comment: d.management_comment, management_response: d.management_response } : { ...d, number: d.number === '' || d.number == null ? null : Number(d.number), impact_amount: d.impact_amount === '' || d.impact_amount == null ? null : Number(d.impact_amount), due_date: d.due_date || null };
    if (!mgmtOnly) for (const k of ['status', 'reviewer', 'reviewed_at']) delete (data as any)[k];
    const r = await run<any>(() => (f.id ? call('finding.update', { id: f.id, version: f.version, data }) : call('finding.create', { missionId, data: { ...data, status: 'brouillon' } })), 'Constat enregistré.');
    if (r) { setF(r); setD({ ...r.data }); onSaved(r); }
  };
  const setStatus = async (status: string) => { const r = await run<any>(() => call('finding.setStatus', { id: f.id, status, version: f.version }), 'Statut modifié.'); if (r) { setF(r); setD({ ...r.data }); onSaved(r); } };
  const recs: any[] = d.recommendations ?? [];
  const lvl = (p: number | null, i: number | null) => (p && i ? riskLevel(p, i) : null);
  return (
    <Drawer title={f.id ? <>Constat n° {f.data.number} — {f.data.title}</> : 'Nouveau constat'} onClose={onClose}>
      {f.id && <div className="row between" style={{ marginBottom: 10 }}>
        <span>Statut : <Badge kind={ST_KIND[f.data.status]}>{FINDING_STATUSES[f.data.status as FindingStatus]}</Badge>{f.data.reviewer && <span className="muted small"> — validé par {f.data.reviewer} le {fmtDate(f.data.reviewed_at)}</span>}</span>
        <div className="row">{NEXT[f.data.status as FindingStatus].filter((s) => (s === 'valide' || (f.data.status === 'valide' && s === 'en_revue')) ? can('finding.validate') : can('finding.edit')).map((s) => <button key={s} className="btn sm" disabled={busy} onClick={() => setStatus(s)}>→ {FINDING_STATUSES[s]}</button>)}</div>
      </div>}
      {locked && <div className="alert small" style={{ marginBottom: 10 }}>Constat validé : verrouillé. Repassez-le « En revue » (réviseur) pour le modifier.</div>}
      {d.ai_assisted && <div className="alert warn small" style={{ marginBottom: 10 }}><span className="ai-label">Suggestion IA – à valider</span> : contenu à vérifier intégralement par l'auditeur.</div>}
      <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0 }} className="col">
        <div className="grid3">
          <Field label="N°"><input type="number" min={1} value={d.number ?? ''} onChange={(e) => set('number', e.target.value)} /></Field>
          <Field label="Section"><Select value={d.section} options={{ I: 'I — Financière', II: 'II — Contrôle interne' }} onChange={(v) => set('section', v)} /></Field>
          <Field label="Catégorie"><Select value={d.category} options={FINDING_CATEGORIES} onChange={(v) => set('category', v)} /></Field>
          <Field label="Titre *" className="span3"><input value={d.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="Processus"><input value={d.process ?? ''} onChange={(e) => set('process', e.target.value)} /></Field>
          <Field label="Gravité"><Select value={d.severity} options={SEVERITIES} onChange={(v) => set('severity', v)} /></Field>
          <Field label="Responsable"><input value={d.owner ?? ''} onChange={(e) => set('owner', e.target.value)} /></Field>
          <Field label="Critère (référence)" className="span3"><textarea rows={2} value={d.criteria ?? ''} onChange={(e) => set('criteria', e.target.value)} /></Field>
          <Field label="Constat (faits observés)" className="span3"><textarea rows={4} value={d.condition ?? ''} onChange={(e) => set('condition', e.target.value)} /></Field>
          <Field label="Causes" hint="une par ligne"><ListInput value={d.causes ?? []} onChange={(v) => set('causes', v)} /></Field>
          <Field label="Risques" hint="un par ligne"><ListInput value={d.risks ?? []} onChange={(v) => set('risks', v)} /></Field>
          <Field label="Conséquences" hint="une par ligne"><ListInput value={d.consequences ?? []} onChange={(v) => set('consequences', v)} /></Field>
          <Field label="Impact financier"><input type="number" step="0.01" value={d.impact_amount ?? ''} onChange={(e) => set('impact_amount', e.target.value)} /></Field>
          <Field label="Statut du montant"><Select value={d.impact_status} options={IMPACT_STATUSES} onChange={(v) => set('impact_status', v)} /></Field>
          <Field label="Échéance"><input type="date" value={d.due_date ?? ''} onChange={(e) => set('due_date', e.target.value)} /></Field>
        </div>
        <h3>Recommandations</h3>
        {recs.map((r, i) => <div key={i} className="row"><textarea className="grow" rows={2} value={r.text} onChange={(e) => set('recommendations', recs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
          <Select value={r.priority} options={PRIORITIES} onChange={(v) => set('recommendations', recs.map((x, j) => (j === i ? { ...x, priority: v } : x)))} style={{ maxWidth: 120 }} />
          <button type="button" className="btn ghost sm" aria-label="Retirer" onClick={() => set('recommendations', recs.filter((_, j) => j !== i))}><Trash2 /></button></div>)}
        <div><button type="button" className="btn sm" onClick={() => set('recommendations', [...recs, { text: '', priority: 'moyenne' }])}><Plus /> Ajouter une recommandation</button></div>
        <h3>Risques</h3>
        <div className="row" style={{ alignItems: 'flex-start', gap: 28 }}>
          <RiskMatrix label="Inhérent" p={d.inherent_probability} i={d.inherent_impact} onPick={canEdit ? (p, i) => setD({ ...d, inherent_probability: p, inherent_impact: i }) : undefined} />
          <RiskMatrix label="Résiduel" p={d.residual_probability} i={d.residual_impact} onPick={canEdit ? (p, i) => setD({ ...d, residual_probability: p, residual_impact: i, residual_validated: false }) : undefined} />
          <div className="col small"><span>Inhérent : <SeverityBadge s={lvl(d.inherent_probability, d.inherent_impact)} labels={SEVERITIES} /></span><span>Résiduel : <SeverityBadge s={lvl(d.residual_probability, d.residual_impact)} labels={SEVERITIES} /></span>
            <label className="check"><input type="checkbox" checked={!!d.residual_validated} onChange={(e) => set('residual_validated', e.target.checked)} /> Risque résiduel validé</label></div>
        </div>
      </fieldset>
      <h3>Réponse du management</h3>
      <fieldset disabled={!(can('management.respond') || canEdit) || f.data.status === 'clos'} style={{ border: 0, padding: 0, margin: 0 }} className="col">
        <Field label="Commentaire du management"><textarea rows={3} value={d.management_comment ?? ''} onChange={(e) => set('management_comment', e.target.value)} /></Field>
        <Field label="Réponse / engagements"><textarea rows={2} value={d.management_response ?? ''} onChange={(e) => set('management_response', e.target.value)} /></Field>
      </fieldset>
      {(canEdit || (mgmtOnly && f.data.status !== 'clos')) && <div className="row end" style={{ marginTop: 10 }}>
        {f.id && canEdit && <button className="btn danger" onClick={() => setDel(true)}><Trash2 /> Supprimer</button>}
        <button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button></div>}
      {f.id && <Attachments orgId={orgId!} missionId={missionId!} ownerType="finding" ownerId={f.id} list={atts} />}
      {del && <Confirm title="Supprimer le constat" danger message="Le constat sera placé dans la corbeille (restaurable)." onClose={() => setDel(false)} onConfirm={async () => { if (await run(() => call('finding.delete', { id: f.id, version: f.version }), 'Constat placé dans la corbeille.')) { onSaved(); onClose(); } }} />}
    </Drawer>
  );
}

export function Attachments({ orgId, missionId, ownerType, ownerId, list }: { orgId: string; missionId: string; ownerType: string; ownerId: string; list: { data?: any[]; reload: () => void } }) {
  const { can } = useApp();
  const { run, busy } = useAction();
  return (
    <div style={{ marginTop: 14 }}>
      <div className="row between"><h3 style={{ margin: 0 }}>Pièces justificatives</h3>
        {can('attachment.add') && <label className="btn sm"><Paperclip /> {busy ? 'Envoi…' : 'Joindre'}<input type="file" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file && await run(async () => call('attachment.add', { orgId, missionId, ownerType, ownerId, fileName: file.name, contentBase64: await fileToBase64(file) }), 'Pièce jointe chiffrée et enregistrée.')) list.reload(); }} /></label>}</div>
      {!list.data?.length ? <p className="muted small">Aucune pièce.</p> : <table className="t small"><tbody>{list.data.map((a) => <tr key={a.id}><td>{a.data.file_name}</td><td className="muted">{Math.round(Number(a.size) / 1024)} Ko</td><td className="muted">{fmtDate(a.created_at)}</td>
        <td className="num"><button className="btn ghost sm" onClick={() => run(async () => { const r = await call<any>('attachment.get', { id: a.id }); await saveFile(r.file_name ?? a.data.file_name, r.contentBase64); })}>Télécharger</button>
          {can('attachment.add') && <button className="btn ghost sm" aria-label="Supprimer" onClick={async () => { if (await run(() => call('attachment.delete', { id: a.id }), 'Pièce placée dans la corbeille.')) list.reload(); }}><Trash2 /></button>}</td></tr>)}</tbody></table>}
    </div>
  );
}
