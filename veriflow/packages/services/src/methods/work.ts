// Contrôles et évaluations, échantillons, imports, enregistrements, corrections, règles et anomalies.
import { z } from 'zod';
import {
  ANOMALY_STATUSES_REQUIRING_JUSTIFICATION, ANOMALY_TRANSITIONS, applyMapping, checkFile, CONTROL_LIBRARY_VERSION, controlsForProfile,
  DATASETS, DEFAULT_PARAMS, getDataset, parseAmount, parseBool, parseDate, round2, rulesForProfile, runRules, suggestMapping, type AnomalyStatus, type DataRow, type RuleParams,
} from '@veriflow/core';
import { fail, method, type Ctx, type MethodDef } from '../service';
import { crud, prefix } from './org';
import { zAnomalyStatus, zAssessmentData, zBase64, zFileName, zId, zMapping, zRange, zSampleData, zSeverity, zText, zVersion } from '../schemas';
import { readSheets, toTable } from '../tabular';
import { sha256 } from '../crypto';
import type { Entity } from '../repo';

const DATASET_KEYS = DATASETS.map((d) => d.key) as [string, ...string[]];
const zDataset = z.enum(DATASET_KEYS);

export function orgOf(c: Ctx) { return c.repo.mustGet('organizations', c.orgId!, 'Organisation'); }
export function missionOf(c: Ctx) { return c.repo.mustGet('missions', c.missionId!, 'Mission'); }
function assertMissionOpen(c: Ctx) {
  const m = missionOf(c);
  if (['finalisee', 'archivee'].includes(m.data.status)) fail('invalid', 'Mission finalisée ou archivée : aucune modification des travaux n\'est possible.');
  return m;
}

/** Valeurs effectives d'un enregistrement = valeurs importées + couche de corrections actives (jamais d'écrasement). */
export function effectiveRecords(c: Ctx, missionId: string, dataset?: string): (Entity & { values: Record<string, any>; corrected: string[] })[] {
  const recs = c.repo.list('records', dataset ? { mission_id: missionId, dataset } : { mission_id: missionId });
  const corr = c.repo.list('corrections', { mission_id: missionId }).filter((x) => x.data.status === 'active');
  const byRec = new Map<string, Entity[]>();
  for (const k of corr) { const l = byRec.get(String(k.record_id)) ?? []; l.push(k); byRec.set(String(k.record_id), l); }
  return recs.map((r) => {
    const values = { ...r.data.values };
    const corrected: string[] = [];
    for (const k of byRec.get(r.id) ?? []) { values[k.data.field] = k.data.new_value; corrected.push(k.data.field); }
    return { ...r, values, corrected };
  });
}

function loadSettings(c: Ctx) {
  const get = (k: string) => c.repo.list('org_settings', { org_id: c.orgId, key: k })[0]?.data.value;
  const params: RuleParams = { ...DEFAULT_PARAMS, ...(get('rule_params') ?? {}) };
  const enabled: string[] | undefined = Array.isArray(get('rules_enabled')) ? get('rules_enabled') : undefined;
  return { params, enabled };
}

function readImportFile(c: Ctx, imp: Entity) {
  return c.svc.store.get(String(imp.data.attachment_id));
}

async function analyze(c: Ctx, imp: Entity, p: { sheet: string; range: z.output<typeof zRange>; dataset: string; mapping?: Record<string, number | null> | null }) {
  const sheets = await readSheets(imp.data.file_name, readImportFile(c, imp));
  const sheet = sheets.find((s) => s.name === p.sheet) ?? fail('invalid', 'Feuille introuvable dans le fichier.');
  const table = toTable(imp.data.file_name, sheet, p.range);
  const ds = getDataset(p.dataset);
  const mapping = p.mapping ?? suggestMapping(table.headers, ds);
  for (const [k, v] of Object.entries(mapping)) {
    if (!ds.fields.some((f) => f.key === k)) fail('invalid', `Champ inconnu dans la correspondance : ${k}`);
    if (v !== null && v >= table.headers.length) fail('invalid', `Colonne inexistante pour ${k}.`);
  }
  const m = missionOf(c);
  let res;
  try { res = applyMapping(table, ds, mapping, { defaultCurrency: m.data.currency }); } catch (e: any) { fail('invalid', e.message); }
  return { table, ds, mapping, res: res! };
}

