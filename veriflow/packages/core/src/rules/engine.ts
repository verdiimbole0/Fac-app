// Moteur de règles déterministe. Une alerte = un INDICATEUR À INVESTIGUER, jamais une conclusion de fraude.
import { createHash } from 'node:crypto';
import type { Severity } from '../types';

export interface DataRow {
  id: string;
  op_uid: string;            // identifiant unique de l'opération dans la mission
  dataset: string;
  data: Record<string, any>;
  source: { file: string; sheet: string | null; row: number };
}

export interface MissionInfo {
  period_start: string | null;
  period_end: string | null;
  currency: string;
  materiality: number | null;
  fx_rates: { currency: string; rate: number }[]; // 1 unité de devise = rate unités de la devise de mission
  as_of: string; // date de référence des analyses d'ancienneté (fin de période par défaut)
}

export interface ProcurementTier { min: number; quotes: number; pv: boolean; po: boolean; delivery: boolean }

export interface RuleParams {
  duplicateWindowDays: number;
  approvalThreshold: number;
  splitWindowDays: number;
  roundAmountMultiple: number;
  roundAmountMin: number;
  latePostingDays: number;
  reconciliationMaxDelayDays: number;
  advanceMaxDays: number;
  fxTolerancePct: number;
  threeWayTolerancePct: number;
  glTolerance: number;
  authorizedEntryUsers: string[];
  allowedProjects: string[];
  allowedFunders: string[];
  allowedCurrencies: string[];
  idRequiredCategories: string[];
  contractRequiredCategories: string[];
  travelCategories: string[];
  personnelCategories: string[];
  missionCategories: string[];
  activityCategories: string[];
  procurementCategories: string[];
  procurementTiers: ProcurementTier[];
  supplierRequiredFields: string[];
  checklist: Record<string, string[]>;
  agingDays: number;
  creditNoteRatioPct: number;
  payrollVariationPct: number;
  incompatibleRights: [string, string][];
  depreciationTolerancePct: number;
  inventoryMaxAgeDays: number;
  stockVarianceTolerancePct: number;
  similarityThreshold: number;
  weekendIsUnusual: boolean;
}

export const DEFAULT_PARAMS: RuleParams = {
  duplicateWindowDays: 3,
  approvalThreshold: 1000,
  splitWindowDays: 7,
  roundAmountMultiple: 1000,
  roundAmountMin: 5000,
  latePostingDays: 30,
  reconciliationMaxDelayDays: 30,
  advanceMaxDays: 30,
  fxTolerancePct: 2,
  threeWayTolerancePct: 2,
  glTolerance: 1,
  authorizedEntryUsers: [],
  allowedProjects: [],
  allowedFunders: [],
  allowedCurrencies: [],
  idRequiredCategories: ['perdiem', 'participant', 'salaire_especes', 'transport_participant'],
  contractRequiredCategories: ['prestation', 'location', 'assurance'],
  travelCategories: ['voyage', 'transport', 'billet'],
  personnelCategories: ['personnel', 'salaire', 'salaires'],
  missionCategories: ['mission', 'voyage', 'perdiem'],
  activityCategories: ['activite', 'atelier', 'formation', 'perdiem'],
  procurementCategories: ['achat', 'fourniture', 'equipement'],
  procurementTiers: [
    { min: 1000, quotes: 3, pv: false, po: true, delivery: true },
    { min: 5000, quotes: 3, pv: true, po: true, delivery: true },
  ],
  supplierRequiredFields: ['tax_id', 'rccm', 'address'],
  checklist: {
    '*': ['supporting_doc'],
    perdiem: ['attendance_list', 'id_document', 'voucher'],
    voyage: ['transport_proof', 'mission_order'],
    achat: ['invoice_no', 'po_ref', 'delivery_ref'],
  },
  agingDays: 90,
  creditNoteRatioPct: 5,
  payrollVariationPct: 20,
  incompatibleRights: [['creation_fournisseur', 'paiement'], ['saisie_paie', 'validation_paie'], ['saisie_ecriture', 'validation_ecriture']],
  depreciationTolerancePct: 5,
  inventoryMaxAgeDays: 365,
  stockVarianceTolerancePct: 2,
  similarityThreshold: 0.9,
  weekendIsUnusual: true,
};

