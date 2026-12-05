// Constats, impacts (sans double comptage), plans d'action, pièces jointes, modèles Word, mémorandums, tableaux de bord.
import { z } from 'zod';
import {
  ACTION_STATUSES, ACTION_TRANSITIONS, checkFile, controlsForProfile, MANAGEMENT_ACTION_FIELDS, MANAGEMENT_FINDING_FIELDS, ORG_TYPES, PRIORITIES,
  RATINGS, SEVERITIES, summarizeImpacts, TEST_TYPES, type ActionStatus, type FindingImpact,
} from '@veriflow/core';
import { buildMemo, imageSize, normalizeTemplate, OPTIONAL_SECTIONS, type MemoFinding, type MemoInput, type MemoOperation } from '@veriflow/reporting';
import { fail, method, type Ctx, type MethodDef } from '../service';
import { zActionData, zBase64, zFileName, zFindingData, zId, zText, zVersion, type FindingData } from '../schemas';
import { patchOf } from '../schemas';
import { effectiveRecords, missionOf, orgOf } from './work';
import { sha256 } from '../crypto';
import { docxText } from '../tabular';
import type { Entity } from '../repo';

const FINDING_FLOW: Record<string, string[]> = {
  brouillon: ['en_revue'], en_revue: ['valide', 'brouillon'], valide: ['communique', 'en_revue'], communique: ['clos', 'en_revue'], clos: [],
};
const LOCKED = ['valide', 'communique', 'clos'];

function assertOpen(c: Ctx) {
  const m = missionOf(c);
  if (['finalisee', 'archivee'].includes(m.data.status)) fail('invalid', 'Mission finalisée ou archivée : modification impossible.');
  return m;
}

function recordAmount(v: Record<string, any>): number { const x = Number(v.amount_converted ?? v.amount ?? 0); return Number.isFinite(x) ? x : 0; }

export function impactInputs(c: Ctx, missionId: string): { findings: Entity<FindingData>[]; impacts: FindingImpact[]; recs: Map<string, ReturnType<typeof effectiveRecords>[number]> } {
  const findings = c.repo.list<FindingData>('findings', { mission_id: missionId });
  const recs = new Map(effectiveRecords(c, missionId).map((r) => [r.id, r]));
  const impacts = findings.map((f) => ({
    id: f.id, number: f.data.number, section: f.data.section, impact_amount: f.data.impact_amount, impact_status: f.data.impact_status,
    operations: f.data.record_ids.filter((id) => recs.has(id)).map((id) => ({ op_uid: id, amount: recordAmount(recs.get(id)!.values) })),
  }));
  return { findings, impacts, recs };
}

const zFindingPatch = patchOf(zFindingData.omit({ status: true, reviewer: true, reviewed_at: true }));

const OWNER_TYPES = ['org', 'mission', 'finding', 'action', 'assessment', 'anomaly', 'record', 'sample'] as const;

