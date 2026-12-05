import { Fragment, useState } from 'react';
import { Plus, Upload, Trash2 } from 'lucide-react';
import { MISSION_STATUSES, MISSION_TRANSITIONS, MISSION_TYPES, type MissionStatus } from '@veriflow/core-browser';
import { call, fileToBase64 } from '../api';
import { useApp } from '../app';
import { Badge, Confirm, Drawer, Empty, Field, ListInput, Modal, NeedContext, Prompt, Select, Tabs, fmtDate, useAction, useLoad } from '../ui';

const STATUS_KIND: Record<string, 'ok' | 'warn' | 'grey' | 'danger'> = { preparation: 'grey', en_cours: 'warn', revue: 'warn', finalisee: 'ok', archivee: 'grey' };

export function MissionsPage() {
  const { orgId, missionId, mission, missions, can, setMissionId, reloadMissions } = useApp();
  const [tab, setTab] = useState<'fiche' | 'import' | 'data'>('fiche');
  const [creating, setCreating] = useState(false);
  if (!orgId) return <NeedContext what="org" />;
  return (
    <>
      <div className="page-head"><div><h1>Missions</h1><p className="muted">Préparation, périmètre, imports de données et données de travail.</p></div>
        {can('mission.manage') && <button className="btn primary" onClick={() => setCreating(true)}><Plus /> Nouvelle mission</button>}</div>
      <div className="card">
        {!missions.length ? <Empty>Aucune mission. Créez la première.</Empty> : <table className="t"><thead><tr><th>Référence</th><th>Intitulé</th><th>Type</th><th>Période</th><th>Statut</th></tr></thead><tbody>
          {missions.map((m) => <tr key={m.id} className={`click ${m.id === missionId ? 'sel' : ''}`} onClick={() => setMissionId(m.id)}>
            <td className="mono">{m.data.reference}</td><td>{m.data.title}</td><td>{(MISSION_TYPES as any)[m.data.type]}</td><td>{fmtDate(m.data.period_start)} → {fmtDate(m.data.period_end)}</td>
            <td><Badge kind={STATUS_KIND[m.data.status]}>{MISSION_STATUSES[m.data.status as MissionStatus]}</Badge></td></tr>)}
        </tbody></table>}
      </div>
      {mission && <>
        <div style={{ marginTop: 18 }}><Tabs value={tab} onChange={setTab} items={[['fiche', `Fiche — ${mission.data.reference}`], ['import', 'Import de données'], ['data', 'Données et corrections']]} /></div>
        {tab === 'fiche' && <MissionForm key={mission.id + mission.version} />}
        {tab === 'import' && <ImportPanel key={mission.id} />}
        {tab === 'data' && <DataPanel key={mission.id} />}
      </>}
      {creating && <NewMission onClose={(id) => { setCreating(false); if (id) { reloadMissions(); setMissionId(id); } }} />}
    </>
  );
}

function NewMission({ onClose }: { onClose: (id?: string) => void }) {
  const { orgId, org } = useApp();
  const [f, setF] = useState({ reference: '', title: '', type: 'revue_ci', period_start: '', period_end: '', currency: org?.currency ?? 'USD' });
  const { run, busy } = useAction();
  return (
    <Modal title="Nouvelle mission" onClose={() => onClose()} footer={<><button className="btn" onClick={() => onClose()}>Annuler</button><button className="btn primary" disabled={busy} onClick={async () => {
      const r = await run(() => call<any>('mission.create', { orgId, data: { ...f, period_start: f.period_start || null, period_end: f.period_end || null } }), 'Mission créée.');
      if (r) onClose(r.id);
    }}>Créer</button></>}>
      <div className="grid2">
        <Field label="Référence *"><input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field label="Type"><Select value={f.type} options={MISSION_TYPES} onChange={(type) => setF({ ...f, type })} /></Field>
        <Field label="Intitulé *" className="span2"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Début de période"><input type="date" value={f.period_start} onChange={(e) => setF({ ...f, period_start: e.target.value })} /></Field>
        <Field label="Fin de période"><input type="date" value={f.period_end} onChange={(e) => setF({ ...f, period_end: e.target.value })} /></Field>
        <Field label="Devise"><input maxLength={3} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} /></Field>
      </div>
    </Modal>
  );
}