function compareExisting(c: Ctx, dataset: string, accepted: { rowKey: string; data: Record<string, unknown> }[]) {
  const existing = new Map<string, Entity>();
  for (const r of c.repo.list('records', { mission_id: c.missionId, dataset }, { includeDeleted: true })) existing.set(String(r.row_key), r);
  let created = 0, changed = 0, unchanged = 0;
  for (const a of accepted) {
    const e = existing.get(a.rowKey);
    if (!e || e.deleted_at) created++;
    else if (JSON.stringify(e.data.values) === JSON.stringify(a.data)) unchanged++;
    else changed++;
  }
  return { existing, created, changed, unchanged };
}

/** Convertit une valeur saisie selon le type du champ (mêmes règles qu'à l'import). */
function convertValue(type: string, v: string | number | boolean | null): unknown {
  if (v === null || v === '') return null;
  const out = type === 'bool' ? (typeof v === 'boolean' ? v : parseBool(v)) : type === 'amount' || type === 'number' ? parseAmount(v) : type === 'date' ? parseDate(v) : type === 'currency' ? String(v).trim().toUpperCase() : String(v);
  if (out === null || (type === 'currency' && !/^[A-Z]{3}$/.test(String(out)))) fail('invalid', `Valeur « ${String(v)} » invalide pour ce champ.`);
  return out;
}

const zImportStep = z.object({ id: zId, sheet: z.string().max(200), range: zRange.default({ headerRow: 1, lastRow: null, firstCol: 1, lastCol: null }), dataset: zDataset, mapping: zMapping.nullable().default(null) }).strict();

