// Rôles et permissions (moindre privilège). Appliqués dans la couche service, jamais seulement dans l'UI.

export const ROLES = {
  admin_systeme: 'Administrateur système',
  admin_org: 'Administrateur organisation',
  chef_mission: 'Chef de mission',
  auditeur: 'Auditeur',
  reviseur: 'Réviseur / superviseur',
  contributeur_management: 'Contributeur management',
  lecteur: 'Lecteur',
} as const;
export type Role = keyof typeof ROLES;

export const PERMISSIONS = {
  'org.read': 'Consulter l\'organisation',
  'org.manage': 'Créer / modifier l\'organisation',
  'members.manage': 'Gérer les membres et rôles',
  'mission.read': 'Consulter les missions',
  'mission.manage': 'Créer / modifier les missions',
  'mission.close': 'Finaliser / archiver une mission',
  'controls.manage': 'Gérer la bibliothèque de contrôles',
  'assessment.edit': 'Remplir questionnaires et tests',
  'import.run': 'Importer des données',
  'rules.run': 'Lancer la détection d\'anomalies',
  'rules.configure': 'Paramétrer les règles et seuils',
  'anomaly.triage': 'Traiter les alertes',
  'finding.edit': 'Rédiger les constats',
  'finding.validate': 'Valider les constats (réviseur)',
  'management.respond': 'Répondre en tant que management',
  'action.edit': 'Gérer les plans d\'action',
  'action.retest': 'Réaliser le retest',
  'report.generate': 'Générer les mémorandums',
  'templates.manage': 'Gérer les modèles Word',
  'attachment.add': 'Joindre des pièces',
  'audit.read': 'Consulter le journal d\'audit',
  'backup.manage': 'Sauvegarder / restaurer',
  'settings.manage': 'Paramètres généraux',
  'trash.purge': 'Purger la corbeille',
  'sync.manage': 'Configurer la synchronisation',
  'ai.configure': 'Configurer l\'assistance IA',
  'ai.use': 'Utiliser l\'assistance IA',
} as const;
export type Permission = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as Permission[];
const READ: Permission[] = ['org.read', 'mission.read'];
const AUDIT_WORK: Permission[] = [
  ...READ, 'assessment.edit', 'import.run', 'rules.run', 'anomaly.triage', 'finding.edit', 'action.edit',
  'attachment.add', 'report.generate', 'ai.use',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin_systeme: ALL,
  admin_org: ALL.filter((p) => p !== 'trash.purge' && p !== 'backup.manage'),
  chef_mission: [...AUDIT_WORK, 'mission.manage', 'mission.close', 'rules.configure', 'controls.manage', 'templates.manage', 'action.retest', 'audit.read', 'sync.manage'],
  auditeur: AUDIT_WORK,
  reviseur: [...AUDIT_WORK, 'finding.validate', 'action.retest', 'mission.close', 'audit.read'],
  contributeur_management: [...READ, 'management.respond', 'attachment.add'],
  lecteur: READ,
};

export function can(role: Role | undefined | null, perm: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}

/** Champs qu'un contributeur management peut modifier sur un constat / plan d'action. */
export const MANAGEMENT_FINDING_FIELDS = ['management_comment', 'management_response'] as const;
export const MANAGEMENT_ACTION_FIELDS = ['status', 'implementation_note'] as const;
