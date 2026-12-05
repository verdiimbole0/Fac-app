// Types et référentiels du domaine VERIFLOW (aucune E/S ici).

export const ORG_TYPES = {
  asbl_ong: 'ASBL / ONG',
  association: 'Association',
  fondation: 'Fondation',
  projet: 'Projet',
  entreprise_commerciale: 'Entreprise commerciale',
  entreprise_services: 'Entreprise de services',
  entreprise_industrielle: 'Entreprise industrielle',
  autre: 'Autre',
} as const;
export type OrgType = keyof typeof ORG_TYPES;

/** Profil de contrôle déduit du type d'organisation (modifiable). */
export type OrgProfile = 'asbl' | 'entreprise';
export function defaultProfile(t: OrgType): OrgProfile {
  return t.startsWith('entreprise') ? 'entreprise' : 'asbl';
}

export const ACCOUNTING_FRAMEWORKS = {
  SYCEBNL: 'SYCEBNL (OHADA — entités à but non lucratif)',
  SYSCOHADA: 'SYSCOHADA révisé',
  IFRS: 'IFRS',
  SECTORIEL: 'Référentiel sectoriel',
  AUTRE: 'Autre',
  NA: 'Non applicable',
} as const;
export type AccountingFramework = keyof typeof ACCOUNTING_FRAMEWORKS;

/** Pays de l'espace OHADA (pour proposer SYCEBNL/SYSCOHADA — à confirmer par l'utilisateur). */
export const OHADA_COUNTRIES = [
  'Bénin', 'Burkina Faso', 'Cameroun', 'Centrafrique', 'Comores', 'Congo', 'Côte d\'Ivoire', 'Gabon',
  'Guinée', 'Guinée-Bissau', 'Guinée équatoriale', 'Mali', 'Niger', 'RD Congo', 'Sénégal', 'Tchad', 'Togo',
];

/** Proposition de référentiel : jamais appliquée sans confirmation (framework_confirmed). */
export function suggestFramework(country: string, profile: OrgProfile): { framework: AccountingFramework; note: string } {
  const ohada = OHADA_COUNTRIES.some((c) => c.toLowerCase() === country.trim().toLowerCase());
  if (ohada && profile === 'asbl') {
    return {
      framework: 'SYCEBNL',
      note: 'Proposition : SYCEBNL pour une entité OHADA à but non lucratif. À confirmer selon la situation (exceptions, régimes particuliers, exigences du bailleur).',
    };
  }
  if (ohada) return { framework: 'SYSCOHADA', note: 'Proposition : SYSCOHADA révisé (espace OHADA). À confirmer.' };
  return { framework: 'AUTRE', note: 'Aucune proposition automatique hors espace OHADA : sélectionnez le référentiel applicable.' };
}

export const MISSION_TYPES = {
  revue_ci: 'Revue du contrôle interne',
  audit_financier: 'Audit financier',
  audit_projet: 'Audit de projet',
  audit_operationnel: 'Audit opérationnel',
  diagnostic: 'Diagnostic',
  suivi_recommandations: 'Suivi des recommandations',
} as const;
export type MissionType = keyof typeof MISSION_TYPES;

export const MISSION_STATUSES = {
  preparation: 'Préparation',
  en_cours: 'En cours',
  revue: 'Revue',
  finalisee: 'Finalisée',
  archivee: 'Archivée',
} as const;
export type MissionStatus = keyof typeof MISSION_STATUSES;
/** Transitions autorisées du statut de mission. */
export const MISSION_TRANSITIONS: Record<MissionStatus, MissionStatus[]> = {
  preparation: ['en_cours'],
  en_cours: ['revue', 'preparation'],
  revue: ['finalisee', 'en_cours'],
  finalisee: ['archivee', 'revue'],
  archivee: [],
};

/** Échelle de cotation des contrôles (configurable via paramètres, valeurs par défaut). */
export const RATINGS = {
  efficace: 'Efficace',
  partiellement_efficace: 'Partiellement efficace',
  inefficace: 'Inefficace',
  inexistant: 'Inexistant',
  non_teste: 'Non testé',
  non_applicable: 'Non applicable',
} as const;
export type Rating = keyof typeof RATINGS;

export const ANSWERS = {
  oui: 'Oui',
  non: 'Non',
  partiel: 'Partiellement',
  na: 'Non applicable',
  non_verifie: 'Non vérifié',
} as const;
export type Answer = keyof typeof ANSWERS;

