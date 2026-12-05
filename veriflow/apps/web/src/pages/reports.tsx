import { useEffect, useState } from 'react';
import { Download, FileText, FileUp, ExternalLink } from 'lucide-react';
import { call, fileToBase64, host, isDesktop, saveFile } from '../api';
import { useApp } from '../app';
import { Badge, Empty, Field, ListInput, NeedContext, Select, Tabs, fmtDate, useAction, useLoad } from '../ui';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function ReportsPage() {
  const { orgId, missionId } = useApp();
  const [tab, setTab] = useState<'generate' | 'template'>('generate');
  if (!orgId) return <NeedContext what="org" />;
  return (
    <>
      <div className="page-head"><div><h1>Rapports</h1><p className="muted">Mémorandum Word conforme au modèle de référence. Les modèles importés ne sont jamais modifiés : une copie est produite.</p></div></div>
      <Tabs value={tab} onChange={setTab} items={[['generate', 'Générer le mémorandum'], ['template', 'Modèle et mise en page']]} />
      {tab === 'generate' ? (missionId ? <Generate /> : <NeedContext what="mission" />) : <TemplateSettings />}
    </>
  );
}

function Generate() {
  const { orgId, missionId, can } = useApp();
  const tpl = useLoad<any>(() => call('template.get', { orgId }), [orgId]);
  const reports = useLoad<any[]>(() => call('report.list', { missionId }), [missionId]);
  const [templateId, setTemplateId] = useState('');
  const [last, setLast] = useState<any | null>(null);
  const { run, busy } = useAction();
  const generate = async () => {
    const r = await run<any>(() => call('report.generate', { missionId, templateId: templateId || null }), 'Mémorandum généré.');
    if (r) { setLast(r); reports.reload(); }
  };
  const download = async (id: string) => { const r = await run<any>(() => call('report.download', { id })); if (r) await saveFile(r.file_name, r.contentBase64, DOCX); return r; };
  const openWord = async (id: string) => { const r = await run<any>(() => call('report.download', { id })); if (r) await run(() => host('file.openWord', { fileName: r.file_name, contentBase64: r.contentBase64 })); };
  return (
    <div className="card">
      <div className="row">
        <Field label="Modèle"><Select value={templateId} allowEmpty="Veriflow — Mémorandum (modèle de référence)" options={(tpl.data?.imported ?? []).map((t: any) => [t.id, `${t.data.name} (importé)`])} onChange={setTemplateId} style={{ minWidth: 320 }} /></Field>
        <span className="spacer" />
        {can('report.generate') && <button className="btn primary" disabled={busy} onClick={generate}><FileText /> {busy ? 'Génération…' : 'Générer'}</button>}
      </div>
      {last && <div className="alert ok" style={{ marginTop: 12 }}>
        <b>{last.file_name}</b> généré.
        {last.warnings.map((w: string) => <div key={w} className="small">⚠ {w}</div>)}
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn sm" onClick={() => download(last.id)}><Download /> Exporter en DOCX</button>
          {isDesktop && <button className="btn sm" onClick={() => openWord(last.id)}><ExternalLink /> Ouvrir dans Word</button>}
        </div>
      </div>}
      <h3 style={{ marginTop: 16 }}>Historique des mémorandums</h3>
      {!reports.data?.length ? <Empty>Aucun mémorandum généré.</Empty> : <table className="t"><thead><tr><th>Fichier</th><th>Généré le</th><th>Par</th><th>Constats</th><th>Alertes</th><th /></tr></thead><tbody>
        {reports.data.map((r) => <tr key={r.id}><td>{r.data.file_name}</td><td>{fmtDate(r.created_at)}</td><td>{r.data.generated_by}</td><td>{r.data.findings_count}</td>
          <td>{r.data.warnings?.length ? <Badge kind="warn">{r.data.warnings.length}</Badge> : <Badge kind="ok">0</Badge>}</td>
          <td className="num"><button className="btn ghost sm" onClick={() => download(r.id)}><Download /> DOCX</button>{isDesktop && <button className="btn ghost sm" onClick={() => openWord(r.id)}><ExternalLink /> Word</button>}</td></tr>)}
      </tbody></table>}
      {!isDesktop && <p className="muted small" style={{ marginTop: 8 }}>« Ouvrir dans Word » est disponible dans l'application de bureau ; en ligne, exportez le DOCX puis ouvrez-le dans Word.</p>}
    </div>
  );
}

const TEXT_FIELDS: [string, string, boolean?][] = [
  ['firmName', 'Cabinet / auditeur'], ['headerText', 'En-tête'], ['title', 'Titre'], ['coverSubtitle', 'Sous-titre de couverture'], ['confidentialityNotice', 'Mention de confidentialité'],
  ['provisionalNotice', 'Mention « provisoire »', true], ['recipient', 'Destinataire'], ['subject', 'Objet'], ['place', 'Lieu'], ['salutation', 'Formule d\'appel'], ['transmissionText', 'Texte de transmission', true],
  ['validatingAuthority', 'Autorité de validation'], ['footerText', 'Pied de page'], ['sectionITitle', 'Titre section I'], ['sectionIITitle', 'Titre section II'], ['findingsTitle', 'Titre des constats'], ['nonCumulativeNote', 'Note de non-cumul', true],
];

function TemplateSettings() {
  const { orgId, can } = useApp();
  const tpl = useLoad<any>(() => call('template.get', { orgId }), [orgId]);
  const [s, setS] = useState<any | null>(null);
  const [imp, setImp] = useState({ name: '', file: null as File | null });
  const { run, busy } = useAction();
  useEffect(() => { if (tpl.data) setS({ ...tpl.data.settings }); }, [tpl.data]);
  if (!s || !tpl.data) return <div className="card"><p className="muted">Chargement…</p></div>;
  const ro = !can('templates.manage');
  const set = (k: string, v: unknown) => setS((x: any) => ({ ...x, [k]: v }));
  const sections: Record<string, string> = tpl.data.sections;
  return (
    <>
      <div className="card">
        <fieldset disabled={ro} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="grid2">{TEXT_FIELDS.map(([k, l, long]) => <Field key={k} label={l} className={long ? 'span2' : ''}>{long ? <textarea rows={3} value={s[k] ?? ''} onChange={(e) => set(k, e.target.value)} /> : <input value={s[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}</Field>)}
            <Field label="Date de la lettre" hint="vide = date de génération"><input type="date" value={s.letterDate ?? ''} onChange={(e) => set('letterDate', e.target.value || null)} /></Field>
            <Field label="Signataires" hint="un par ligne"><ListInput value={s.signatories ?? []} onChange={(v) => set('signatories', v)} rows={2} /></Field>
            <Field label="Logo (PNG/JPEG, 1 Mo max.)"><input type="file" accept="image/png,image/jpeg" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set('logoPng', await fileToBase64(f)); }} /></Field>
            <div className="col">{s.logoPng ? <><img alt="Logo" src={`data:image/png;base64,${s.logoPng}`} style={{ maxHeight: 50, maxWidth: 200 }} /><button type="button" className="btn sm" onClick={() => set('logoPng', null)}>Retirer le logo</button></> : <span className="muted small">Aucun logo.</span>}</div>
            {Object.keys(s.colors ?? {}).map((k) => <Field key={k} label={`Couleur — ${k}`}><input type="color" value={`#${String(s.colors[k]).replace('#', '')}`} onChange={(e) => set('colors', { ...s.colors, [k]: e.target.value.replace('#', '').toUpperCase() })} /></Field>)}
            <label className="check"><input type="checkbox" checked={!!s.showManagementComment} onChange={(e) => set('showManagementComment', e.target.checked)} /> Afficher le commentaire du management</label>
            <label className="check"><input type="checkbox" checked={!!s.backCover} onChange={(e) => set('backCover', e.target.checked)} /> Quatrième de couverture</label>
          </div>
          <h3 style={{ marginTop: 14 }}>Sections optionnelles</h3>
          <div className="grid2">{Object.entries(sections).map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={s.sections.includes(k)} onChange={(e) => set('sections', e.target.checked ? [...s.sections, k] : s.sections.filter((x: string) => x !== k))} /> {l}</label>)}</div>
        </fieldset>
        {!ro && <div className="row end" style={{ marginTop: 14 }}>
          <button className="btn primary" disabled={busy} onClick={async () => { if (await run(() => call('template.save', { orgId, settings: s, version: tpl.data.version ?? undefined }), 'Modèle enregistré.')) tpl.reload(); }}>Enregistrer le modèle</button></div>}
      </div>
      <div className="card">
        <h3>Modèles Word importés</h3>
        <p className="muted small">Le fichier original est conservé à l'identique (empreinte SHA-256) et n'est jamais modifié ; VERIFLOW produit une copie complétée.</p>
        {!tpl.data.imported.length ? <p className="muted small">Aucun.</p> : <table className="t small"><tbody>{tpl.data.imported.map((t: any) => <tr key={t.id}><td>{t.data.name}</td><td>{t.data.file_name}</td><td className="mono">{t.data.sha256.slice(0, 16)}…</td><td>{fmtDate(t.created_at)}</td></tr>)}</tbody></table>}
        {!ro && <div className="row" style={{ marginTop: 10 }}>
          <input placeholder="Nom du modèle" style={{ maxWidth: 240 }} value={imp.name} onChange={(e) => setImp({ ...imp, name: e.target.value })} />
          <input type="file" accept=".docx" onChange={(e) => setImp({ ...imp, file: e.target.files?.[0] ?? null })} style={{ maxWidth: 280 }} />
          <button className="btn" disabled={!imp.file || !imp.name.trim() || busy} onClick={async () => { if (await run(async () => call('template.importDocx', { orgId, name: imp.name, fileName: imp.file!.name, contentBase64: await fileToBase64(imp.file!) }), 'Modèle importé.')) { setImp({ name: '', file: null }); tpl.reload(); } }}><FileUp /> Importer</button>
        </div>}
      </div>
    </>
  );
}