function MissionForm() {
  const { mission, can, reloadMissions, setMissionId } = useApp();
  const d = mission.data;
  const [f, setF] = useState<any>({ ...d });
  const [del, setDel] = useState(false);
  const { run, busy } = useAction();
  const ro = !can('mission.manage') || ['finalisee', 'archivee'].includes(d.status);
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const save = async () => {
    const { status: _s, last_rule_run: _l, ...rest } = f;
    const data = { ...rest, materiality: rest.materiality === '' || rest.materiality === null || rest.materiality === undefined ? null : Number(rest.materiality),
      period_start: rest.period_start || null, period_end: rest.period_end || null, start_date: rest.start_date || null, report_due: rest.report_due || null };
    if (await run(() => call('mission.update', { missionId: mission.id, version: mission.version, data }), 'Mission enregistrée.')) reloadMissions();
  };
  const setStatus = async (status: string) => { if (await run(() => call('mission.setStatus', { missionId: mission.id, status, version: mission.version }), 'Statut modifié.')) reloadMissions(); };
  const prev: any[] = f.previous_recommendations ?? [];
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 12 }}>
        <span>Statut : <Badge kind={STATUS_KIND[d.status]}>{MISSION_STATUSES[d.status as MissionStatus]}</Badge></span>
        <div className="row">{(can('mission.manage') || can('mission.close')) && MISSION_TRANSITIONS[d.status as MissionStatus].map((s) => <button key={s} className="btn sm" onClick={() => setStatus(s)}>→ {MISSION_STATUSES[s]}</button>)}</div>
      </div>
      {ro && <div className="alert small" style={{ marginBottom: 10 }}>{['finalisee', 'archivee'].includes(d.status) ? 'Mission finalisée ou archivée : lecture seule (repassez en « Revue » pour modifier).' : 'Lecture seule pour votre rôle.'}</div>}
      <fieldset disabled={ro} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="grid3">
          <Field label="Référence"><input value={f.reference} onChange={(e) => set('reference', e.target.value)} /></Field>
          <Field label="Intitulé" className="span2"><input value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="Type"><Select value={f.type} options={MISSION_TYPES} onChange={(v) => set('type', v)} /></Field>
          <Field label="Début de période"><input type="date" value={f.period_start ?? ''} onChange={(e) => set('period_start', e.target.value)} /></Field>
          <Field label="Fin de période"><input type="date" value={f.period_end ?? ''} onChange={(e) => set('period_end', e.target.value)} /></Field>
          <Field label="Devise"><input maxLength={3} value={f.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
          <Field label="Seuil de signification"><input type="number" value={f.materiality ?? ''} onChange={(e) => set('materiality', e.target.value)} /></Field>
          <Field label="Échéance du rapport"><input type="date" value={f.report_due ?? ''} onChange={(e) => set('report_due', e.target.value)} /></Field>
          <Field label="Chef de mission"><input value={f.manager} onChange={(e) => set('manager', e.target.value)} /></Field>
          <Field label="Réviseur"><input value={f.reviewer} onChange={(e) => set('reviewer', e.target.value)} /></Field>
          <Field label="Bailleurs concernés" hint="un par ligne"><ListInput value={f.funders} onChange={(v) => set('funders', v)} rows={2} /></Field>
          <Field label="Objectifs" className="span3"><textarea rows={2} value={f.objectives} onChange={(e) => set('objectives', e.target.value)} /></Field>
          <Field label="Périmètre" className="span3"><textarea rows={2} value={f.scope} onChange={(e) => set('scope', e.target.value)} /></Field>
          <Field label="Exclusions"><textarea rows={2} value={f.exclusions} onChange={(e) => set('exclusions', e.target.value)} /></Field>
          <Field label="Méthodologie" className="span2"><textarea rows={2} value={f.methodology} onChange={(e) => set('methodology', e.target.value)} /></Field>
          <Field label="Documents demandés" hint="un par ligne"><ListInput value={f.documents_requested} onChange={(v) => set('documents_requested', v)} /></Field>
          <Field label="Documents reçus" hint="un par ligne"><ListInput value={f.documents_received} onChange={(v) => set('documents_received', v)} /></Field>
          <Field label="Limites de l'examen" hint="une par ligne"><ListInput value={f.limitations} onChange={(v) => set('limitations', v)} /></Field>
          <Field label="Synthèse exécutive" className="span3"><textarea rows={3} value={f.executive_summary} onChange={(e) => set('executive_summary', e.target.value)} /></Field>
          <Field label="Appréciation globale du contrôle interne" className="span3"><textarea rows={3} value={f.overall_assessment} onChange={(e) => set('overall_assessment', e.target.value)} /></Field>
          <Field label="Points d'attention" hint="un par ligne" className="span3"><ListInput value={f.attention_points} onChange={(v) => set('attention_points', v)} /></Field>
        </div>
        <h3 style={{ marginTop: 14 }}>Suivi des recommandations antérieures</h3>
        {prev.map((r, i) => <div key={i} className="grid3" style={{ marginBottom: 6 }}>
          <input placeholder="Recommandation" value={r.text} onChange={(e) => set('previous_recommendations', prev.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
          <Select value={r.status} options={{ '': '—', mise_en_oeuvre: 'Mise en œuvre', partielle: 'Partiellement mise en œuvre', non_mise_en_oeuvre: 'Non mise en œuvre', sans_objet: 'Sans objet' }} onChange={(v) => set('previous_recommendations', prev.map((x, j) => (j === i ? { ...x, status: v } : x)))} />
          <div className="row"><input className="grow" placeholder="Commentaire" value={r.comment} onChange={(e) => set('previous_recommendations', prev.map((x, j) => (j === i ? { ...x, comment: e.target.value } : x)))} />
            <button type="button" className="btn ghost sm" aria-label="Retirer" onClick={() => set('previous_recommendations', prev.filter((_, j) => j !== i))}><Trash2 /></button></div>
        </div>)}
        <button type="button" className="btn sm" onClick={() => set('previous_recommendations', [...prev, { text: '', status: '', comment: '' }])}><Plus /> Ajouter une recommandation antérieure</button>
      </fieldset>
      {!ro && <div className="row end" style={{ marginTop: 14 }}>
        <button className="btn danger" onClick={() => setDel(true)}><Trash2 /> Supprimer</button>
        <button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button></div>}
      {del && <Confirm title="Supprimer la mission" danger message="La mission sera placée dans la corbeille (restaurable)." onClose={() => setDel(false)} onConfirm={async () => { if (await run(() => call('mission.delete', { missionId: mission.id }), 'Mission placée dans la corbeille.')) { setMissionId(null); reloadMissions(); } }} />}
    </div>
  );
}

// ------------------------------------------------------------------ assistant d'import
function ImportPanel() {
  const { missionId, can } = useApp();
  const list = useLoad<any[]>(() => call('import.list', { missionId }), [missionId]);
  const [wiz, setWiz] = useState<any | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const { run, busy } = useAction();
  const upload = async (file: File) => {
    const r = await run(async () => call<any>('import.preview', { missionId, fileName: file.name, contentBase64: await fileToBase64(file) }));
    if (r) setWiz({ ...r, sheet: r.sheets[0]?.name, range: { headerRow: 1, lastRow: null, firstCol: 1, lastCol: null }, dataset: r.datasets[0]?.key, mapping: null, analysis: null });
  };
  return (
    <div className="card">
      <div className="row between"><p className="muted small" style={{ margin: 0 }}>Formats importables : CSV et XLSX (les formules ne sont jamais exécutées). Chaque ligne conserve sa provenance (fichier, feuille, ligne). Une réimportation met à jour sans créer de doublon.</p>
        {can('import.run') && <label className="btn primary"><Upload /> {busy ? 'Lecture…' : 'Importer un fichier'}<input type="file" hidden accept=".csv,.xlsx" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} /></label>}</div>
      {!list.data?.length ? <Empty>Aucun import.</Empty> : <table className="t" style={{ marginTop: 10 }}><thead><tr><th>Fichier</th><th>Jeu de données</th><th>Statut</th><th className="num">Acceptées</th><th className="num">Rejetées</th><th>Date</th><th>Par</th></tr></thead><tbody>
        {list.data.map((i) => <tr key={i.id} className="click" onClick={() => call('import.get', { id: i.id }).then(setDetail)}><td>{i.data.file_name}</td><td>{i.data.dataset ?? '—'}</td>
          <td><Badge kind={i.data.status === 'importe' ? 'ok' : 'grey'}>{i.data.status === 'importe' ? 'Importé' : 'Brouillon'}</Badge></td>
          <td className="num">{i.data.stats?.accepted ?? '—'}</td><td className="num">{i.data.stats?.rejected ?? '—'}</td><td>{fmtDate(i.data.committed_at ?? i.created_at)}</td><td>{i.data.committed_by ?? i.data.uploaded_by}</td></tr>)}
      </tbody></table>}
      {wiz && <ImportWizard wiz={wiz} setWiz={setWiz} onDone={() => { setWiz(null); list.reload(); }} />}
      {detail && <Drawer title={`Import — ${detail.data.file_name}`} onClose={() => setDetail(null)}>
        <dl className="kv"><dt>Empreinte SHA-256</dt><dd className="mono small">{detail.data.sha256}</dd><dt>Feuille</dt><dd>{detail.data.sheet ?? '—'}</dd>
          {detail.data.stats && Object.entries(detail.data.stats).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v)}</dd></Fragment>)}</dl>
        <h3>Lignes rejetées</h3>
        {!detail.data.rejected?.length ? <p className="muted small">Aucune.</p> : <table className="t"><thead><tr><th>Ligne</th><th>Motifs</th></tr></thead><tbody>{detail.data.rejected.slice(0, 300).map((r: any) => <tr key={r.sourceRow}><td>{r.sourceRow}</td><td>{r.reasons.join(' ; ')}</td></tr>)}</tbody></table>}
      </Drawer>}
    </div>
  );
}

