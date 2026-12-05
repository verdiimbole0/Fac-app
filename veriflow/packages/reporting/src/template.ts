// Paramètres du modèle « Veriflow — Mémorandum » (reproduction du modèle de référence). Tout est modifiable.

export const OPTIONAL_SECTIONS = {
  synthese: 'Synthèse exécutive',
  appreciation_ci: 'Appréciation globale du contrôle interne',
  matrice_risques: 'Matrice des risques',
  analyse_processus: 'Analyse détaillée par processus',
  points_attention: 'Points d\'attention complémentaires',
  recommandations_prioritaires: 'Recommandations prioritaires',
  plan_action: 'Plan d\'action du management',
  suivi_anterieur: 'Suivi des recommandations antérieures',
  limites: 'Limites de l\'examen et documents non reçus',
  synthese_montants: 'Synthèse des impacts financiers (sans double comptage)',
  annexes_operations: 'Annexes des opérations et pièces justificatives',
  analyse_complementaire: 'Annexe — Analyse complémentaire du dispositif de contrôle interne',
} as const;
export type OptionalSection = keyof typeof OPTIONAL_SECTIONS;

export interface TemplateSettings {
  name: string;
  firmName: string;
  logoPng?: string | null;           // base64 (PNG/JPEG) — fourni par l'utilisateur
  headerText: string;
  title: string;
  coverSubtitle: string;
  confidentialityNotice: string;
  provisionalNotice: string;
  recipient: string;
  subject: string;
  place: string;
  letterDate: string | null;         // AAAA-MM-JJ ; null = date de génération
  salutation: string;
  transmissionText: string;
  validatingAuthority: string;
  signatories: string[];
  footerText: string;
  colors: { accent: string; primary: string; total: string; border: string; muted: string };
  showManagementComment: boolean;
  sectionITitle: string;
  sectionIITitle: string;
  findingsTitle: string;
  nonCumulativeNote: string;
  backCover: boolean;
  backCoverColor: string;
  sections: OptionalSection[];       // sections optionnelles incluses, dans l'ordre
  locale: string;
}

export const DEFAULT_TEMPLATE: TemplateSettings = {
  name: 'Veriflow — Mémorandum (modèle de référence)',
  firmName: '',
  logoPng: null,
  headerText: 'Mémorandum d\'audit — Partenaire',
  title: 'MÉMORANDUM D\'AUDIT',
  coverSubtitle: 'Projets audités',
  confidentialityNotice: 'DOCUMENT PROVISOIRE — DIFFUSION RESTREINTE',
  provisionalNotice: 'Ne constitue pas le rapport officiel d\'audit ; seul le rapport final validé fera foi.',
  recipient: 'Directeur Pays',
  subject: 'Concerne : Transmission du mémo de l\'audit',
  place: 'Kinshasa',
  letterDate: null,
  salutation: 'Monsieur,',
  transmissionText: 'Nous avons le plaisir de vous transmettre un mémorandum provisoire présentant les principales conclusions issues de notre audit. Veuillez noter que ce document ne constitue pas un rapport officiel ; il s\'agit d\'une synthèse temporaire des observations fondées sur les informations et documents qui nous ont été communiqués. Son contenu est partiel et indicatif et ne doit en aucun cas être diffusé ni servir de base à des décisions ou conclusions. Seul le rapport final, dûment validé par {{AUTORITE}}, fera foi et sera considéré comme la référence officielle.',
  validatingAuthority: '…',
  signatories: ['Managing Director', 'Expert-comptable'],
  footerText: 'Document provisoire — diffusion restreinte',
  colors: { accent: 'C91B2C', primary: '182232', total: 'D9D9D9', border: 'A6A6A6', muted: '595959' },
  showManagementComment: true,
  sectionITitle: 'I. CONSTATATIONS FINANCIÈRES – Opérations non justifiées',
  sectionIITitle: 'II. CONSTATS LIÉS AUX FAIBLESSES DU CONTRÔLE INTERNE',
  findingsTitle: 'Constats d\'audit',
  nonCumulativeNote: 'NB : une même opération peut présenter plusieurs manquements et figurer dans plusieurs annexes ; les impacts financiers de la section II ne sont donc pas cumulables. Montants = montants en {{DEVISE}} repris des annexes.',
  backCover: false,
  backCoverColor: '9C1C29',
  sections: ['synthese_montants', 'annexes_operations', 'analyse_complementaire'],
  locale: 'fr-FR',
};

const HEX = /^[0-9A-Fa-f]{6}$/;
/** Valide et complète des paramètres partiels (valeurs non fiables venant de l'UI ou d'une base). */
export function normalizeTemplate(p: Partial<TemplateSettings> | null | undefined): TemplateSettings {
  const t: TemplateSettings = { ...DEFAULT_TEMPLATE, ...(p ?? {}), colors: { ...DEFAULT_TEMPLATE.colors, ...(p?.colors ?? {}) } };
  for (const k of Object.keys(t.colors) as (keyof TemplateSettings['colors'])[]) if (!HEX.test(t.colors[k])) t.colors[k] = DEFAULT_TEMPLATE.colors[k];
  if (!HEX.test(t.backCoverColor)) t.backCoverColor = DEFAULT_TEMPLATE.backCoverColor;
  t.sections = (Array.isArray(t.sections) ? t.sections : []).filter((s): s is OptionalSection => s in OPTIONAL_SECTIONS);
  t.signatories = (Array.isArray(t.signatories) ? t.signatories : []).map(String).slice(0, 6);
  if (t.letterDate && !/^\d{4}-\d{2}-\d{2}$/.test(t.letterDate)) t.letterDate = null;
  return t;
}
