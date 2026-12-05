// Gestion des impacts financiers sans double comptage.
// « Une même opération peut présenter plusieurs manquements et figurer dans plusieurs annexes ;
//   les impacts financiers ne sont donc pas cumulables. » (modèle de référence)
import { round2 } from './format';
import type { ImpactStatus, MemoSection } from './types';

export interface FindingImpact {
  id: string;
  number?: number | null;
  section: MemoSection;
  impact_amount: number | null;
  impact_status: ImpactStatus;
  operations: { op_uid: string; amount: number }[];
}

export interface ImpactSummary {
  /** Somme brute des impacts de tous les constats quantifiés (NON cumulable : information). */
  gross: number;
  /** Part de la somme brute portant sur des opérations communes à plusieurs constats. */
  overlapping: number;
  /** Montant unique à risque, calculé sur les opérations distinctes des constats validés. */
  uniqueConfirmed: number;
  /** Montant unique sur les opérations distinctes, tous constats quantifiés (validés ou non). */
  uniqueAll: number;
  /** Nombre de constats sans montant quantifié. */
  unquantifiedCount: number;
  /** Total de la section I (constatations financières), avec indicateur de chevauchement interne. */
  sectionITotal: number;
  sectionIUnique: number;
  sharedOperations: { op_uid: string; findings: string[]; amount: number }[];
  /** Constats quantifiés sans opération rattachée : montant ajouté une fois (non dédoublonnable). */
  unlinkedAmount: number;
  warnings: string[];
}

export function summarizeImpacts(findings: FindingImpact[]): ImpactSummary {
  const quantified = findings.filter((f) => f.impact_status !== 'non_quantifie' && typeof f.impact_amount === 'number');
  const gross = round2(quantified.reduce((t, f) => t + (f.impact_amount ?? 0), 0));
  const byOp = new Map<string, { findings: Set<string>; amount: number; validated: boolean }>();
  let unlinked = 0; let unlinkedValidated = 0;
  for (const f of quantified) {
    if (!f.operations.length) { unlinked += f.impact_amount ?? 0; if (f.impact_status === 'valide') unlinkedValidated += f.impact_amount ?? 0; continue; }
    for (const op of f.operations) {
      const e = byOp.get(op.op_uid) ?? { findings: new Set<string>(), amount: 0, validated: false };
      e.findings.add(f.id);
      e.amount = Math.max(e.amount, Math.abs(op.amount));
      if (f.impact_status === 'valide') e.validated = true;
      byOp.set(op.op_uid, e);
    }
  }
  const uniqueLinked = [...byOp.values()].reduce((t, e) => t + e.amount, 0);
  const uniqueConfirmed = round2([...byOp.values()].filter((e) => e.validated).reduce((t, e) => t + e.amount, 0) + unlinkedValidated);
  const uniqueAll = round2(uniqueLinked + unlinked);
  const sharedOperations = [...byOp.entries()].filter(([, e]) => e.findings.size > 1)
    .map(([op_uid, e]) => ({ op_uid, findings: [...e.findings], amount: round2(e.amount) }));
  const overlapping = round2(Math.max(0, gross - uniqueAll));

  const s1 = quantified.filter((f) => f.section === 'I');
  const sectionITotal = round2(s1.reduce((t, f) => t + (f.impact_amount ?? 0), 0));
  const s1ops = new Map<string, number>(); let s1unlinked = 0;
  for (const f of s1) { if (!f.operations.length) s1unlinked += f.impact_amount ?? 0; for (const op of f.operations) s1ops.set(op.op_uid, Math.max(s1ops.get(op.op_uid) ?? 0, Math.abs(op.amount))); }
  const sectionIUnique = round2([...s1ops.values()].reduce((a, b) => a + b, 0) + s1unlinked);

  const warnings: string[] = [];
  if (sharedOperations.length) warnings.push(`${sharedOperations.length} opération(s) rattachée(s) à plusieurs constats : les montants des constats ne sont pas cumulables (chevauchement potentiel ${overlapping.toLocaleString('fr-FR')}).`);
  if (Math.abs(sectionITotal - sectionIUnique) > 0.01 && s1.some((f) => f.operations.length)) warnings.push('Des opérations figurent dans plusieurs constats de la section I : le total de la section I contient un chevauchement.');
  if (unlinked > 0) warnings.push('Certains constats quantifiés ne sont rattachés à aucune opération : leur montant ne peut pas être dédoublonné.');
  const unquantifiedCount = findings.length - quantified.length;
  if (unquantifiedCount) warnings.push(`${unquantifiedCount} constat(s) non quantifié(s).`);
  const notValidated = quantified.filter((f) => f.impact_status !== 'valide').length;
  if (notValidated) warnings.push(`${notValidated} impact(s) non encore validé(s) : exclus du montant unique confirmé.`);

  return { gross, overlapping, uniqueConfirmed, uniqueAll, unquantifiedCount, sectionITotal, sectionIUnique, sharedOperations, unlinkedAmount: round2(unlinked), warnings };
}