export interface AnomalyDraft {
  rule_code: string;
  rule_name: string;
  description: string;      // langage simple
  explanation: string;      // pourquoi la règle s'est déclenchée (valeurs concrètes)
  severity: Severity;       // proposée, à confirmer par l'auditeur
  risk: string;
  amount: number | null;
  currency: string | null;
  record_ids: string[];
  op_uids: string[];
  missing_items: string[];
  limits: string;
  verification: string;
  fingerprint: string;
  sources: DataRow['source'][];
}

export interface RuleContext {
  rows: Record<string, DataRow[]>;
  params: RuleParams;
  mission: MissionInfo;
}

export interface RuleDef {
  code: string;
  name: string;
  library: 'commun' | 'asbl' | 'entreprise';
  description: string;
  risk: string;
  limits: string;
  verification: string;
  severity: Severity;
  datasets: string[];
  run(ctx: RuleContext, emit: Emit): void;
}

export type Emit = (a: {
  rows: DataRow[];
  explanation: string;
  amount: number | null;
  currency: string | null;
  missing_items?: string[];
  severity?: Severity;
}) => void;

const LEVELS: Severity[] = ['faible', 'moderee', 'elevee', 'critique'];

export function proposeSeverity(base: Severity, amount: number | null, materiality: number | null): Severity {
  if (amount === null || !materiality || materiality <= 0) return base;
  const i = LEVELS.indexOf(base);
  if (Math.abs(amount) >= materiality) return LEVELS[Math.min(3, i + 1)];
  if (Math.abs(amount) < materiality * 0.05 && i > 0) return LEVELS[i - 1];
  return base;
}

export function fingerprint(code: string, recordIds: string[], extra = ''): string {
  return createHash('sha256').update(`${code}|${[...recordIds].sort().join(',')}|${extra}`).digest('hex').slice(0, 32);
}

export interface EngineResult {
  anomalies: AnomalyDraft[];
  executed: { code: string; name: string; count: number; skipped?: string }[];
}

export function runRules(rules: RuleDef[], ctx: RuleContext, enabled?: string[]): EngineResult {
  const anomalies: AnomalyDraft[] = [];
  const executed: EngineResult['executed'] = [];
  for (const rule of rules) {
    if (enabled && !enabled.includes(rule.code)) continue;
    const missing = rule.datasets.filter((d) => !(ctx.rows[d]?.length));
    if (missing.length === rule.datasets.length) {
      executed.push({ code: rule.code, name: rule.name, count: 0, skipped: `Données non importées : ${missing.join(', ')}` });
      continue;
    }
    let count = 0;
    rule.run(ctx, (a) => {
      const ids = a.rows.map((r) => r.id);
      anomalies.push({
        rule_code: rule.code,
        rule_name: rule.name,
        description: rule.description,
        risk: rule.risk,
        limits: rule.limits,
        verification: rule.verification,
        explanation: a.explanation,
        amount: a.amount,
        currency: a.currency,
        record_ids: ids,
        op_uids: [...new Set(a.rows.map((r) => r.op_uid))],
        missing_items: a.missing_items ?? [],
        severity: proposeSeverity(a.severity ?? rule.severity, a.amount, ctx.mission.materiality),
        fingerprint: fingerprint(rule.code, ids, (a.missing_items ?? []).join('|')),
        sources: a.rows.map((r) => r.source),
      });
      count++;
    });
    executed.push({ code: rule.code, name: rule.name, count });
  }
  return { anomalies, executed };
}
