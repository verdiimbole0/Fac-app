import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ACCOUNTING_FRAMEWORKS, ORG_TYPES, ROLES, type Role } from '@veriflow/core-browser';
import { call } from '../api';
import { useApp } from '../app';
import { Badge, Confirm, Empty, Field, Modal, Money, NeedContext, Select, Tabs, fmtDate, useAction, useLoad } from '../ui';

const ORG_FIELDS = ['name', 'acronym', 'type', 'profile', 'legal_form', 'registration_no', 'tax_id', 'country', 'city', 'address', 'sector', 'framework', 'framework_confirmed', 'currency', 'fiscal_year_start', 'size', 'staff_count', 'governance', 'main_contacts'] as const;

export function OrganizationsPage({ onNew }: { onNew: () => void }) {
  const { org, orgId } = useApp();
  const [tab, setTab] = useState<'id' | 'members' | 'projects' | 'funders'>('id');
  return (
    <>
      <div className="page-head"><div><h1>Organisations</h1><p className="muted">Fiche d'identité, membres et rôles, projets et bailleurs.</p></div>
        <button className="btn primary" onClick={onNew}><Plus /> Nouvelle organisation</button></div>
      {!orgId || !org ? <NeedContext what="org" /> : <>
        <Tabs value={tab} onChange={setTab} items={[['id', 'Identité'], ['members', 'Membres et rôles'], ['projects', 'Projets'], ['funders', 'Bailleurs']]} />
        {tab === 'id' && <OrgForm key={org.id + org.version} />}
        {tab === 'members' && <Members />}
        {tab === 'projects' && <SimpleCrud table="projects" cols={[['code', 'Code'], ['name', 'Intitulé'], ['funder', 'Bailleur'], ['budget', 'Budget']]} fields={[['code', 'Code *'], ['name', 'Intitulé *'], ['funder', 'Bailleur'], ['agreement_ref', 'Réf. convention'], ['start', 'Début', 'date'], ['end', 'Fin', 'date'], ['budget', 'Budget', 'number'], ['currency', 'Devise'], ['eligibility_rules', 'Règles d\'éligibilité', 'textarea'], ['notes', 'Notes', 'textarea']]} />}
        {tab === 'funders' && <SimpleCrud table="funders" cols={[['name', 'Nom'], ['country', 'Pays'], ['requirements', 'Exigences']]} fields={[['name', 'Nom *'], ['country', 'Pays'], ['requirements', 'Exigences spécifiques', 'textarea'], ['contacts', 'Contacts', 'textarea']]} />}
      </>}
    </>
  );
}

