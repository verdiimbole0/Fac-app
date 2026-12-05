// Schémas de validation (zod) de toutes les entrées de l'API. Toute donnée venant de l'UI, du réseau ou d'un fichier
// est considérée comme non fiable. Les objets inconnus sont rejetés (strict) pour éviter l'injection de champs.
import { z } from 'zod';
import {
  ACCOUNTING_FRAMEWORKS, ACTION_STATUSES, ANOMALY_STATUSES, ANSWERS, FINDING_CATEGORIES, FINDING_STATUSES, IMPACT_STATUSES,
  MISSION_STATUSES, MISSION_TYPES, ORG_TYPES, PRIORITIES, RATINGS, ROLES, SEVERITIES, TEST_TYPES,
} from '@veriflow/core';

const keys = <T extends Record<string, unknown>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const zEnum = <T extends Record<string, unknown>>(o: T) => z.enum(keys(o));

export const zId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'Identifiant invalide');
export const zText = (max = 2000) => z.string().trim().max(max);
export const zReq = (max = 300) => z.string().trim().min(1, 'Champ obligatoire').max(max);
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date AAAA-MM-JJ attendue').nullable();
export const zCurrency = z.string().regex(/^[A-Z]{3}$/, 'Code devise ISO à 3 lettres attendu');
export const zMoney = z.number().finite().gte(-1e13).lte(1e13);
export const zVersion = z.number().int().positive().optional();
export const zList = (max = 2000, n = 50) => z.array(zText(max)).max(n);
export const zBase64 = z.string().max(40 * 1024 * 1024).regex(/^[A-Za-z0-9+/=\r\n]*$/, 'Contenu encodé invalide');
export const zFileName = z.string().trim().min(1).max(255);
export const zRole = zEnum(ROLES);

/**
 * Schéma de MODIFICATION partielle : chaque champ devient optionnel SANS valeur par défaut.
 * (Avec zod 4, `.partial()` réapplique les défauts et écraserait les champs non transmis.)
 */
export function patchOf<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  const shape = Object.fromEntries(Object.entries(schema.shape).map(([k, f]) => [k, (f instanceof z.ZodDefault ? (f as z.ZodDefault<any>).unwrap() : f as z.ZodType).optional()]));
  // Typage : équivalent de `.partial()` (champs optionnels), sans le comportement « défauts » à l'exécution.
  return z.object(shape).strict() as unknown as ReturnType<z.ZodObject<T>['partial']>;
}

export const zOrgData = z.object({
  name: zReq(200),
  acronym: zText(50).default(''),
  type: zEnum(ORG_TYPES),
  profile: z.enum(['asbl', 'entreprise']),
  legal_form: zText(100).default(''),
  registration_no: zText(100).default(''),
  tax_id: zText(100).default(''),
  country: zText(100).default(''),
  city: zText(100).default(''),
  address: zText(300).default(''),
  sector: zText(200).default(''),
  framework: zEnum(ACCOUNTING_FRAMEWORKS).default('AUTRE'),
  framework_confirmed: z.boolean().default(false),
  currency: zCurrency.default('USD'),
  fiscal_year_start: z.string().regex(/^\d{2}-\d{2}$/).default('01-01'),
  size: zText(100).default(''),
  staff_count: z.number().int().min(0).max(10_000_000).nullable().default(null),
  governance: zText(2000).default(''),
  main_contacts: zText(1000).default(''),
  is_demo: z.boolean().default(false),
}).strict();
export type OrgData = z.infer<typeof zOrgData>;

export const zMissionData = z.object({
  reference: zReq(60),
  title: zReq(300),
  type: zEnum(MISSION_TYPES),
  status: zEnum(MISSION_STATUSES).default('preparation'),
  period_start: zDate.default(null),
  period_end: zDate.default(null),
  currency: zCurrency.default('USD'),
  materiality: zMoney.nullable().default(null),
  fx_rates: z.array(z.object({ currency: zCurrency, rate: z.number().positive().max(1e9) }).strict()).max(50).default([]),
  objectives: zText(5000).default(''),
  scope: zText(5000).default(''),
  exclusions: zText(5000).default(''),
  methodology: zText(5000).default(''),
  projects: z.array(zId).max(500).default([]),
  funders: z.array(zText(200)).max(100).default([]),
  team: z.array(z.object({ user_id: zId.nullable(), name: zText(200), role: zText(100) }).strict()).max(50).default([]),
  manager: zText(200).default(''),
  reviewer: zText(200).default(''),
  start_date: zDate.default(null),
  report_due: zDate.default(null),
  documents_requested: zList(500, 300).default([]),
  documents_received: zList(500, 300).default([]),
  limitations: zList(2000, 100).default([]),
  previous_recommendations: z.array(z.object({ text: zText(2000), status: zText(100), comment: zText(2000) }).strict()).max(300).default([]),
  executive_summary: zText(10000).default(''),
  overall_assessment: zText(10000).default(''),
  attention_points: zList(2000, 100).default([]),
}).strict();
export type MissionData = z.infer<typeof zMissionData>;

