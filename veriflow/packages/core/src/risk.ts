// Matrice de risques configurable (probabilité × impact). Le risque résiduel n'est jamais calculé
// automatiquement de façon définitive : une PROPOSITION est affichée avec sa méthode, puis validée par un humain.
import type { Rating, Severity } from './types';

export interface RiskMatrixConfig {
  /** Libellés des échelons de probabilité et d'impact (du plus faible au plus fort). */
  probabilityLabels: string[];
  impactLabels: string[];
  /** Seuils sur le score p×i (1..n²) : score ≥ seuil → niveau. */
  thresholds: { critique: number; elevee: number; moderee: number };
  /** Réduction d'échelons proposée selon l'efficacité du contrôle (paramètre visible et modifiable). */
  controlReduction: Partial<Record<Rating, number>>;
}

export const DEFAULT_RISK_MATRIX: RiskMatrixConfig = {
  probabilityLabels: ['Rare', 'Peu probable', 'Possible', 'Probable', 'Quasi certain'],
  impactLabels: ['Négligeable', 'Mineur', 'Modéré', 'Majeur', 'Critique'],
  thresholds: { critique: 16, elevee: 10, moderee: 5 },
  controlReduction: { efficace: 2, partiellement_efficace: 1, inefficace: 0, inexistant: 0, non_teste: 0, non_applicable: 0 },
};

export function riskLevel(p: number, i: number, cfg: RiskMatrixConfig = DEFAULT_RISK_MATRIX): Severity {
  const score = p * i;
  if (score >= cfg.thresholds.critique) return 'critique';
  if (score >= cfg.thresholds.elevee) return 'elevee';
  if (score >= cfg.thresholds.moderee) return 'moderee';
  return 'faible';
}

export interface ResidualProposal {
  probability: number;
  impact: number;
  level: Severity;
  method: string;
}

/**
 * Proposition de risque résiduel : la probabilité inhérente est réduite du nombre d'échelons configuré
 * pour l'efficacité opérationnelle retenue (l'impact est inchangé). Un contrôle non testé ne réduit rien.
 */
export function proposeResidual(inherentP: number, inherentI: number, operating: Rating, cfg: RiskMatrixConfig = DEFAULT_RISK_MATRIX): ResidualProposal {
  const red = cfg.controlReduction[operating] ?? 0;
  const p = Math.max(1, inherentP - red);
  return {
    probability: p,
    impact: inherentI,
    level: riskLevel(p, inherentI, cfg),
    method: `Proposition : probabilité inhérente ${inherentP} réduite de ${red} échelon(s) pour un contrôle « ${operating} » ; impact ${inherentI} inchangé. À valider par l'auditeur.`,
  };
}

export function matrixCells(cfg: RiskMatrixConfig = DEFAULT_RISK_MATRIX): { p: number; i: number; level: Severity }[] {
  const out: { p: number; i: number; level: Severity }[] = [];
  for (let p = 1; p <= cfg.probabilityLabels.length; p++) for (let i = 1; i <= cfg.impactLabels.length; i++) out.push({ p, i, level: riskLevel(p, i, cfg) });
  return out;
}
