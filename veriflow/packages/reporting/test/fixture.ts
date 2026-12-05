import { summarizeImpacts } from '@veriflow/core';
import type { MemoFinding, MemoInput } from '../src';

// Données entièrement FICTIVES (démonstration / tests).
const ops = (n: number, base: number, prefix: string) => Array.from({ length: n }, (_, i) => ({
  op_uid: `${prefix}-${String(i + 1).padStart(4, '0')}`, ref: `PC-${prefix}-${i + 1}`, date: `2026-0${(i % 9) + 1}-1${i % 9}`,
  third_party: `Fournisseur fictif ${(i % 7) + 1}`, description: `Dépense fictive n° ${i + 1} — fournitures et prestations`, amount: base + i * 13.37, source: `demo.xlsx / Feuille1 / ligne ${i + 2}`,
}));

const mk = (number: number, section: 'I' | 'II', title: string, operations: ReturnType<typeof ops>, extra: Partial<MemoFinding> = {}): MemoFinding => ({
  id: `F${number}`, number, section, title, category: section === 'I' ? 'financiere' : 'controle_interne', process: 'Trésorerie',
  operations_count: operations.length, impact_amount: Math.round(operations.reduce((t, o) => t + (o.amount ?? 0), 0) * 100) / 100, impact_status: 'valide',
  causes: ['Archivage défaillant des pièces justificatives (absence de dossier complet par opération).', 'Pièces conservées hors du bureau et non centralisées à temps.', 'Absence de suivi des pièces demandées dans le cadre de l\'audit.'],
  risks: ['Dépenses fictives, non éligibles ou surévaluées non détectées.', 'Impossibilité de vérifier la réalité, la période et la valeur monétaire des dépenses.'],
  consequences: ['Dépenses considérées comme non justifiées et potentiellement inéligibles.', 'Limitation de l\'étendue des travaux d\'audit pouvant conduire à une réserve.'],
  recommendations: [{ text: 'Transmettre sans délai les pièces des opérations listées en annexe pour revue complémentaire.', priority: 'haute' }, { text: 'Mettre en place un archivage centralisé avec un dossier complet par opération.', priority: 'moyenne' }],
  management_comment: '', operations, inherent_risk_level: 'elevee', residual_risk_level: null, ...extra,
});

export function sampleMemo(manyFindings = 12): MemoInput {
  const shared = ops(3, 400, 'SH');
  const findings: MemoFinding[] = [mk(1, 'I', 'Dépenses non justifiées', [...ops(29, 1000, 'A1'), ...shared])];
  for (let i = 2; i <= manyFindings + 1; i++) findings.push(mk(i, 'II', `Faiblesse fictive n° ${i} — paiements effectués sans pièce probante complète`, i === 2 ? shared : ops(2 + (i % 5), 200 * i, `B${i}`)));
  const impact = summarizeImpacts(findings.map((f) => ({ id: f.id, number: f.number, section: f.section, impact_amount: f.impact_amount, impact_status: f.impact_status, operations: f.operations.map((o) => ({ op_uid: o.op_uid, amount: o.amount ?? 0 })) })));
  return {
    organization: { name: 'ONG DÉMO FICTIVE', typeLabel: 'ASBL / ONG' },
    mission: { reference: 'DEMO-2026-01', title: 'Audit fictif de démonstration', period_start: '2026-01-01', period_end: '2026-09-30', currency: 'USD', objectives: 'Démonstration.', scope: 'Projets fictifs.' },
    projects: Array.from({ length: 30 }, (_, i) => `PROJET FICTIF ${String.fromCharCode(65 + (i % 26))}${i + 1}`),
    findings, impact,
    processes: [{ name: 'Trésorerie', objectives: ['Protéger les fonds'], expected: ['Rapprochements mensuels'], observed: ['Rapprochements trimestriels'], tests: ['Inspection de 12 rapprochements : 4 exceptions'], weaknesses: ['Rapprochements tardifs'], risks: ['Erreurs non détectées'], improvements: ['Rapprochement mensuel revu'], ratings: { efficace: 1, partiellement_efficace: 2 } }],
    actions: [{ finding: 1, action: 'Centraliser l\'archivage', owner: 'RAF', due: '2026-12-31', status: 'Planifiée', priority: 'Haute' }],
    limitations: ['Échantillon non statistique : les résultats ne peuvent pas être extrapolés.'],
    generatedAt: '2026-11-03T10:00:00Z',
  };
}