async function generateReport(c: Ctx, p: { templateId: string | null; overrides: Record<string, unknown> }) {
  const m = missionOf(c); const org = orgOf(c);
  const { findings, impacts, recs } = impactInputs(c, m.id);
  if (!findings.length) fail('invalid', 'Aucun constat dans la mission : rien à présenter dans le mémorandum.');
  const ordered = [...findings].sort((a, b) => (a.data.section === b.data.section ? (a.data.number ?? 1e9) - (b.data.number ?? 1e9) : a.data.section === 'I' ? -1 : 1));
  const numberOf = new Map(ordered.map((f, i) => [f.id, i + 1]));
  const actions = c.repo.list('action_plans', { mission_id: m.id });
  const toOp = (id: string): MemoOperation => {
    const r = recs.get(id)!; const v = r.values;
    return { op_uid: id, ref: String(v.ref ?? v.invoice_no ?? ''), date: v.date ?? null, third_party: String(v.third_party ?? v.employee_name ?? ''), description: String(v.description ?? ''), amount: v.amount_converted ?? v.amount ?? null,
      source: [r.data.source?.file, r.data.source?.sheet, r.data.source?.row ? `ligne ${r.data.source.row}` : ''].filter(Boolean).join(' / ') };
  };
  const memoFindings: MemoFinding[] = ordered.map((f) => {
    const act = actions.find((a) => a.finding_id === f.id);
    const ops = f.data.record_ids.filter((id) => recs.has(id)).map(toOp);
    return {
      id: f.id, number: numberOf.get(f.id)!, section: f.data.section, title: f.data.title, category: f.data.category, process: f.data.process,
      operations_count: ops.length, impact_amount: f.data.impact_amount, impact_status: f.data.impact_status,
      causes: f.data.causes, risks: f.data.risks, consequences: f.data.consequences, recommendations: f.data.recommendations.map((r) => ({ text: r.text, priority: PRIORITIES[r.priority] })),
      management_comment: f.data.management_comment, management_response: f.data.management_response, criteria: f.data.criteria,
      inherent_risk_level: f.data.inherent_probability && f.data.inherent_impact ? SEVERITIES[sevOf(f.data.inherent_probability * f.data.inherent_impact)] : null,
      residual_risk_level: f.data.residual_validated && f.data.residual_probability && f.data.residual_impact ? SEVERITIES[sevOf(f.data.residual_probability * f.data.residual_impact)] : null,
      owner: act?.data.owner ?? f.data.owner, due_date: act?.data.due_date ?? f.data.due_date, action_status: act ? ACTION_STATUSES[act.data.status as ActionStatus] : undefined, operations: ops,
    };
  });
  // Processus : synthèse des évaluations par domaine de contrôle.
  const lib = new Map(controlsForProfile(org.data.profile).map((k) => [k.code, k]));
  const byDomain = new Map<string, Entity[]>();
  for (const a of c.repo.list('assessments', { mission_id: m.id })) { const d = lib.get(String(a.control_code))?.domain ?? 'Autre'; byDomain.set(d, [...(byDomain.get(d) ?? []), a]); }
  const processes = [...byDomain.entries()].map(([name, list]) => {
    const ratings: Record<string, number> = {};
    for (const a of list) ratings[a.data.operating] = (ratings[a.data.operating] ?? 0) + 1;
    const defs = list.map((a) => lib.get(String(a.control_code))).filter(Boolean) as NonNullable<ReturnType<typeof lib.get>>[];
    const weak = list.filter((a) => ['inefficace', 'inexistant', 'partiellement_efficace'].includes(a.data.operating));
    return {
      name, ratings, objectives: [...new Set(defs.map((d) => d.objective))], expected: defs.map((d) => d.activity),
      observed: list.map((a) => a.data.test_result).filter(Boolean), tests: list.flatMap((a) => (a.data.test_types as string[]).map((t) => `${a.control_code} — ${TEST_TYPES[t as keyof typeof TEST_TYPES]}`)),
      weaknesses: weak.map((a) => `${a.control_code} : ${RATINGS[a.data.operating as keyof typeof RATINGS]}${a.data.conclusion ? ' — ' + a.data.conclusion : ''}`),
      risks: weak.map((a) => lib.get(String(a.control_code))?.risk ?? '').filter(Boolean), improvements: weak.map((a) => lib.get(String(a.control_code))?.activity ?? '').filter(Boolean),
    };
  });
  const projIds: string[] = m.data.projects ?? [];
  const projects = c.repo.list('projects', { org_id: org.id }).filter((pr) => !projIds.length || projIds.includes(pr.id)).map((pr) => `${pr.data.code} — ${pr.data.name}`);
  const sevCount = new Map<string, number>();
  for (const f of findings) sevCount.set(SEVERITIES[f.data.severity], (sevCount.get(SEVERITIES[f.data.severity]) ?? 0) + 1);
  const input: MemoInput = {
    organization: { name: org.data.name, typeLabel: ORG_TYPES[org.data.type as keyof typeof ORG_TYPES] },
    mission: { reference: m.data.reference, title: m.data.title, period_start: m.data.period_start, period_end: m.data.period_end, currency: m.data.currency, objectives: m.data.objectives, scope: m.data.scope, exclusions: m.data.exclusions, methodology: m.data.methodology },
    projects, findings: memoFindings, impact: summarizeImpacts(impacts), processes,
    actions: actions.map((a) => ({ finding: numberOf.get(String(a.finding_id)) ?? 0, action: a.data.action, owner: a.data.owner, due: a.data.due_date, status: ACTION_STATUSES[a.data.status as ActionStatus], priority: PRIORITIES[a.data.priority as keyof typeof PRIORITIES] })),
    previousRecommendations: m.data.previous_recommendations, limitations: m.data.limitations,
    documentsNotReceived: (m.data.documents_requested ?? []).filter((d: string) => !(m.data.documents_received ?? []).includes(d)),
    executiveSummary: m.data.executive_summary, overallAssessment: m.data.overall_assessment, attentionPoints: m.data.attention_points,
    riskSummary: [...sevCount.entries()].map(([level, count]) => ({ level, count })), generatedAt: new Date().toISOString(),
  };
  const stored = c.repo.list('org_settings', { org_id: org.id, key: 'memo_template' })[0]?.data.value ?? {};
  const settings = normalizeTemplate({ ...stored, ...p.overrides, firmName: (p.overrides.firmName as string) ?? stored.firmName ?? '' });
  let imported: { docx: Buffer } | undefined;
  if (p.templateId) {
    const t = c.repo.mustGet('report_templates', p.templateId, 'Modèle');
    if (t.org_id !== org.id) fail('forbidden', 'Modèle d\'une autre organisation.');
    imported = { docx: c.svc.store.get(String(t.data.attachment_id)) };
  }
  const built = await buildMemo(input, settings, imported);
  const warnings = [...built.warnings, ...input.impact.warnings];
  const notValidated = findings.filter((f) => !LOCKED.includes(f.data.status)).length;
  if (notValidated) warnings.unshift(`${notValidated} constat(s) non encore validé(s) par le réviseur : document provisoire.`);
  const fileName = `Memo_${m.data.reference.replace(/[^A-Za-z0-9_-]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.docx`;
  const hash = sha256(built.buffer);
  const rep = c.tx(() => {
    const att = c.repo.insert('attachments', { org_id: org.id, mission_id: m.id, data: { file_name: fileName, kind: 'docx', purpose: 'memo' }, cols: { owner_type: 'report', owner_id: null, sha256: hash, size: built.buffer.length } }, c.s.userId);
    c.svc.store.put(att.id, built.buffer);
    const r = c.repo.insert('reports', { org_id: org.id, mission_id: m.id, data: { file_name: fileName, attachment_id: att.id, sha256: hash, warnings, generated_by: c.s.displayName, template_id: p.templateId, findings_count: findings.length, sections: settings.sections } }, c.s.userId);
    c.repo.update('attachments', att.id, { cols: { owner_id: r.id } }, c.s.userId);
    return r;
  });
  return { id: rep.id, file_name: fileName, warnings, contentBase64: built.buffer.toString('base64') };
}
function sevOf(score: number) { return score >= 16 ? 'critique' : score >= 10 ? 'elevee' : score >= 5 ? 'moderee' : 'faible'; }

