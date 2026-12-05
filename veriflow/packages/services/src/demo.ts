// Données de démonstration ENTIÈREMENT FICTIVES, clairement identifiées et supprimables d'un clic.
// Elles passent par le vrai circuit (import → règles → triage → constats → plan d'action) pour illustrer l'outil.
import { z } from 'zod';
import { fail, method, type Ctx, type MethodDef, type Session, type Veriflow } from './service';
import { zId } from './schemas';
import { ENTITY_TABLES } from './migrations';

export const DEMO_NAME = 'DÉMO — Association Horizon (fictive)';

function csv(rows: (string | number)[][]) { return rows.map((r) => r.map((x) => (typeof x === 'string' && /[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : String(x))).join(';')).join('\n'); }

export function demoOperationsCsv(): string {
  const H = ['ref', 'date', 'amount', 'currency', 'description', 'category', 'third_party', 'beneficiary_account', 'invoice_no', 'supporting_doc', 'voucher', 'approved_by', 'prepared_by', 'paid_by', 'project', 'funder', 'budget_line', 'attendance_list', 'id_document', 'mission_order', 'transport_proof', 'payment_method'];
  const rows: (string | number)[][] = [H];
  const sup = ['Fournisseur Fictif Alpha', 'Fournisseur Fictif Beta', 'Imprimerie Fictive Gamma', 'Transport Fictif Delta'];
  let n = 1;
  const add = (o: Partial<Record<string, string | number>>) => rows.push(H.map((h) => o[h] ?? ''));
  for (let i = 0; i < 40; i++) {
    const d = `2026-${String(1 + (i % 9)).padStart(2, '0')}-${String(5 + (i % 20)).padStart(2, '0')}`;
    add({ ref: `PJ-${String(n++).padStart(4, '0')}`, date: d, amount: 120 + i * 37.5, currency: 'USD', description: `Achat de fournitures de bureau (fictif) n° ${i + 1}`, category: 'fourniture', third_party: sup[i % 4], invoice_no: `F-${1000 + i}`, supporting_doc: 'oui', voucher: 'oui', approved_by: 'Directeur fictif', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-01', payment_method: 'virement' });
  }
  // Situations à investiguer (fictives) :
  add({ ref: 'PJ-0901', date: '2026-03-10', amount: 2450, currency: 'USD', description: 'Location de salle (fictif)', category: 'location', third_party: 'Hôtel Fictif Epsilon', invoice_no: 'F-2001', supporting_doc: 'oui', voucher: 'oui', approved_by: 'Directeur fictif', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-02', payment_method: 'virement' });
  add({ ref: 'PJ-0902', date: '2026-03-11', amount: 2450, currency: 'USD', description: 'Location de salle (fictif)', category: 'location', third_party: 'Hôtel Fictif Epsilon', invoice_no: 'F-2001', supporting_doc: 'oui', voucher: 'oui', approved_by: 'Directeur fictif', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-02', payment_method: 'virement' });
  for (let i = 0; i < 4; i++) add({ ref: `PJ-095${i}`, date: `2026-05-1${i}`, amount: 380 + i * 55, currency: 'USD', description: 'Perdiems atelier (fictif)', category: 'perdiem', third_party: `Participant fictif ${i + 1}`, supporting_doc: i % 2 ? 'oui' : 'non', voucher: i === 0 ? 'non' : 'oui', approved_by: i === 3 ? '' : 'Directeur fictif', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-03', attendance_list: i === 1 ? 'non' : 'oui', id_document: i === 2 ? 'non' : 'oui', payment_method: 'especes' });
  for (let i = 0; i < 3; i++) add({ ref: `PJ-097${i}`, date: `2026-06-0${2 + i}`, amount: 950, currency: 'USD', description: 'Équipement informatique (fictif)', category: 'equipement', third_party: 'Fournisseur Fictif Beta', invoice_no: `F-30${i}`, supporting_doc: 'oui', voucher: 'oui', approved_by: 'Comptable fictif', prepared_by: 'Comptable fictif', paid_by: 'Comptable fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-01', payment_method: 'virement' });
  add({ ref: 'PJ-0990', date: '2026-07-04', amount: 10000, currency: 'USD', description: 'Prestation de consultance (fictif)', category: 'prestation', third_party: 'Cabinet Fictif Zeta', supporting_doc: 'non', voucher: 'non', approved_by: '', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-INCONNU', funder: 'Bailleur Fictif', budget_line: 'BL-09', payment_method: 'especes' });
  add({ ref: 'PJ-0991', date: '2026-08-15', amount: 640, currency: 'USD', description: 'Billet d\'avion mission (fictif)', category: 'voyage', third_party: 'Agence Fictive Eta', invoice_no: 'F-4001', supporting_doc: 'oui', voucher: 'oui', approved_by: 'Directeur fictif', prepared_by: 'Comptable fictif', paid_by: 'Caissier fictif', project: 'PRJ-DEMO-1', funder: 'Bailleur Fictif', budget_line: 'BL-04', mission_order: 'non', transport_proof: 'non', payment_method: 'virement' });
  return csv(rows);
}

export function demoBudgetCsv(): string {
  return csv([['budget_line', 'label', 'project', 'funder', 'amount', 'period_start', 'period_end'],
    ['BL-01', 'Fournitures et équipements', 'PRJ-DEMO-1', 'Bailleur Fictif', 30000, '2026-01-01', '2026-09-30'],
    ['BL-02', 'Locations', 'PRJ-DEMO-1', 'Bailleur Fictif', 4000, '2026-01-01', '2026-09-30'],
    ['BL-03', 'Ateliers', 'PRJ-DEMO-1', 'Bailleur Fictif', 1500, '2026-01-01', '2026-09-30'],
    ['BL-04', 'Voyages', 'PRJ-DEMO-1', 'Bailleur Fictif', 3000, '2026-01-01', '2026-09-30']]);
}

export async function createDemo(svc: Veriflow, s: Session) {
  const call = <T = any>(m: string, p: unknown) => svc.invoke<T>(m, p, s);
  const org = await call('org.create', { data: { name: DEMO_NAME, acronym: 'DÉMO', type: 'asbl_ong', profile: 'asbl', country: 'RD Congo', city: 'Ville fictive', framework: 'SYCEBNL', framework_confirmed: false, currency: 'USD', is_demo: true, governance: 'Conseil d\'administration fictif', main_contacts: 'Contacts fictifs — aucune personne réelle' } });
  await call('projects.create', { orgId: org.id, data: { code: 'PRJ-DEMO-1', name: 'Projet fictif d\'appui communautaire', funder: 'Bailleur Fictif', start: '2026-01-01', end: '2026-09-30', budget: 38500, currency: 'USD' } });
  const mission = await call('mission.create', { orgId: org.id, data: { reference: 'DEMO-2026-01', title: 'Revue du contrôle interne — démonstration (données fictives)', type: 'audit_projet', period_start: '2026-01-01', period_end: '2026-09-30', currency: 'USD', materiality: 5000,
    objectives: 'Illustrer le fonctionnement de Veriflow sur des données fictives.', scope: 'Dépenses du projet fictif PRJ-DEMO-1.', methodology: 'Analyse de données, inspection documentaire, entretiens (simulés).',
    limitations: ['Données entièrement fictives : aucune conclusion ne porte sur une entité réelle.'], documents_requested: ['Grand livre', 'Budget', 'Contrats fournisseurs'], documents_received: ['Grand livre', 'Budget'] } });
  await call('mission.setStatus', { missionId: mission.id, status: 'en_cours' });
  await call('settings.set', { orgId: org.id, key: 'rule_params', value: { allowedProjects: ['PRJ-DEMO-1'], allowedFunders: ['Bailleur Fictif'] } });
  for (const [name, content, dataset] of [['operations_demo.csv', demoOperationsCsv(), 'operations'], ['budget_demo.csv', demoBudgetCsv(), 'budget']] as const) {
    const prev = await call('import.preview', { missionId: mission.id, fileName: name, contentBase64: Buffer.from(content, 'utf8').toString('base64') });
    await call('import.commit', { id: prev.id, sheet: prev.sheets[0].name, dataset });
  }
  const run = await call('rules.run', { missionId: mission.id });
  const anomalies: any[] = await call('anomaly.list', { missionId: mission.id });
  const pick = (code: string) => anomalies.filter((a) => a.rule_code === code);
  const confirm = async (a: any) => {
    const x = await call('anomaly.setStatus', { id: a.id, status: 'en_verification' });
    return call('anomaly.setStatus', { id: a.id, status: 'confirmee', justification: 'Confirmé après examen des pièces (démonstration fictive).', version: x.version });
  };
  const findings: any[] = [];
  const nojust = pick('T06');
  if (nojust.length) {
    for (const a of nojust) await confirm(a);
    findings.push(await call('anomaly.toFinding', { missionId: mission.id, ids: nojust.map((a) => a.id), section: 'I', title: 'Dépenses non justifiées (données fictives)' }));
  }
  const dup = pick('T01').concat(pick('T02'));
  if (dup.length) {
    for (const a of dup) await confirm(a);
    findings.push(await call('anomaly.toFinding', { missionId: mission.id, ids: dup.map((a) => a.id), section: 'II', title: 'Paiements potentiellement en double non détectés (données fictives)' }));
  }
  for (const f of findings) {
    await call('finding.update', { id: f.id, data: { process: 'Achats et paiements', criteria: 'Manuel de procédures fictif : toute dépense est appuyée par une pièce probante.',
      causes: ['Archivage défaillant des pièces justificatives (exemple fictif).'], risks: ['Dépenses non éligibles ou non réelles non détectées.'],
      consequences: ['Dépenses potentiellement considérées comme inéligibles.'], recommendations: [{ text: 'Rédiger ici la recommandation de l\'auditeur (exemple fictif).', priority: 'haute' }] } });
    await call('action.create', { missionId: mission.id, findingId: f.id, data: { action: 'Plan d\'action fictif à compléter par le management.', owner: 'Responsable fictif', due_date: '2026-12-31', priority: 'haute' } });
  }
  return { orgId: org.id, missionId: mission.id, rules: run, findings: findings.length };
}

/** Purge complète et définitive d'une organisation de démonstration (et uniquement de démonstration). */
export function purgeDemo(c: Ctx, orgId: string) {
  const org = c.repo.get('organizations', orgId, { includeDeleted: true });
  if (!org || !org.data.is_demo) fail('invalid', 'Seule une organisation de démonstration peut être purgée ici.');
  c.tx(() => {
    for (const a of c.repo.list('attachments', { org_id: orgId }, { includeDeleted: true })) c.svc.store.remove(a.id);
    for (const t of ENTITY_TABLES) c.svc.db.prepare(`DELETE FROM ${t} WHERE org_id = ?`).run(orgId);
    c.svc.db.prepare('DELETE FROM change_log WHERE org_id = ?').run(orgId);
    c.svc.db.prepare('DELETE FROM sync_conflicts WHERE org_id = ?').run(orgId);
    c.svc.db.prepare('DELETE FROM sync_state WHERE org_id = ?').run(orgId);
  });
}

export const demoMethods: Record<string, MethodDef<any>> = {
  'demo.create': method({ input: z.object({}).strict(), scope: 'none', mutates: true, async: true, run: (c) => {
    const exists = c.svc.db.prepare("SELECT id FROM organizations WHERE json_extract(data,'$.is_demo') = 1 AND deleted_at IS NULL").get();
    if (exists) fail('conflict', 'Une organisation de démonstration existe déjà.');
    return createDemo(c.svc, c.s);
  } }),
  'demo.delete': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.manage', mutates: true, run: (c, p) => { purgeDemo(c, p.orgId); return { id: p.orgId }; } }),
};