export const zProjectData = z.object({
  code: zReq(60), name: zReq(300), funder: zText(200).default(''), agreement_ref: zText(100).default(''),
  start: zDate.default(null), end: zDate.default(null), budget: zMoney.nullable().default(null), currency: zCurrency.default('USD'),
  eligibility_rules: zText(5000).default(''), notes: zText(5000).default(''),
}).strict();

export const zFunderData = z.object({ name: zReq(200), country: zText(100).default(''), requirements: zText(5000).default(''), contacts: zText(1000).default('') }).strict();

export const zAssessmentData = z.object({
  answers: z.record(z.string().max(50), z.object({ answer: zEnum(ANSWERS), comment: zText(2000).default(''), documents: zList(300, 20).default([]) }).strict()).default({}),
  design: zEnum(RATINGS).default('non_teste'),
  implementation: zEnum(RATINGS).default('non_teste'),
  operating: zEnum(RATINGS).default('non_teste'),
  test_types: z.array(zEnum(TEST_TYPES)).max(8).default([]),
  test_procedure: zText(5000).default(''),
  test_result: zText(5000).default(''),
  sample_id: zId.nullable().default(null),
  exceptions_count: z.number().int().min(0).max(1e7).default(0),
  conclusion: zText(5000).default(''),
  inherent_probability: z.number().int().min(1).max(5).nullable().default(null),
  inherent_impact: z.number().int().min(1).max(5).nullable().default(null),
  residual_probability: z.number().int().min(1).max(5).nullable().default(null),
  residual_impact: z.number().int().min(1).max(5).nullable().default(null),
  residual_validated_by: zText(200).default(''),
  attachment_ids: z.array(zId).max(100).default([]),
  performed_by: zText(200).default(''),
  performed_at: zDate.default(null),
}).strict();

export const zSampleData = z.object({
  name: zReq(200), population: zText(1000).default(''), population_size: z.number().int().min(0).max(1e9).nullable().default(null),
  method: z.enum(['aleatoire', 'systematique', 'jugement', 'monetaire', 'exhaustif']).default('jugement'),
  size: z.number().int().min(0).max(1e7).default(0), selection_criteria: zText(2000).default(''),
  items: z.array(z.object({ ref: zText(200), record_id: zId.nullable().default(null), result: z.enum(['conforme', 'exception', 'non_teste']).default('non_teste'), comment: zText(1000).default('') }).strict()).max(10000).default([]),
  conclusion: zText(5000).default(''),
}).strict();

const zRec = z.object({ text: zText(4000), priority: zEnum(PRIORITIES).default('moyenne') }).strict();
export const zFindingData = z.object({
  number: z.number().int().min(1).max(100000).nullable().default(null),
  section: z.enum(['I', 'II']),
  title: zReq(500),
  category: zEnum(FINDING_CATEGORIES).default('controle_interne'),
  process: zText(200).default(''),
  criteria: zText(5000).default(''),
  condition: zText(10000).default(''),
  causes: zList(4000, 30).default([]),
  risks: zList(4000, 30).default([]),
  consequences: zList(4000, 30).default([]),
  recommendations: z.array(zRec).max(30).default([]),
  impact_amount: zMoney.nullable().default(null),
  impact_status: zEnum(IMPACT_STATUSES).default('non_valide'),
  record_ids: z.array(zId).max(20000).default([]),
  anomaly_ids: z.array(zId).max(20000).default([]),
  inherent_probability: z.number().int().min(1).max(5).nullable().default(null),
  inherent_impact: z.number().int().min(1).max(5).nullable().default(null),
  residual_probability: z.number().int().min(1).max(5).nullable().default(null),
  residual_impact: z.number().int().min(1).max(5).nullable().default(null),
  residual_validated: z.boolean().default(false),
  severity: zEnum(SEVERITIES).default('moderee'),
  management_comment: zText(10000).default(''),
  management_response: zText(10000).default(''),
  owner: zText(200).default(''),
  due_date: zDate.default(null),
  status: zEnum(FINDING_STATUSES).default('brouillon'),
  attachment_ids: z.array(zId).max(200).default([]),
  reviewer: zText(200).default(''),
  reviewed_at: z.string().max(40).nullable().default(null),
  ai_assisted: z.boolean().default(false),
}).strict();
export type FindingData = z.infer<typeof zFindingData>;

export const zActionData = z.object({
  action: zReq(4000), owner: zText(200).default(''), due_date: zDate.default(null), priority: zEnum(PRIORITIES).default('moyenne'),
  status: zEnum(ACTION_STATUSES).default('a_planifier'), implementation_note: zText(5000).default(''),
  retest_date: zDate.default(null), retest_result: zText(5000).default(''), retest_by: zText(200).default(''),
  attachment_ids: z.array(zId).max(100).default([]),
}).strict();
export type ActionData = z.infer<typeof zActionData>;

export const zAnomalyStatus = zEnum(ANOMALY_STATUSES);
export const zSeverity = zEnum(SEVERITIES);

export const zRange = z.object({
  headerRow: z.number().int().min(1).max(1000).default(1),
  lastRow: z.number().int().min(1).max(10_000_000).nullable().default(null),
  firstCol: z.number().int().min(1).max(500).default(1),
  lastCol: z.number().int().min(1).max(500).nullable().default(null),
}).strict();
export const zMapping = z.record(z.string().max(60), z.number().int().min(0).max(500).nullable());