export const TEST_TYPES = {
  inspection: 'Inspection documentaire',
  observation: 'Observation',
  entretien: 'Entretien',
  reexecution: 'Réexécution',
  rapprochement: 'Rapprochement',
  recalcul: 'Recalcul',
  analyse_donnees: 'Analyse de données',
  echantillon: 'Contrôle d\'un échantillon',
} as const;
export type TestType = keyof typeof TEST_TYPES;

export const COSO = {
  environnement: 'Environnement de contrôle',
  evaluation_risques: 'Évaluation des risques',
  activites_controle: 'Activités de contrôle',
  information_communication: 'Information et communication',
  pilotage: 'Activités de pilotage',
} as const;
export type CosoComponent = keyof typeof COSO;

export const ANOMALY_STATUSES = {
  nouvelle: 'Nouvelle',
  a_examiner: 'À examiner',
  en_verification: 'En cours de vérification',
  confirmee: 'Confirmée',
  non_confirmee: 'Non confirmée',
  exception_justifiee: 'Exception justifiée',
  transformee_constat: 'Transformée en constat',
  corrigee: 'Corrigée',
  cloturee: 'Clôturée',
} as const;
export type AnomalyStatus = keyof typeof ANOMALY_STATUSES;
export const ANOMALY_TRANSITIONS: Record<AnomalyStatus, AnomalyStatus[]> = {
  nouvelle: ['a_examiner', 'en_verification', 'non_confirmee', 'exception_justifiee', 'confirmee'],
  a_examiner: ['en_verification', 'confirmee', 'non_confirmee', 'exception_justifiee'],
  en_verification: ['confirmee', 'non_confirmee', 'exception_justifiee', 'a_examiner'],
  confirmee: ['transformee_constat', 'corrigee', 'en_verification'],
  non_confirmee: ['a_examiner'],
  exception_justifiee: ['a_examiner'],
  transformee_constat: ['corrigee'],
  corrigee: ['cloturee', 'en_verification'],
  cloturee: [],
};
/** Statuts qui exigent une justification écrite. */
export const ANOMALY_STATUSES_REQUIRING_JUSTIFICATION: AnomalyStatus[] = [
  'confirmee', 'non_confirmee', 'exception_justifiee', 'cloturee',
];

export const SEVERITIES = { critique: 'Critique', elevee: 'Élevée', moderee: 'Modérée', faible: 'Faible' } as const;
export type Severity = keyof typeof SEVERITIES;

export const FINDING_CATEGORIES = {
  financiere: 'Constatation financière',
  controle_interne: 'Faiblesse de contrôle interne',
  conformite: 'Conformité',
  operationnel: 'Opérationnel',
  informatique: 'Informatique',
  gouvernance: 'Gouvernance',
  autre: 'Autre',
} as const;
export type FindingCategory = keyof typeof FINDING_CATEGORIES;

/** Section du mémorandum : I (financière, montants cumulables) ou II (faiblesses CI, non cumulables). */
export type MemoSection = 'I' | 'II';

export const IMPACT_STATUSES = {
  non_valide: 'Non validé',
  valide: 'Validé',
  non_quantifie: 'Non quantifié',
} as const;
export type ImpactStatus = keyof typeof IMPACT_STATUSES;

export const FINDING_STATUSES = {
  brouillon: 'Brouillon',
  en_revue: 'En revue',
  valide: 'Validé par le réviseur',
  communique: 'Communiqué au management',
  clos: 'Clos',
} as const;
export type FindingStatus = keyof typeof FINDING_STATUSES;

export const ACTION_STATUSES = {
  a_planifier: 'À planifier',
  planifiee: 'Planifiée',
  en_cours: 'En cours',
  bloquee: 'Bloquée',
  realisee_attente: 'Réalisée — en attente de vérification',
  validee_cloturee: 'Validée / clôturée',
  rejetee_retest: 'Rejetée après retest',
} as const;
export type ActionStatus = keyof typeof ACTION_STATUSES;
export const ACTION_TRANSITIONS: Record<ActionStatus, ActionStatus[]> = {
  a_planifier: ['planifiee'],
  planifiee: ['en_cours', 'bloquee'],
  en_cours: ['realisee_attente', 'bloquee'],
  bloquee: ['en_cours', 'planifiee'],
  realisee_attente: ['validee_cloturee', 'rejetee_retest'],
  validee_cloturee: [],
  rejetee_retest: ['en_cours'],
};

export const PRIORITIES = { haute: 'Haute', moyenne: 'Moyenne', basse: 'Basse' } as const;
export type Priority = keyof typeof PRIORITIES;