function ImportWizard({ wiz, setWiz, onDone }: { wiz: any; setWiz: (w: any) => void; onDone: () => void }) {
  const { run, busy } = useAction();
  const sheet = wiz.sheets.find((s: any) => s.name === wiz.sheet);
  const step = (method: 'import.analyze' | 'import.commit') => call<any>(method, { id: wiz.id, sheet: wiz.sheet, range: wiz.range, dataset: wiz.dataset, mapping: wiz.mapping });
  const analyze = async () => { const a = await run(() => step('import.analyze')); if (a) setWiz({ ...wiz, analysis: a, mapping: a.mapping }); };
  const commit = async () => { if (await run(() => step('import.commit'), 'Import enregistré.')) onDone(); };
  const a = wiz.analysis;
  return (
    <Modal title="Assistant d'import" size="wide" onClose={onDone} footer={<>
      <button className="btn" onClick={onDone}>Fermer</button>
      <button className="btn" disabled={busy} onClick={analyze}>{a ? 'Réanalyser' : 'Analyser'}</button>
      <button className="btn primary" disabled={busy || !a || !a.counts.accepted} onClick={commit}>Importer {a ? `${a.counts.accepted} ligne(s)` : ''}</button></>}>
      {wiz.warnings.map((w: string) => <div key={w} className="alert warn small" style={{ marginBottom: 6 }}>{w}</div>)}
      <div className="grid4">
        <Field label="Feuille"><Select value={wiz.sheet} options={wiz.sheets.map((s: any) => [s.name, `${s.name} (${s.totalRows} lignes)`])} onChange={(v) => setWiz({ ...wiz, sheet: v, analysis: null, mapping: null })} /></Field>
        <Field label="Jeu de données"><Select value={wiz.dataset} options={wiz.datasets.map((d: any) => [d.key, d.label])} onChange={(v) => setWiz({ ...wiz, dataset: v, analysis: null, mapping: null })} /></Field>
        <Field label="Ligne d'en-tête"><input type="number" min={1} value={wiz.range.headerRow} onChange={(e) => setWiz({ ...wiz, range: { ...wiz.range, headerRow: Math.max(1, Number(e.target.value) || 1) }, analysis: null, mapping: null })} /></Field>
        <Field label="Dernière ligne (vide = fin)"><input type="number" min={1} value={wiz.range.lastRow ?? ''} onChange={(e) => setWiz({ ...wiz, range: { ...wiz.range, lastRow: e.target.value ? Number(e.target.value) : null }, analysis: null })} /></Field>
      </div>
      <h3 style={{ marginTop: 10 }}>Aperçu ({sheet?.totalRows ?? 0} lignes)</h3>
      <div style={{ overflow: 'auto', maxHeight: 180 }}><table className="t small"><tbody>{sheet?.preview.slice(0, 12).map((r: string[], i: number) => <tr key={i} style={i + 1 === wiz.range.headerRow ? { fontWeight: 700 } : undefined}><td className="muted">{i + 1}</td>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
      {a && <>
        <h3 style={{ marginTop: 12 }}>Correspondance des colonnes</h3>
        <div className="grid3">{a.fields.map((fd: any) => <Field key={fd.key} label={`${fd.label}${fd.required ? ' *' : ''}`}>
          <Select value={wiz.mapping?.[fd.key] === null || wiz.mapping?.[fd.key] === undefined ? '' : String(wiz.mapping[fd.key])} allowEmpty="— non mappé —" options={a.headers.map((h: string, i: number) => [String(i), h || `Colonne ${i + 1}`])}
            onChange={(v) => setWiz({ ...wiz, mapping: { ...wiz.mapping, [fd.key]: v === '' ? null : Number(v) } })} /></Field>)}</div>
        <div className="row" style={{ marginTop: 12 }}>
          {[['rows', 'Lignes lues'], ['accepted', 'Acceptées'], ['rejected', 'Rejetées'], ['empty', 'Vides'], ['duplicatesInFile', 'Doublons dans le fichier'], ['created', 'Nouvelles'], ['changed', 'Modifiées'], ['unchanged', 'Inchangées']].map(([k, l]) =>
            <Badge key={k} kind={k === 'rejected' && a.counts[k] ? 'danger' : 'grey'}>{l} : {a.counts[k]}</Badge>)}
        </div>
        {a.rejected.length > 0 && <><h3 style={{ marginTop: 12 }}>Lignes rejetées</h3><div style={{ maxHeight: 160, overflow: 'auto' }}><table className="t small"><thead><tr><th>Ligne</th><th>Motifs</th></tr></thead><tbody>{a.rejected.slice(0, 100).map((r: any) => <tr key={r.sourceRow}><td>{r.sourceRow}</td><td>{r.reasons.join(' ; ')}</td></tr>)}</tbody></table></div></>}
      </>}
    </Modal>
  );
}

// ------------------------------------------------------------------ données et corrections
function DataPanel() {
  const { missionId, can } = useApp();
  const summary = useLoad<any[]>(() => call('records.summary', { missionId }), [missionId]);
  const [ds, setDs] = useState<string>('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const cur = ds || summary.data?.[0]?.dataset || '';
  const rows = useLoad<any>(() => (cur ? call('records.list', { missionId, dataset: cur, offset, limit: 100, q }) : Promise.resolve(null)), [missionId, cur, offset, q]);
  const [rec, setRec] = useState<any | null>(null);
  const [corr, setCorr] = useState({ field: '', value: '', reason: '' });
  const [cancelCorr, setCancelCorr] = useState<any | null>(null);
  const { run } = useAction();
  const open = (id: string) => call('records.get', { id }).then(setRec);
  const cols = rows.data?.rows[0] ? Object.keys(rows.data.rows[0].values).slice(0, 9) : [];
  if (!summary.data?.length) return <div className="card"><Empty>Aucune donnée importée pour cette mission.</Empty></div>;
  return (
    <div className="card">
      <div className="row"><Select value={cur} options={summary.data.map((s) => [s.dataset, `${s.dataset} (${s.n})`])} onChange={(v) => { setDs(v); setOffset(0); }} style={{ maxWidth: 280 }} />
        <input placeholder="Rechercher…" style={{ maxWidth: 260 }} value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} />
        <span className="spacer" /><span className="muted small">{rows.data?.total ?? 0} ligne(s)</span>
        <button className="btn sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 100))}>‹</button>
        <button className="btn sm" disabled={!rows.data || offset + 100 >= rows.data.total} onClick={() => setOffset(offset + 100)}>›</button></div>
      <div style={{ overflow: 'auto', marginTop: 10 }}><table className="t"><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}<th>Source</th></tr></thead><tbody>
        {rows.data?.rows.map((r: any) => <tr key={r.id} className="click" onClick={() => open(r.id)}>{cols.map((c) => <td key={c}>{String(r.values[c] ?? '')}{r.corrected?.includes?.(c) && <Badge kind="warn">corrigé</Badge>}</td>)}<td className="muted small">{r.source?.file} · l. {r.source?.row}</td></tr>)}
      </tbody></table></div>
      {rec && <Drawer title="Enregistrement" onClose={() => setRec(null)}>
        <p className="muted small">Source : {rec.data.source?.file} — feuille {rec.data.source?.sheet ?? '—'} — ligne {rec.data.source?.row}. Les corrections sont enregistrées dans une couche distincte ; la donnée source n'est jamais écrasée.</p>
        <dl className="kv">{Object.entries(rec.values).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v ?? '')}{rec.corrected?.includes?.(k) && <> <Badge kind="warn">corrigé</Badge></>}</dd></Fragment>)}</dl>
        <h3>Corrections</h3>
        {!rec.corrections.length ? <p className="muted small">Aucune.</p> : rec.corrections.map((c: any) => <div key={c.id} className="card flat small" style={{ marginBottom: 6 }}>
          <b>{c.data.field}</b> : {String(c.data.old_value ?? '∅')} → {String(c.data.new_value ?? '∅')} <Badge kind={c.data.status === 'active' ? 'ok' : 'grey'}>{c.data.status}</Badge><br />
          <span className="muted">{c.data.reason} — {c.data.by}, {fmtDate(c.created_at)}</span>
          {c.data.status === 'active' && can('assessment.edit') && <button className="btn ghost sm" onClick={() => setCancelCorr(c)}>Annuler</button>}
        </div>)}
        {can('assessment.edit') && <div className="col" style={{ marginTop: 10 }}>
          <Field label="Champ à corriger"><Select value={corr.field} allowEmpty="—" options={Object.keys(rec.values).map((k) => [k, k])} onChange={(field) => setCorr({ ...corr, field })} /></Field>
          <Field label="Nouvelle valeur"><input value={corr.value} onChange={(e) => setCorr({ ...corr, value: e.target.value })} /></Field>
          <Field label="Justification (obligatoire)"><textarea rows={2} value={corr.reason} onChange={(e) => setCorr({ ...corr, reason: e.target.value })} /></Field>
          <button className="btn primary" disabled={!corr.field} onClick={async () => { if (await run(() => call('corrections.add', { id: rec.id, field: corr.field, value: corr.value, reason: corr.reason }), 'Correction enregistrée.')) { setCorr({ field: '', value: '', reason: '' }); open(rec.id); rows.reload(); } }}>Enregistrer la correction</button>
        </div>}
      </Drawer>}
      {cancelCorr && rec && <Prompt title="Annuler la correction" label="Motif de l'annulation" hint="5 caractères minimum" minLength={5} submitLabel="Annuler la correction"
        onClose={() => setCancelCorr(null)}
        onSubmit={async (reason) => { if (await run(() => call('corrections.cancel', { id: cancelCorr.id, reason, version: cancelCorr.version }), 'Correction annulée.')) { setCancelCorr(null); open(rec.id); } }} />}
    </div>
  );
}