function OrgForm() {
  const { org, can, refreshMe, setOrgId } = useApp();
  const [f, setF] = useState<any>(() => Object.fromEntries(ORG_FIELDS.map((k) => [k, org[k] ?? ''])));
  const [del, setDel] = useState(false);
  const { run, busy } = useAction();
  const ro = !can('org.manage');
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const save = async () => {
    const data = { ...f, staff_count: f.staff_count === '' || f.staff_count === null ? null : Number(f.staff_count) };
    if (await run(() => call('org.update', { orgId: org.id, version: org.version, data }), 'Organisation enregistrée.')) await refreshMe();
  };
  return (
    <div className="card">
      {org.is_demo && <div className="alert warn" style={{ marginBottom: 12 }}><b>Organisation de démonstration</b> — toutes les données sont fictives.</div>}
      <fieldset disabled={ro} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="grid3">
          <Field label="Nom *" className="span2"><input value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Sigle"><input value={f.acronym} onChange={(e) => set('acronym', e.target.value)} /></Field>
          <Field label="Type"><Select value={f.type} options={ORG_TYPES} onChange={(v) => set('type', v)} /></Field>
          <Field label="Profil de contrôle"><Select value={f.profile} options={{ asbl: 'ASBL / ONG / projet', entreprise: 'Entreprise' }} onChange={(v) => set('profile', v)} /></Field>
          <Field label="Forme juridique"><input value={f.legal_form} onChange={(e) => set('legal_form', e.target.value)} /></Field>
          <Field label="N° d'enregistrement"><input value={f.registration_no} onChange={(e) => set('registration_no', e.target.value)} /></Field>
          <Field label="Identifiant fiscal"><input value={f.tax_id} onChange={(e) => set('tax_id', e.target.value)} /></Field>
          <Field label="Secteur"><input value={f.sector} onChange={(e) => set('sector', e.target.value)} /></Field>
          <Field label="Pays"><input value={f.country} onChange={(e) => set('country', e.target.value)} /></Field>
          <Field label="Ville"><input value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label="Adresse"><input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="Référentiel comptable"><Select value={f.framework} options={ACCOUNTING_FRAMEWORKS} onChange={(v) => { set('framework', v); set('framework_confirmed', false); }} /></Field>
          <Field label="Devise"><input maxLength={3} value={f.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
          <Field label="Début d'exercice (MM-JJ)"><input value={f.fiscal_year_start} onChange={(e) => set('fiscal_year_start', e.target.value)} /></Field>
          <label className="check span3"><input type="checkbox" checked={!!f.framework_confirmed} onChange={(e) => set('framework_confirmed', e.target.checked)} /> Référentiel confirmé</label>
          <Field label="Taille"><input value={f.size} onChange={(e) => set('size', e.target.value)} /></Field>
          <Field label="Effectif"><input type="number" min={0} value={f.staff_count ?? ''} onChange={(e) => set('staff_count', e.target.value)} /></Field>
          <div />
          <Field label="Gouvernance" className="span3"><textarea rows={2} value={f.governance} onChange={(e) => set('governance', e.target.value)} /></Field>
          <Field label="Contacts principaux" className="span3"><textarea rows={2} value={f.main_contacts} onChange={(e) => set('main_contacts', e.target.value)} /></Field>
        </div>
      </fieldset>
      {!ro && <div className="row end" style={{ marginTop: 14 }}>
        <button className="btn danger" onClick={() => setDel(true)}><Trash2 /> Supprimer</button>
        <button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button>
      </div>}
      {del && <Confirm title="Supprimer l'organisation" danger withPassword confirmLabel="Supprimer" message={<>L'organisation <b>{org.name}</b> sera placée dans la corbeille (restaurable). Confirmez avec votre mot de passe.</>}
        onClose={() => setDel(false)} onConfirm={async (password) => { if (await run(() => call('org.delete', { orgId: org.id, password }), 'Organisation placée dans la corbeille.')) { setOrgId(null); await refreshMe(); } }} />}
    </div>
  );
}

function Members() {
  const { orgId, can } = useApp();
  const l = useLoad<any[]>(() => call('members.list', { orgId }), [orgId]);
  const [add, setAdd] = useState({ username: '', role: 'auditeur' as Role });
  const { run } = useAction();
  const manage = can('members.manage');
  return (
    <div className="card">
      <p className="muted small">Les permissions sont appliquées par le moteur de l'application (pas seulement par l'interface). Un utilisateur ne voit que les organisations dont il est membre.</p>
      <table className="t"><thead><tr><th>Utilisateur</th><th>Identifiant</th><th>Rôle</th><th /></tr></thead><tbody>
        {l.data?.map((m) => <tr key={m.id}><td>{m.user?.display_name ?? '—'}</td><td className="mono">{m.user?.username ?? m.user_id}</td>
          <td>{manage ? <Select value={m.role} options={ROLES} onChange={async (role) => { if (await run(() => call('members.setRole', { id: m.id, role, version: m.version }), 'Rôle modifié.')) l.reload(); }} /> : ROLES[m.role as Role]}</td>
          <td className="num">{manage && <button className="btn ghost sm" aria-label="Retirer" onClick={async () => { if (await run(() => call('members.remove', { id: m.id }), 'Membre retiré.')) l.reload(); }}><Trash2 /></button>}</td></tr>)}
      </tbody></table>
      {manage && <div className="row" style={{ marginTop: 12 }}>
        <input placeholder="Identifiant de l'utilisateur" style={{ maxWidth: 240 }} value={add.username} onChange={(e) => setAdd({ ...add, username: e.target.value })} />
        <Select value={add.role} options={ROLES} onChange={(role) => setAdd({ ...add, role })} style={{ maxWidth: 240 }} />
        <button className="btn" onClick={async () => { if (await run(() => call('members.add', { orgId, ...add }), 'Membre ajouté.')) { setAdd({ ...add, username: '' }); l.reload(); } }}><Plus /> Ajouter</button>
      </div>}
    </div>
  );
}

type FieldSpec = [string, string, ('date' | 'number' | 'textarea')?];
function SimpleCrud({ table, cols, fields }: { table: 'projects' | 'funders'; cols: [string, string][]; fields: FieldSpec[] }) {
  const { orgId, can } = useApp();
  const l = useLoad<any[]>(() => call(`${table}.list`, { orgId }), [orgId, table]);
  const [edit, setEdit] = useState<any | null>(null);
  const [del, setDel] = useState<any | null>(null);
  const { run, busy } = useAction();
  const manage = can('org.manage');
  useEffect(() => setEdit(null), [table]);
  const save = async () => {
    const data: Record<string, unknown> = {};
    for (const [k, , type] of fields) { const v = edit.data[k]; data[k] = type === 'number' ? (v === '' || v === null || v === undefined ? null : Number(v)) : type === 'date' ? (v || null) : (v ?? ''); }
    if (table === 'projects' && !data.currency) data.currency = 'USD';
    const ok = await run(() => (edit.id ? call(`${table}.update`, { id: edit.id, version: edit.version, data }) : call(`${table}.create`, { orgId, data })), 'Enregistré.');
    if (ok) { setEdit(null); l.reload(); }
  };
  return (
    <div className="card">
      {manage && <div className="row end" style={{ marginBottom: 10 }}><button className="btn" onClick={() => setEdit({ data: {} })}><Plus /> Ajouter</button></div>}
      {!l.data?.length ? <Empty>Aucun élément.</Empty> : <table className="t"><thead><tr>{cols.map(([k, lab]) => <th key={k}>{lab}</th>)}<th /></tr></thead><tbody>
        {l.data.map((e) => <tr key={e.id} className="click" onClick={() => manage && setEdit(e)}>{cols.map(([k]) => <td key={k}>{k === 'budget' ? <Money v={e.data.budget} ccy={e.data.currency} /> : String(e.data[k] ?? '').slice(0, 120)}</td>)}
          <td className="num">{manage && <button className="btn ghost sm" aria-label="Supprimer" onClick={(ev) => { ev.stopPropagation(); setDel(e); }}><Trash2 /></button>}</td></tr>)}
      </tbody></table>}
      {edit && <Modal title={edit.id ? 'Modifier' : 'Ajouter'} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Annuler</button><button className="btn primary" disabled={busy} onClick={save}>Enregistrer</button></>}>
        <div className="grid2">{fields.map(([k, lab, type]) => <Field key={k} label={lab} className={type === 'textarea' ? 'span2' : ''}>
          {type === 'textarea' ? <textarea rows={3} value={edit.data[k] ?? ''} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, [k]: e.target.value } })} />
            : <input type={type ?? 'text'} value={edit.data[k] ?? ''} onChange={(e) => setEdit({ ...edit, data: { ...edit.data, [k]: e.target.value } })} />}
        </Field>)}</div>
        {edit.updated_at && <p className="muted small">Dernière modification : {fmtDate(edit.updated_at)} · version {edit.version}</p>}
      </Modal>}
      {del && <Confirm title="Supprimer" danger message="L'élément sera placé dans la corbeille (restaurable)." onClose={() => setDel(null)} onConfirm={async () => { if (await run(() => call(`${table}.delete`, { id: del.id, version: del.version }), 'Placé dans la corbeille.')) l.reload(); }} />}
      {!manage && <p className="muted small"><Badge kind="grey">Lecture seule</Badge></p>}
    </div>
  );
}