export const workMethods: Record<string, MethodDef<any>> = {
  // ---------------------------------------------------------------- bibliothèque de contrôles et évaluations
  'controls.library': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => {
    const org = orgOf(c);
    const disabled: string[] = c.repo.list('org_settings', { org_id: c.orgId, key: 'controls_disabled' })[0]?.data.value ?? [];
    return { version: CONTROL_LIBRARY_VERSION, profile: org.data.profile, controls: controlsForProfile(org.data.profile).map((k) => ({ ...k, disabled: disabled.includes(k.code) })) };
  } }),
  'assessment.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.list('assessments', { mission_id: c.missionId }) }),
  'assessment.save': method({ input: z.object({ missionId: zId, controlCode: z.string().max(30), data: zAssessmentData, version: zVersion }).strict(), scope: 'mission', perm: 'assessment.edit', mutates: true, run: (c, p) => {
    assertMissionOpen(c);
    const org = orgOf(c);
    if (!controlsForProfile(org.data.profile).some((k) => k.code === p.controlCode)) fail('invalid', 'Contrôle inconnu pour ce profil d\'organisation.');
    const data = { ...p.data };
    if (data.residual_probability && data.residual_impact) data.residual_validated_by = c.s.displayName; // validation humaine explicite
    const cur = c.repo.list('assessments', { mission_id: c.missionId, control_code: p.controlCode })[0];
    return cur ? c.repo.update('assessments', cur.id, { replace: data }, c.s.userId, p.version)
      : c.repo.insert('assessments', { org_id: c.orgId!, mission_id: c.missionId, data, cols: { control_code: p.controlCode } }, c.s.userId);
  } }),
  ...prefix('samples', crud('samples', zSampleData, 'mission', 'assessment.edit', 'mission.read')),

  // ---------------------------------------------------------------- imports
  'import.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) =>
    c.repo.list('imports', { mission_id: c.missionId }, { orderBy: 'created_at DESC' }).map((i) => ({ ...i, data: { ...i.data, rejected: undefined, rejected_count: i.data.rejected?.length ?? 0 } })) }),
  'import.get': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'imports', perm: 'mission.read', run: (c) => c.entity }),
  'import.preview': method({ input: z.object({ missionId: zId, fileName: zFileName, contentBase64: zBase64 }).strict(), scope: 'mission', perm: 'import.run', mutates: true, async: true, run: async (c, p) => {
    assertMissionOpen(c);
    const buf = Buffer.from(p.contentBase64, 'base64');
    const check = checkFile(p.fileName, buf);
    if (!check.ok) fail('invalid', check.reason!);
    if (check.kind !== 'csv' && check.kind !== 'xlsx') fail('invalid', 'Seuls les fichiers CSV et XLSX contiennent des données importables. Joignez les PDF, DOCX et images comme pièces justificatives.');
    let sheets;
    try { sheets = await readSheets(p.fileName, buf); } catch { fail('invalid', 'Fichier illisible ou corrompu.'); }
    const hash = sha256(buf);
    const previous = c.repo.list('imports', { mission_id: c.missionId }).filter((i) => i.data.sha256 === hash && i.data.status === 'importe');
    const warnings = [...check.warnings];
    if (previous.length) warnings.push(`Ce fichier identique a déjà été importé le ${String(previous[0].data.committed_at ?? previous[0].created_at).slice(0, 10)} : la réimportation ne créera pas de doublon.`);
    return c.tx(() => {
      const att = c.repo.insert('attachments', { org_id: c.orgId!, mission_id: c.missionId, data: { file_name: p.fileName, kind: check.kind, purpose: 'source_import', uploaded_by: c.s.displayName }, cols: { owner_type: 'import', owner_id: null, sha256: hash, size: buf.length } }, c.s.userId);
      c.svc.store.put(att.id, buf);
      const imp = c.repo.insert('imports', { org_id: c.orgId!, mission_id: c.missionId, data: {
        file_name: p.fileName, sha256: hash, size: buf.length, attachment_id: att.id, status: 'brouillon', uploaded_by: c.s.displayName,
        sheets: sheets!.map((s) => ({ name: s.name, rows: s.rows.length })), warnings,
      } }, c.s.userId);
      c.repo.update('attachments', att.id, { cols: { owner_id: imp.id } }, c.s.userId);
      return { id: imp.id, warnings, sheets: sheets!.map((s) => ({ name: s.name, totalRows: s.rows.length, preview: s.rows.slice(0, 30).map((r) => r.map((v) => (v === null || v === undefined ? '' : String(v)).slice(0, 200))) })), datasets: DATASETS.map((d) => ({ key: d.key, label: d.label, description: d.description })) };
    });
  } }),
  'import.analyze': method({ input: zImportStep, scope: 'entity', table: 'imports', perm: 'import.run', run: async (c, p) => {
    const { table, ds, mapping, res } = await analyze(c, c.entity!, p);
    const cmp = compareExisting(c, p.dataset, res.accepted);
    return {
      headers: table.headers, mapping, fields: ds.fields, identity: ds.identity,
      counts: { rows: table.rows.length, accepted: res.accepted.length, rejected: res.rejected.length, empty: res.emptyRows, duplicatesInFile: res.duplicateRowsInFile, created: cmp.created, changed: cmp.changed, unchanged: cmp.unchanged },
      rejected: res.rejected.slice(0, 200), sample: res.accepted.slice(0, 10).map((a) => ({ row: a.sourceRow, data: a.data, warnings: a.warnings })),
    };
  } }),
  'import.commit': method({ input: zImportStep, scope: 'entity', table: 'imports', perm: 'import.run', mutates: true, async: true, run: async (c, p) => {
    assertMissionOpen(c);
    const imp = c.entity!;
    const { table, mapping, res } = await analyze(c, imp, p);
    if (!res.accepted.length) fail('invalid', 'Aucune ligne valide à importer : corrigez la correspondance ou le fichier.');
    return c.tx(() => {
      const cmp = compareExisting(c, p.dataset, res.accepted);
      for (const a of res.accepted) {
        const data = { values: a.data, source: { file: imp.data.file_name, sheet: table.sheet, row: a.sourceRow, import_id: imp.id }, warnings: a.warnings };
        const e = cmp.existing.get(a.rowKey);
        if (!e) c.repo.insert('records', { org_id: c.orgId!, mission_id: c.missionId, data, cols: { dataset: p.dataset, row_key: a.rowKey, import_id: imp.id } }, c.s.userId);
        else {
          if (e.deleted_at) c.repo.restore('records', e.id, c.s.userId);
          if (JSON.stringify(e.data.values) !== JSON.stringify(a.data)) c.repo.update('records', e.id, { data, cols: { import_id: imp.id } }, c.s.userId);
        }
      }
      const stats = { rows: table.rows.length, accepted: res.accepted.length, rejected: res.rejected.length, empty: res.emptyRows, duplicatesInFile: res.duplicateRowsInFile, created: cmp.created, changed: cmp.changed, unchanged: cmp.unchanged };
      return c.repo.update('imports', imp.id, { data: { status: 'importe', dataset: p.dataset, sheet: p.sheet, range: p.range, mapping, stats, rejected: res.rejected.slice(0, 2000), committed_at: new Date().toISOString(), committed_by: c.s.displayName } }, c.s.userId);
    });
  } }),

  // ---------------------------------------------------------------- enregistrements et corrections
  'records.summary': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) =>
    c.svc.db.prepare('SELECT dataset, count(*) AS n FROM records WHERE mission_id = ? AND deleted_at IS NULL GROUP BY dataset').all(c.missionId) }),
  'records.list': method({ input: z.object({ missionId: zId, dataset: zDataset, offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(500).default(100), q: zText(100).default('') }).strict(), scope: 'mission', perm: 'mission.read', run: (c, p) => {
    let rows = effectiveRecords(c, c.missionId!, p.dataset);
    if (p.q) { const q = p.q.toLowerCase(); rows = rows.filter((r) => JSON.stringify(r.values).toLowerCase().includes(q)); }
    return { total: rows.length, rows: rows.slice(p.offset, p.offset + p.limit).map((r) => ({ id: r.id, values: r.values, corrected: r.corrected, source: r.data.source, warnings: r.data.warnings })) };
  } }),
  'records.get': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'records', perm: 'mission.read', run: (c) => {
    const r = effectiveRecords(c, c.missionId!, String(c.entity!.dataset)).find((x) => x.id === c.entity!.id)!;
    return { ...r, corrections: c.repo.list('corrections', { record_id: r.id }, { includeDeleted: true }) };
  } }),
  'corrections.add': method({ input: z.object({ id: zId, field: z.string().max(60), value: z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.null()]), reason: z.string().trim().min(5, 'Justification obligatoire (5 caractères minimum)').max(2000) }).strict(),
    scope: 'entity', table: 'records', perm: 'assessment.edit', mutates: true, run: (c, p) => {
      assertMissionOpen(c);
      const ds = getDataset(String(c.entity!.dataset));
      const field = ds.fields.find((f) => f.key === p.field) ?? fail('invalid', 'Champ inconnu pour ce jeu de données.');
      const value = convertValue(field.type, p.value);
      const cur = effectiveRecords(c, c.missionId!, ds.key).find((x) => x.id === c.entity!.id)!;
      return c.repo.insert('corrections', { org_id: c.orgId!, mission_id: c.missionId, data: { field: p.field, old_value: cur.values[p.field] ?? null, new_value: value, reason: p.reason, status: 'active', by: c.s.displayName }, cols: { record_id: c.entity!.id } }, c.s.userId);
    } }),
  'corrections.cancel': method({ input: z.object({ id: zId, reason: z.string().trim().min(5).max(2000), version: zVersion }).strict(), scope: 'entity', table: 'corrections', perm: 'assessment.edit', mutates: true, run: (c, p) =>
    c.repo.update('corrections', p.id, { data: { status: 'annulee', cancel_reason: p.reason, cancelled_by: c.s.displayName } }, c.s.userId, p.version) }),
  'corrections.list': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'mission.read', run: (c) => c.repo.list('corrections', { mission_id: c.missionId }) }),

  // ---------------------------------------------------------------- règles
  'rules.list': method({ input: z.object({ orgId: zId }).strict(), scope: 'org', perm: 'org.read', run: (c) => {
    const { params, enabled } = loadSettings(c);
    return { params, rules: rulesForProfile(orgOf(c).data.profile).map((r) => ({ code: r.code, name: r.name, library: r.library, description: r.description, risk: r.risk, limits: r.limits, verification: r.verification, severity: r.severity, datasets: r.datasets, enabled: !enabled || enabled.includes(r.code) })) };
  } }),
  'rules.run': method({ input: z.object({ missionId: zId }).strict(), scope: 'mission', perm: 'rules.run', mutates: true, run: (c) => {
    const m = assertMissionOpen(c);
    const org = orgOf(c);
    const { params, enabled } = loadSettings(c);
    const rows: Record<string, DataRow[]> = {};
    for (const r of effectiveRecords(c, c.missionId!)) {
      (rows[String(r.dataset)] ??= []).push({ id: r.id, op_uid: r.id, dataset: String(r.dataset), data: r.values, source: { file: r.data.source?.file ?? '', sheet: r.data.source?.sheet ?? null, row: r.data.source?.row ?? 0 } });
    }
    const asOf = m.data.period_end ?? new Date().toISOString().slice(0, 10);
    const res = runRules(rulesForProfile(org.data.profile), { rows, params, mission: { period_start: m.data.period_start, period_end: m.data.period_end, currency: m.data.currency, materiality: m.data.materiality, fx_rates: m.data.fx_rates ?? [], as_of: asOf } }, enabled);
    const now = new Date().toISOString();
    const existing = new Map(c.repo.list('anomalies', { mission_id: c.missionId }, { includeDeleted: true }).map((a) => [String(a.fingerprint), a]));
    const seen = new Set<string>();
    let created = 0, still = 0;
    for (const a of res.anomalies) {
      seen.add(a.fingerprint);
      const e = existing.get(a.fingerprint);
      if (!e) {
        c.repo.insert('anomalies', { org_id: c.orgId!, mission_id: c.missionId, data: { ...a, severity_proposed: a.severity, severity_confirmed: null, assignee: '', first_seen_at: now, last_seen_at: now, not_redetected: false, history: [{ at: now, by: c.s.displayName, action: 'Détectée automatiquement (indicateur à investiguer)' }] }, cols: { fingerprint: a.fingerprint, rule_code: a.rule_code, status: 'nouvelle' } }, c.s.userId);
        created++;
      } else {
        still++;
        const hist = e.data.not_redetected ? [...e.data.history, { at: now, by: c.s.displayName, action: 'De nouveau détectée' }] : e.data.history;
        c.repo.update('anomalies', e.id, { data: { explanation: a.explanation, amount: a.amount, last_seen_at: now, not_redetected: false, history: hist } }, c.s.userId);
      }
    }
    let gone = 0;
    for (const [fp, e] of existing) {
      if (seen.has(fp) || e.deleted_at || e.data.not_redetected) continue;
      gone++;
      c.repo.update('anomalies', e.id, { data: { not_redetected: true, history: [...e.data.history, { at: now, by: c.s.displayName, action: 'Non redétectée lors de la dernière exécution (données modifiées ou corrigées) — conservée pour traçabilité' }] } }, c.s.userId);
    }
    const summary = { at: now, by: c.s.displayName, created, still, not_redetected: gone, total: res.anomalies.length, executed: res.executed };
    c.repo.update('missions', m.id, { data: { last_rule_run: { ...summary, executed: undefined, executed_count: res.executed.filter((x) => !x.skipped).length, skipped_count: res.executed.filter((x) => x.skipped).length } } }, c.s.userId);
    return summary;
  } }),

  // ---------------------------------------------------------------- anomalies
  'anomaly.list': method({ input: z.object({ missionId: zId, status: z.array(zAnomalyStatus).max(10).optional(), rule: z.string().max(10).optional() }).strict(), scope: 'mission', perm: 'mission.read', run: (c, p) => {
    const where: Record<string, unknown> = { mission_id: c.missionId };
    if (p.status) where.status = p.status;
    if (p.rule) where.rule_code = p.rule;
    return c.repo.list('anomalies', where).map((a) => ({ ...a, data: { ...a.data, sources: a.data.sources?.slice(0, 20) } }));
  } }),
  'anomaly.get': method({ input: z.object({ id: zId }).strict(), scope: 'entity', table: 'anomalies', perm: 'mission.read', run: (c) => {
    const a = c.entity!;
    const recs = effectiveRecords(c, c.missionId!).filter((r) => (a.data.record_ids as string[]).includes(r.id)).map((r) => ({ id: r.id, dataset: r.dataset, values: r.values, source: r.data.source, corrected: r.corrected }));
    return { ...a, records: recs };
  } }),
  'anomaly.setStatus': method({ input: z.object({ id: zId, status: zAnomalyStatus, justification: zText(4000).default(''), version: zVersion }).strict(), scope: 'entity', table: 'anomalies', perm: 'anomaly.triage', mutates: true, run: (c, p) => {
    assertMissionOpen(c);
    const a = c.entity!;
    const from = a.status as AnomalyStatus;
    if (p.status === 'transformee_constat') fail('invalid', 'Utilisez « Créer un constat » pour transformer une anomalie confirmée.');
    if (!ANOMALY_TRANSITIONS[from].includes(p.status)) fail('invalid', `Transition non autorisée : ${from} → ${p.status}.`);
    if (ANOMALY_STATUSES_REQUIRING_JUSTIFICATION.includes(p.status) && p.justification.trim().length < 10) fail('invalid', 'Une justification écrite (10 caractères minimum) est obligatoire pour ce statut.');
    const hist = [...a.data.history, { at: new Date().toISOString(), by: c.s.displayName, from, to: p.status, justification: p.justification }];
    return c.repo.update('anomalies', a.id, { data: { history: hist }, cols: { status: p.status } }, c.s.userId, p.version);
  } }),
  'anomaly.update': method({ input: z.object({ id: zId, version: zVersion, assignee: zText(200).optional(), comment: zText(4000).optional(), severity_confirmed: zSeverity.nullable().optional() }).strict(), scope: 'entity', table: 'anomalies', perm: 'anomaly.triage', mutates: true, run: (c, p) => {
    assertMissionOpen(c);
    const a = c.entity!;
    const patch: Record<string, unknown> = {};
    const hist = [...a.data.history];
    const at = new Date().toISOString();
    if (p.assignee !== undefined) { patch.assignee = p.assignee; hist.push({ at, by: c.s.displayName, action: `Assignée à ${p.assignee || '—'}` }); }
    if (p.severity_confirmed !== undefined) { patch.severity_confirmed = p.severity_confirmed; hist.push({ at, by: c.s.displayName, action: `Gravité confirmée : ${p.severity_confirmed ?? '—'}` }); }
    if (p.comment) hist.push({ at, by: c.s.displayName, action: 'Commentaire', comment: p.comment });
    return c.repo.update('anomalies', a.id, { data: { ...patch, history: hist } }, c.s.userId, p.version);
  } }),
  'anomaly.merge': method({ input: z.object({ missionId: zId, targetId: zId, ids: z.array(zId).min(1).max(500) }).strict(), scope: 'mission', perm: 'anomaly.triage', mutates: true, run: (c, p) => {
    assertMissionOpen(c);
    const target = c.repo.mustGet('anomalies', p.targetId);
    if (target.mission_id !== c.missionId) fail('invalid', 'Anomalie cible hors mission.');
    const at = new Date().toISOString();
    const recordIds = new Set<string>(target.data.record_ids); const opUids = new Set<string>(target.data.op_uids);
    for (const id of p.ids.filter((x) => x !== p.targetId)) {
      const a = c.repo.mustGet('anomalies', id);
      if (a.mission_id !== c.missionId) fail('invalid', 'Anomalie hors mission.');
      a.data.record_ids.forEach((r: string) => recordIds.add(r)); a.data.op_uids.forEach((r: string) => opUids.add(r));
      c.repo.update('anomalies', id, { data: { merged_into: p.targetId, history: [...a.data.history, { at, by: c.s.displayName, action: `Fusionnée dans l'anomalie ${p.targetId.slice(0, 8)} (conservée, non supprimée)` }] } }, c.s.userId);
    }
    return c.repo.update('anomalies', p.targetId, { data: { record_ids: [...recordIds], op_uids: [...opUids], merged_from: [...new Set([...(target.data.merged_from ?? []), ...p.ids])], history: [...target.data.history, { at, by: c.s.displayName, action: `Fusion de ${p.ids.length} anomalie(s)` }] } }, c.s.userId);
  } }),
  'anomaly.toFinding': method({ input: z.object({ missionId: zId, ids: z.array(zId).min(1).max(5000), section: z.enum(['I', 'II']), title: z.string().trim().min(3).max(500) }).strict(), scope: 'mission', perm: 'finding.edit', mutates: true, run: (c, p) => {
    assertMissionOpen(c);
    const anomalies = p.ids.map((id) => c.repo.mustGet('anomalies', id));
    if (anomalies.some((a) => a.mission_id !== c.missionId)) fail('invalid', 'Anomalie hors mission.');
    const notConfirmed = anomalies.filter((a) => a.status !== 'confirmee');
    if (notConfirmed.length) fail('invalid', `${notConfirmed.length} anomalie(s) non confirmée(s) : seule une anomalie confirmée par l'auditeur peut devenir un constat.`);
    const recordIds = [...new Set(anomalies.flatMap((a) => a.data.record_ids as string[]))];
    const recs = effectiveRecords(c, c.missionId!).filter((r) => recordIds.includes(r.id));
    const amounts = recs.map((r) => Number(r.values.amount_converted ?? r.values.amount ?? 0)).filter((x) => Number.isFinite(x));
    const n = c.repo.list('findings', { mission_id: c.missionId }).length + 1;
    const finding = c.repo.insert('findings', { org_id: c.orgId!, mission_id: c.missionId, data: {
      number: n, section: p.section, title: p.title, category: p.section === 'I' ? 'financiere' : 'controle_interne', process: '', criteria: '',
      condition: anomalies.map((a) => `${a.data.rule_name} : ${a.data.explanation}`).join('\n').slice(0, 10000),
      causes: [], risks: [...new Set(anomalies.map((a) => a.data.risk as string))].slice(0, 30), consequences: [], recommendations: [],
      impact_amount: amounts.length ? round2(amounts.reduce((s, x) => s + Math.abs(x), 0)) : null, impact_status: amounts.length ? 'non_valide' : 'non_quantifie',
      record_ids: recordIds, anomaly_ids: p.ids, inherent_probability: null, inherent_impact: null, residual_probability: null, residual_impact: null, residual_validated: false,
      severity: anomalies.some((a) => (a.data.severity_confirmed ?? a.data.severity) === 'critique') ? 'critique' : 'elevee',
      management_comment: '', management_response: '', owner: '', due_date: null, status: 'brouillon', attachment_ids: [], reviewer: '', reviewed_at: null, ai_assisted: false,
    } }, c.s.userId);
    const at = new Date().toISOString();
    for (const a of anomalies) c.repo.update('anomalies', a.id, { data: { finding_id: finding.id, history: [...a.data.history, { at, by: c.s.displayName, from: 'confirmee', to: 'transformee_constat', justification: `Constat n° ${n}` }] }, cols: { status: 'transformee_constat' } }, c.s.userId);
    return finding;
  } }),
};
