# VERIFLOW

Logiciel d'**évaluation du contrôle interne, de détection d'anomalies et de rédaction de mémorandums d'audit** pour les ONG, ASBL, projets financés par des bailleurs et entreprises. Il fonctionne **entièrement hors ligne** sur un PC Windows et peut, en option, se **synchroniser** avec un serveur en ligne (interface web identique).

> VERIFLOW produit des **indicateurs à investiguer**, jamais des conclusions automatiques : aucune fraude n'est imputée, aucune recommandation ni aucun montant n'est inventé. Les constats restent sous la responsabilité de l'auditeur.

## Fonctions

- **Organisations et missions** : assistant de démarrage en 7 étapes (proposition du référentiel comptable — SYSCOHADA, SYCEBNL, etc. — à confirmer), projets, bailleurs, lignes budgétaires, équipe, statuts.
- **Bibliothèque de 35 contrôles** : évaluation de la conception et de l'efficacité, types de tests, échantillons, cotation probabilité × impact, **proposition** de risque résiduel (modifiable).
- **Import CSV / XLSX** : aperçu, correspondance de colonnes, rejets motivés, réimport sans doublon, corrections justifiées (la donnée d'origine est conservée). 13 jeux de données (opérations, tiers, personnel, paie, avances, rapprochements, budget, ventes, dettes, stocks, immobilisations, habilitations, soldes).
- **47 règles de détection** déterministes et documentées (paiements en double, fractionnement, tiers partageant un compte bancaire, dépenses hors période, double financement…), seuils paramétrables, activation par organisation.
- **Anomalies** : filtres, fusion, statuts avec justification obligatoire, historique, transformation en constat.
- **Constats** (22 champs), **impacts financiers sans double comptage**, **plans d'action** et suivi.
- **Mémorandum Word** reproduisant fidèlement le modèle de référence (`reference/Memo_Audit_Projet app.docx`) : « Exporter en DOCX », « Ouvrir dans Word » ; import d'un modèle `.docx` personnel, jamais modifié.
- **Sécurité** : base chiffrée SQLCipher, pièces jointes chiffrées, mots de passe Argon2id, clé de récupération, verrouillage automatique, journal d'audit chaîné, 7 rôles, sauvegardes chiffrées.
- **En ligne (facultatif)** : serveur avec double authentification TOTP, sessions révocables, synchronisation des postes **sans écrasement silencieux** (conflits présentés champ par champ).
- Assistance IA : prévue mais **désactivée et sans connecteur** dans cette version (voir `docs/KNOWN_LIMITATIONS.md`).

## Démarrage rapide (développement)

Prérequis : Node.js 22 ou plus récent.

```bash
npm ci --ignore-scripts && node node_modules/electron/install.js
```

```bash
npm run start:desktop
```

```bash
npm test
```

```bash
npm run e2e
```

`npm run e2e` enchaîne construction, typage, tests unitaires et d'intégration, puis les scénarios de bout en bout (application de bureau réelle, réseau coupé ; serveur + navigateur + synchronisation d'un poste).

Serveur en ligne : voir `docs/INSTALLATION_WINDOWS.md` §4 et `.env.example`.

## Installateurs

| Plateforme | Commande | Résultat |
|---|---|---|
| Windows (sur Windows) | `npm run dist:win` | `release/VERIFLOW-Setup-<version>.exe` (NSIS) et `release/VERIFLOW-<version>.msi` |
| Linux | `npm run dist:linux` | `release/VERIFLOW-<version>-x86_64.AppImage` |

La chaîne GitHub Actions `.github/workflows/veriflow-windows.yml` construit et teste les installateurs Windows sur une machine Windows, puis publie les empreintes SHA-256. Signature de code : `docs/INSTALLATION_WINDOWS.md` §3.

## Organisation du dépôt

```
packages/core        domaine pur : contrôles, règles, risques, montants, import, sécurité des fichiers, permissions
packages/reporting   générateur DOCX natif (WordprocessingML) fidèle au modèle de référence
packages/services    base SQLCipher, migrations, API métier validée et autorisée, audit, pièces, sauvegardes, synchronisation
apps/web             interface React (poste et navigateur)
apps/desktop         application Electron sécurisée, coffre de clés, client de synchronisation, empaquetage
apps/server          serveur Fastify : authentification, MFA, sessions, API, synchronisation
tests/e2e            tests de bout en bout (Playwright)
docs/                conception, guides, audit de sécurité, rapport de tests
```

## Documentation

| Document | Contenu |
|---|---|
| `docs/GUIDE_UTILISATEUR.md` | utilisation pas à pas |
| `docs/INSTALLATION_WINDOWS.md` | installation, construction, signature, mises à jour, serveur |
| `docs/ADMIN_SECURITY_GUIDE.md` | administration et sécurité |
| `docs/BACKUP_RESTORE.md` | sauvegarde et restauration |
| `docs/ARCHITECTURE.md` · `docs/MODELE_DONNEES.md` | architecture technique, modèle de données |
| `docs/ANALYSE_MODELE_MEMO.md` | analyse du modèle Word de référence |
| `docs/THREAT_MODEL.md` | modèle de menace |
| `docs/SECURITY_AUDIT_REPORT.md` | audit de sécurité final, vulnérabilités trouvées et corrigées |
| `docs/TEST_REPORT.md` | rapport de tests (preuves de fonctionnement) |
| `docs/KNOWN_LIMITATIONS.md` | limites connues |

## Avertissement

Aucun logiciel n'est exempt de failles. VERIFLOW a fait l'objet d'un audit interne (`docs/SECURITY_AUDIT_REPORT.md`) ; **un test d'intrusion indépendant est recommandé** avant toute utilisation en production avec des données réelles.