export const findingMethods: Record<string, MethodDef<any>> = {
  // ---------------------------------------------------------------- constats
  'finding.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.list('findings', { mission_id: c.missionId }) }),
  'finding.get': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'findings', perm: 'mission.read', run: (c) => {
    const f = c.entity!;
    const recs = effectiveRecords(c, c.missionId!).filter((r) => (f.data.record_ids as string[]).includes(r.id)).map((r) => ({ id: r.id, dataset: r.dataset, values: r.values, source: r.data.source }));
    return { ...f, records: recs, actions: c.repo.list('action_plans', { finding_id: f.id }) };
  } }),
  'finding.create': method({ input: z.object({ missionId: zId, data: zFindingData }).strict(), scope: 'mission', perm: 'finding.edit', mutates: true, run: (c, p) => {
    assertOpen(c);
    if (p.data.impact_status === 'valide' && !c.can('finding.validate')) fail('forbidden', 'Seul un réviseur peut valider un impact financier.');
    const n = p.data.number ?? c.repo.list('findings', { mission_id: c.missionId }).length + 1;
    return c.repo.insert('findings', { org_id: c.orgId!, mission_id: c.missionId, data: { ...p.data, number: n, status: 'brouillon', reviewer: '', reviewed_at: null } }, c.s.userId);
  } }),
  'finding.update': method({ input: z.object({ id: zId, version: zVersion, data: zFindingPatch }).strict(), scope: 'entity', table: 'findings', perm: 'mission.read', mutates: true, run: (c, p) => {
    assertOpen(c);
    const keys = Object.keys(p.data);
    const mgmtOnly = keys.every((k) => (MANAGEMENT_FINDING_FIELDS as readonly string[]).includes(k));
    if (!c.can('finding.edit') && !(mgmtOnly && c.can('management.respond'))) fail('forbidden', 'Action non autorisée pour votre rôle.');
    if (!mgmtOnly && LOCKED.includes(c.entity!.data.status)) fail('invalid', 'Constat validé : repassez-le « en revue » pour le modifier.');
    if (p.data.impact_status === 'valide' && c.entity!.data.impact_status !== 'valide' && !c.can('finding.validate')) fail('forbidden', 'Seul un réviseur peut valider un impact financier.');
    if (p.data.residual_validated && !c.can('finding.validate') && !c.can('finding.edit')) fail('forbidden', 'Validation du risque résiduel non autorisée.');
    if (p.data.record_ids) {
      const valid = new Set(c.repo.list('records', { mission_id: c.missionId }).map((r) => r.id));
      if (p.data.record_ids.some((id: string) => !valid.has(id))) fail('invalid', 'Opération rattachée hors mission.');
    }
    return c.repo.update('findings', p.id, { data: p.data }, c.s.userId, p.version);
  } }),
  'finding.setStatus': method({ input: z.object({ id: zId, status: z.enum(['brouillon', 'en_revue', 'valide', 'communique', 'clos']), version: zVersion }).strict(), scope: 'entity', table: 'findings', perm: 'finding.edit', mutates: true, run: (c, p) => {
    assertOpen(c);
    const f = c.entity!;
    if (!FINDING_FLOW[f.data.status].includes(p.status)) fail('invalid', `Transition non autorisée : ${f.data.status} → ${p.status}.`);
    const patch: Record<string, unknown> = { status: p.status };
    if (p.status === 'valide' || (f.data.status === 'valide' && p.status === 'en_revue')) {
      if (!c.can('finding.validate')) fail('forbidden', 'La validation d\'un constat est réservée au réviseur.');
      if (p.status === 'valide') {
        if (f.created_by === c.s.userId && !c.s.isSystemAdmin) fail('forbidden', 'Séparation des tâches : le rédacteur d\'un constat ne peut pas le valider lui-même.');
        if (f.data.impact_status === 'non_valide') fail('invalid', 'Validez ou déclarez « non quantifié » l\'impact financier avant de valider le constat.');
        if (!f.data.recommendations.length) fail('invalid', 'Au moins une recommandation est requise (rédigée par l\'auditeur).');
        patch.reviewer = c.s.displayName; patch.reviewed_at = new Date().toISOString();
      }
    }
    return c.repo.update('findings', f.id, { data: patch }, c.s.userId, p.version);
  } }),
  'finding.delete': method({ input: z.object({ id: zId, version: zVersion }).strict(), scope: 'entity', table: 'findings', perm: 'finding.edit', mutates: true, run: (c, p) => {
    assertOpen(c);
    if (LOCKED.includes(c.entity!.data.status)) fail('invalid', 'Un constat validé ne peut pas être supprimé.');
    c.repo.softDelete('findings', p.id, c.s.userId, p.version); return { id: p.id };
  } }),
  'finding.impacts': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => {
    const { findings, impacts } = impactInputs(c, c.missionId!);
    const s = summarizeImpacts(impacts);
    const num = new Map(findings.map((f) => [f.id, f.data.number]));
    return { ...s, sharedOperations: s.sharedOperations.map((o) => ({ ...o, findingNumbers: o.findings.map((id) => num.get(id)) })) };
  } }),

  // ---------------------------------------------------------------- plans d'action
  'action.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.list('action_plans', { mission_id: c.missionId }) }),
  'action.create': method({ input: z.object({ missionId: zId, findingId: zId, data: zActionData }).strict(), scope: 'mission', perm: 'action.edit', mutates: true, run: (c, p) => {
    assertOpen(c);
    const f = c.repo.mustGet('findings', p.findingId, 'Constat');
    if (f.mission_id !== c.missionId) fail('invalid', 'Constat hors mission.');
    return c.repo.insert('action_plans', { org_id: c.orgId!, mission_id: c.missionId, data: { ...p.data, status: 'a_planifier' }, cols: { finding_id: p.findingId } }, c.s.userId);
  } }),
  'action.update': method({ input: z.object({ id: zId, version: zVersion, data: patchOf(zActionData.omit({ status: true, retest_date: true, retest_result: true, retest_by: true })) }).strict(), scope: 'entity', table: 'action_plans', perm: 'mission.read', mutates: true, run: (c, p) => {
    const keys = Object.keys(p.data);
    const mgmtOnly = keys.every((k) => (MANAGEMENT_ACTION_FIELDS as readonly string[]).includes(k));
    if (!c.can('action.edit') && !(mgmtOnly && c.can('management.respond'))) fail('forbidden', 'Action non autorisée pour votre rôle.');
    return c.repo.update('action_plans', p.id, { data: p.data }, c.s.userId, p.version);
  } }),
  'action.setStatus': method({ input: z.object({ id: zId, status: z.enum(Object.keys(ACTION_STATUSES) as [ActionStatus, ...ActionStatus[]]), note: zText(5000).default(''), retest_result: zText(5000).default(''), version: zVersion }).strict(), scope: 'entity', table: 'action_plans', perm: 'mission.read', mutates: true, run: (c, p) => {
    const a = c.entity!;
    const from = a.data.status as ActionStatus;
    if (!ACTION_TRANSITIONS[from].includes(p.status)) fail('invalid', `Transition non autorisée : ${from} → ${p.status}.`);
    const isRetest = p.status === 'validee_cloturee' || p.status === 'rejetee_retest';
    if (isRetest) {
      if (!c.can('action.retest')) fail('forbidden', 'Le retest est réservé au chef de mission ou au réviseur.');
      if (p.retest_result.trim().length < 10) fail('invalid', 'Décrivez le résultat du retest (10 caractères minimum).');
    } else if (!c.can('action.edit') && !c.can('management.respond')) fail('forbidden', 'Action non autorisée pour votre rôle.');
    const patch: Record<string, unknown> = { status: p.status };
    if (p.note) patch.implementation_note = p.note;
    if (isRetest) Object.assign(patch, { retest_result: p.retest_result, retest_by: c.s.displayName, retest_date: new Date().toISOString().slice(0, 10) });
    return c.repo.update('action_plans', a.id, { data: patch }, c.s.userId, p.version);
  } }),
  'action.delete': method({ input: z.object({ id: zId, version: zVersion }).strict(), scope: 'entity', table: 'action_plans', perm: 'action.edit', mutates: true, run: (c, p) => { c.repo.softDelete('action_plans', p.id, c.s.userId, p.version); return { id: p.id }; } }),

  // ---------------------------------------------------------------- pièces justificatives
  'attachment.add': method({ input: z.object({ orgId: zId, missionId: zId.nullable().default(null), ownerType: z.enum(OWNER_TYPES), ownerId: zId.nullable().default(null), fileName: zFileName, contentBase64: zBase64, description: zText(1000).default('') }).strict(),
    scope: 'org', perm: 'attachment.add', mutates: true, async: true, run: async (c, p) => {
      if (p.missionId) { const m = c.repo.mustGet('missions', p.missionId, 'Mission'); if (m.org_id !== c.orgId) fail('forbidden', 'Mission d\'une autre organisation.'); }
      const buf = Buffer.from(p.contentBase64, 'base64');
      const check = checkFile(p.fileName, buf);
      if (!check.ok) fail('invalid', check.reason!);
      return c.tx(() => {
        const a = c.repo.insert('attachments', { org_id: c.orgId!, mission_id: p.missionId, data: { file_name: p.fileName, kind: check.kind, purpose: 'piece', description: p.description, warnings: check.warnings, uploaded_by: c.s.displayName }, cols: { owner_type: p.ownerType, owner_id: p.ownerId, sha256: sha256(buf), size: buf.length } }, c.s.userId);
        c.svc.store.put(a.id, buf);
        return a;
      });
    } }),
  'attachment.list': method({ input: z.object({ orgId: zId, ownerType: z.enum([...OWNER_TYPES, 'report', 'import', 'template']).optional(), ownerId: zId.optional(), missionId: zId.optional() }).strict(), scope: 'org', perm: 'org.read', run: (c, p) => {
    const where: Record<string, unknown> = { org_id: c.orgId };
    if (p.ownerType) where.owner_type = p.ownerType; if (p.ownerId) where.owner_id = p.ownerId; if (p.missionId) where.mission_id = p.missionId;
    return c.repo.list('attachments', where, { orderBy: 'created_at DESC' });
  } }),
  'attachment.get': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'attachments', perm: 'org.read', run: async (c) => {
    const a = c.entity!;
    const buf = c.svc.store.get(a.id);
    if (sha256(buf) !== a.sha256) fail('error', 'Empreinte de la pièce incorrecte : fichier altéré.');
    return { id: a.id, file_name: a.data.file_name, kind: a.data.kind, size: a.size, contentBase64: buf.toString('base64'), text: a.data.kind === 'docx' ? await docxText(buf) : null };
  } }),
  'attachment.delete': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'attachments', perm: 'attachment.add', mutates: true, run: (c, p) => {
    if (['report', 'import', 'template'].includes(String(c.entity!.owner_type))) fail('invalid', 'Pièce système : supprimez l\'élément parent.');
    c.repo.softDelete('attachments', p.id, c.s.userId); return { id: p.id };
  } }),

  // ---------------------------------------------------------------- modèles et mémorandums
  'template.get': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => {
    const e = c.repo.list('org_settings', { org_id: c.orgId, key: 'memo_template' })[0];
    return { settings: normalizeTemplate(e?.data.value ?? {}), version: e?.version ?? null, sections: OPTIONAL_SECTIONS, imported: c.repo.list('report_templates', { org_id: c.orgId }) };
  } }),
  'template.save': method({ input: z.object({ orgId: zId, settings: z.record(z.string().max(60), z.unknown()), version: zVersion }).strict(), scope: 'org', perm: 'templates.manage', mutates: true, run: (c, p) => {
    const t = normalizeTemplate(p.settings as any);
    for (const k of Object.keys(t) as (keyof typeof t)[]) if (typeof t[k] === 'string' && (t[k] as string).length > 20000) fail('invalid', `Texte trop long : ${k}`);
    if (t.logoPng) {
      const b = Buffer.from(t.logoPng, 'base64');
      if (b.length > 1024 * 1024 || !imageSize(b)) fail('invalid', 'Logo invalide : PNG ou JPEG de 1 Mo maximum.');
    }
    const cur = c.repo.list('org_settings', { org_id: c.orgId, key: 'memo_template' })[0];
    return cur ? c.repo.update('org_settings', cur.id, { replace: { value: t } }, c.s.userId, p.version) : c.repo.insert('org_settings', { org_id: c.orgId!, data: { value: t }, cols: { key: 'memo_template' } }, c.s.userId);
  } }),
  'template.importDocx': method({ input: z.object({ orgId: zId, name: z.string().trim().min(1).max(200), fileName: zFileName, contentBase64: zBase64 }).strict(), scope: 'org', perm: 'templates.manage', mutates: true, async: true, run: async (c, p) => {
    const buf = Buffer.from(p.contentBase64, 'base64');
    const check = checkFile(p.fileName, buf);
    if (!check.ok) fail('invalid', check.reason!);
    if (check.kind !== 'docx') fail('invalid', 'Un modèle doit être un fichier .docx.');
    return c.tx(() => {
      const a = c.repo.insert('attachments', { org_id: c.orgId!, data: { file_name: p.fileName, kind: 'docx', purpose: 'template_original' }, cols: { owner_type: 'template', owner_id: null, sha256: sha256(buf), size: buf.length } }, c.s.userId);
      c.svc.store.put(a.id, buf); // l'original est conservé tel quel et n'est jamais modifié
      const t = c.repo.insert('report_templates', { org_id: c.orgId!, data: { name: p.name, file_name: p.fileName, attachment_id: a.id, sha256: sha256(buf), uploaded_by: c.s.displayName } }, c.s.userId);
      c.repo.update('attachments', a.id, { cols: { owner_id: t.id } }, c.s.userId);
      return t;
    });
  } }),
  'report.generate': method({ input: z.object({ missionId: zId, templateId: zId.nullable().default(null), overrides: z.record(z.string().max(60), z.unknown()).default({}) }).strict(), scope: 'mission', perm: 'report.generate', mutates: true, async: true, run: (c, p) => generateReport(c, p) }),
  'report.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.list('reports', { mission_id: c.missionId }, { orderBy: 'created_at DESC' }) }),
  'report.download': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'reports', perm: 'mission.read', run: (c) => {
    const r = c.entity!;
    const buf = c.svc.store.get(String(r.data.attachment_id));
    if (sha256(buf) !== r.data.sha256) fail('error', 'Empreinte du mémorandum incorrecte : fichier altéré.');
    return { file_name: r.data.file_name, contentBase64: buf.toString('base64') };
  } }),

  // ---------------------------------------------------------------- tableaux de bord
  'dashboard.org': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => {
    const missions = c.repo.list('missions', { org_id: c.orgId });
    const byStatus: Record<string, number> = {};
    for (const m of missions) byStatus[m.data.status] = (byStatus[m.data.status] ?? 0) + 1;
    const q = (sql: string) => c.svc.db.prepare(sql).all(c.orgId) as any[];
    return {
      missions: missions.length, missionsByStatus: byStatus,
      anomaliesByStatus: q('SELECT status, count(*) n FROM anomalies WHERE org_id = ? AND deleted_at IS NULL GROUP BY status'),
      findingsBySection: q("SELECT json_extract(data,'$.section') section, count(*) n FROM findings WHERE org_id = ? AND deleted_at IS NULL GROUP BY 1"),
      overdueActions: (c.svc.db.prepare("SELECT count(*) n FROM action_plans WHERE org_id = ? AND deleted_at IS NULL AND json_extract(data,'$.due_date') < date('now') AND json_extract(data,'$.status') NOT IN ('validee_cloturee')").get(c.orgId) as any).n,
      recentMissions: missions.slice(-5).reverse().map((m) => ({ id: m.id, reference: m.data.reference, title: m.data.title, status: m.data.status })),
    };
  } }),
  'dashboard.mission': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => {
    const m = missionOf(c); const org = orgOf(c);
    const anomalies = c.repo.list('anomalies', { mission_id: m.id });
    const count = (xs: string[]) => xs.reduce<Record<string, number>>((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {});
    const { findings, impacts } = impactInputs(c, m.id);
    const actions = c.repo.list('action_plans', { mission_id: m.id });
    const today = new Date().toISOString().slice(0, 10);
    const assessments = c.repo.list('assessments', { mission_id: m.id });
    return {
      mission: { id: m.id, reference: m.data.reference, title: m.data.title, status: m.data.status, currency: m.data.currency, last_rule_run: m.data.last_rule_run ?? null },
      records: c.svc.db.prepare('SELECT dataset, count(*) n FROM records WHERE mission_id = ? AND deleted_at IS NULL GROUP BY dataset').all(m.id),
      anomalies: { total: anomalies.length, byStatus: count(anomalies.map((a) => String(a.status))), bySeverity: count(anomalies.map((a) => a.data.severity_confirmed ?? a.data.severity)), byRule: count(anomalies.map((a) => String(a.rule_code))), open: anomalies.filter((a) => ['nouvelle', 'a_examiner', 'en_verification'].includes(String(a.status))).length },
      findings: { total: findings.length, bySection: count(findings.map((f) => f.data.section)), byStatus: count(findings.map((f) => f.data.status)), bySeverity: count(findings.map((f) => f.data.severity)) },
      impacts: summarizeImpacts(impacts),
      actions: { total: actions.length, byStatus: count(actions.map((a) => a.data.status)), overdue: actions.filter((a) => a.data.due_date && a.data.due_date < today && a.data.status !== 'validee_cloturee').length },
      controls: { total: controlsForProfile(org.data.profile).length, assessed: assessments.length, byOperating: count(assessments.map((a) => a.data.operating)) },
    };
  } }),
};
