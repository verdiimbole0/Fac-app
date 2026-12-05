# VERIFLOW — Modèle de données

Source de vérité : `packages/services/src/migrations.ts` (migrations versionnées, exécutées dans une transaction). Ce document en est la description fonctionnelle.

## 1. Stockage

| Où | Fichier | Chiffrement |
|---|---|---|
| Poste | `data/veriflow.db` | SQLCipher (AES-256) — clé aléatoire de 256 bits, enveloppée (voir `ADMIN_SECURITY_GUIDE.md`) |
| Poste | `data/attachments/<uuid>` | AES-256-GCM par pièce (clé dérivée HKDF), empreinte SHA-256 vérifiée à la lecture |
| Poste | `data/keystore.json` | ne contient que des enveloppes chiffrées de la clé (jamais la clé ni le mot de passe) |
| Serveur | `veriflow-server.db` | SQLCipher — clé = HKDF(clé maître serveur, « veriflow:server-db ») |
| Serveur | `veriflow-control.db` | SQLCipher — clé = HKDF(clé maître serveur, « veriflow:control-db ») : sessions, postes, secrets TOTP |
| Serveur | `attachments/<uuid>` | AES-256-GCM, comme sur le poste |

Le serveur utilise **une base unique pour toutes les organisations** ; l'isolation est appliquée par la couche service, qui vérifie l'appartenance et le rôle à chaque requête (voir `KNOWN_LIMITATIONS.md`).

## 2. Colonnes communes des entités métier

Toutes les entités synchronisables partagent ces colonnes :

| Colonne | Rôle |
|---|---|
| `id` | identifiant aléatoire de 128 bits (format UUID) |
| `org_id` | organisation propriétaire (clé d'isolation) |
| `mission_id` | mission de rattachement, le cas échéant |
| `version` | version optimiste (≥ 1), incrémentée à chaque modification : sert à détecter les conflits |
| `created_at` / `created_by`, `updated_at` / `updated_by` | traçabilité |
| `deleted_at` / `deleted_by` | suppression logique (corbeille restaurable) |
| `server_seq` | numéro d'ordre attribué par le serveur (curseur de réception) |
| `data` | contenu métier JSON validé par un schéma zod (`packages/services/src/schemas.ts`), contrainte `json_valid` |

## 3. Entités

| Table | Contenu | Colonnes propres / contraintes |
|---|---|---|
| `organizations` | identité, type, profil, référentiel comptable (confirmé ou non), devise, gouvernance | — |
| `memberships` | appartenance d'un utilisateur à une organisation | `user_id`, `role` (7 rôles) ; unique (org, utilisateur) ; **non synchronisée** (droits gérés par chaque côté) |
| `missions` | référence, intitulé, type, statut, période, objectifs, périmètre, équipe, recommandations antérieures… | — |
| `projects`, `funders`, `budget_lines` | projets, bailleurs, lignes budgétaires | — |
| `assessments` | évaluation d'un contrôle de la bibliothèque dans une mission (conception, test, efficacité, risques) | `control_code` ; unique (mission, contrôle) |
| `samples` | échantillons de test | — |
| `imports` | fichier importé : nom, empreinte, correspondance de colonnes, comptes acceptés/rejetés | — |
| `records` | lignes de données importées, par jeu de données (opérations, tiers, paie, etc.) | `dataset`, `row_key`, `import_id` ; unique (mission, jeu, clé de ligne) → réimport sans doublon |
| `corrections` | correction justifiée d'une donnée importée (la donnée d'origine est conservée) | `record_id` |
| `anomalies` | indicateur produit par une règle, à investiguer — jamais une conclusion | `fingerprint`, `rule_code`, `status` ; unique (mission, empreinte) → une détection relancée ne crée pas de doublon |
| `findings` | constats (22 champs : condition, critère, cause, conséquence, montants, risque, recommandation, réponse du management…) | — |
| `action_plans` | plans d'action et suivi | `finding_id` |
| `attachments` | métadonnées des pièces jointes (le contenu est dans le magasin chiffré) | `owner_type`, `owner_id`, `sha256`, `size` |
| `report_templates` | modèles Word importés (conservés intacts) et paramètres de présentation | — |
| `reports` | mémorandums générés (historique) | — |
| `org_settings` | paramètres par organisation (règles actives, seuils, contrôles désactivés…) | `key` ; unique (org, clé) |

## 4. Tables techniques

| Table | Rôle |
|---|---|
| `meta` | version du schéma et métadonnées |
| `users` | comptes : identifiant, nom, empreinte Argon2id du mot de passe, administrateur système, compteur d'échecs, verrouillage, désactivation |
| `audit_log` | journal **en ajout seul** (déclencheurs refusant UPDATE/DELETE), chaîné : `hash = SHA-256(prev_hash + contenu)` ; vérifiable depuis Paramètres > Journal d'audit |
| `change_log` | file des modifications locales à envoyer (alimentée dans la même transaction que la modification) |
| `sync_state` | par organisation associée : adresse du serveur, curseur de réception, jeton d'appareil (dans la base chiffrée), dernière erreur |
| `sync_base` | dernière version connue du serveur pour chaque ligne (détection des conflits) |
| `sync_conflicts` | conflits non résolus : versions locale et serveur conservées jusqu'à décision explicite |

Côté serveur, `veriflow-control.db` contient `sessions` (empreinte SHA-256 du jeton, jeton anti-CSRF, dates), `devices` (empreinte du jeton d'appareil, organisation, révocation) et `mfa` (secret TOTP, dernier pas utilisé pour l'anti-rejeu).

## 5. Règles d'intégrité métier

- Montants : un même montant n'est jamais compté deux fois dans les totaux d'impact (dédoublonnage par opération source, `packages/core/src/amounts.ts`).
- Statuts d'anomalie et de constat : transitions contrôlées ; certains statuts exigent une justification écrite (10 caractères minimum).
- Toute création, modification, suppression ou restauration est tracée dans `audit_log` avec l'utilisateur et l'organisation.
