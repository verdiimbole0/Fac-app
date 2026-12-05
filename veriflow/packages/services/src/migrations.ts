// Migrations du schéma. Ne JAMAIS modifier une migration publiée : en ajouter une nouvelle.
// Modèle documenté dans docs/MODELE_DONNEES.md.

/** Tables d'entités synchronisables : colonnes communes + `data` JSON validé par zod côté service. */
export const ENTITY_TABLES = [
  'organizations', 'memberships', 'missions', 'projects', 'funders', 'budget_lines', 'assessments', 'samples',
  'imports', 'records', 'corrections', 'anomalies', 'findings', 'action_plans', 'attachments', 'report_templates',
  'reports', 'org_settings',
] as const;
export type EntityTable = typeof ENTITY_TABLES[number];

const COMMON = `
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  mission_id TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  created_by TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT,
  deleted_by TEXT,
  server_seq INTEGER,
  data TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(data))`;

const entity = (name: string, extra = '', indexes: string[] = []) => `
CREATE TABLE ${name} (${COMMON}${extra ? ',\n' + extra : ''});
CREATE INDEX ix_${name}_org ON ${name}(org_id, deleted_at);
CREATE INDEX ix_${name}_mission ON ${name}(mission_id) WHERE mission_id IS NOT NULL;
CREATE INDEX ix_${name}_seq ON ${name}(server_seq);
${indexes.join('\n')}`;

const M1 = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  email TEXT,
  password_hash TEXT NOT NULL,
  is_system_admin INTEGER NOT NULL DEFAULT 0,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_login_at TEXT,
  data TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(data))
);

${entity('organizations')}
${entity('memberships', 'user_id TEXT NOT NULL, role TEXT NOT NULL', ['CREATE UNIQUE INDEX ux_memberships ON memberships(org_id, user_id) WHERE deleted_at IS NULL;'])}
${entity('missions')}
${entity('projects')}
${entity('funders')}
${entity('budget_lines')}
${entity('assessments', 'control_code TEXT NOT NULL', ['CREATE UNIQUE INDEX ux_assessments ON assessments(mission_id, control_code) WHERE deleted_at IS NULL;'])}
${entity('samples')}
${entity('imports')}
${entity('records', 'dataset TEXT NOT NULL, row_key TEXT NOT NULL, import_id TEXT', [
  'CREATE UNIQUE INDEX ux_records ON records(mission_id, dataset, row_key);',
  'CREATE INDEX ix_records_dataset ON records(mission_id, dataset) WHERE deleted_at IS NULL;',
])}
${entity('corrections', 'record_id TEXT NOT NULL', ['CREATE INDEX ix_corrections_record ON corrections(record_id);'])}
${entity('anomalies', 'fingerprint TEXT NOT NULL, rule_code TEXT NOT NULL, status TEXT NOT NULL', [
  'CREATE UNIQUE INDEX ux_anomalies ON anomalies(mission_id, fingerprint);',
  'CREATE INDEX ix_anomalies_status ON anomalies(mission_id, status);',
])}
${entity('findings')}
${entity('action_plans', 'finding_id TEXT', ['CREATE INDEX ix_actions_finding ON action_plans(finding_id);'])}
${entity('attachments', 'owner_type TEXT, owner_id TEXT, sha256 TEXT NOT NULL, size INTEGER NOT NULL', ['CREATE INDEX ix_attachments_owner ON attachments(owner_type, owner_id);'])}
${entity('report_templates')}
${entity('reports')}
${entity('org_settings', 'key TEXT NOT NULL', ['CREATE UNIQUE INDEX ux_org_settings ON org_settings(org_id, key);'])}

-- Journal d'audit : ajout seul, chaîné par empreintes (toute modification ultérieure est détectable).
CREATE TABLE audit_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  user_id TEXT,
  org_id TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  details TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);
CREATE INDEX ix_audit_org ON audit_log(org_id, seq);
CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log est en ajout seul'); END;
CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log est en ajout seul'); END;

-- Synchronisation : file des modifications locales à pousser, état et conflits (jamais d'écrasement silencieux).
CREATE TABLE change_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  tbl TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  org_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX ix_change_org ON change_log(org_id, seq);

CREATE TABLE sync_state (
  org_id TEXT PRIMARY KEY,
  server_url TEXT NOT NULL,
  last_pull_seq INTEGER NOT NULL DEFAULT 0,
  last_push_at TEXT,
  last_pull_at TEXT,
  last_error TEXT,
  data TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(data))
);

-- Version serveur connue de chaque entité (base de comparaison optimiste lors de l'envoi).
CREATE TABLE sync_base (
  tbl TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  PRIMARY KEY (tbl, entity_id)
);

CREATE TABLE sync_conflicts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  tbl TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  local TEXT NOT NULL,
  remote TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  resolved_at TEXT,
  resolution TEXT,
  resolved_by TEXT
);
CREATE INDEX ix_conflicts_open ON sync_conflicts(org_id, resolved_at);
`;

export const MIGRATIONS: string[] = [M1];
