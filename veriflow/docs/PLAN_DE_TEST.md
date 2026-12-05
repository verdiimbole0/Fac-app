# VERIFLOW — Plan de test

Chaque exigence du §17 du cahier des charges est reliée à un test automatisé (fichier indiqué). Résultats réels : `docs/TEST_REPORT.md`.

| Exigence | Type | Fichier de test |
|---|---|---|
| Création d'une ASBL / d'une entreprise, référentiel proposé puis confirmé | intégration | `packages/services/test/workflow.test.ts` |
| Création, cycle de statuts et clôture d'une mission | intégration | `packages/services/test/workflow.test.ts` |
| Questionnaires, cotation conception / mise en œuvre / efficacité, échantillons | intégration | `packages/services/test/workflow.test.ts` |
| Bibliothèque de contrôles (socle, ASBL, entreprise ; champs obligatoires) | unitaire | `packages/core/test/core.test.ts` |
| Import CSV/XLSX valide, invalide, réimport sans doublon, provenance | unitaire + intégration | `packages/core/test/core.test.ts`, `workflow.test.ts` |
| Sécurité des fichiers (macro, zip bomb, exécutable renommé, taille) | unitaire | `packages/core/test/core.test.ts` |
| Déclenchement de **chaque** règle d'anomalie (cas positif et négatif) | unitaire | `packages/core/test/rules.test.ts` |
| Faux positifs / statuts / justification obligatoire / fusion / historique | intégration | `workflow.test.ts` |
| Une opération liée à plusieurs constats, dédoublonnage des montants | unitaire + intégration | `packages/core/test/core.test.ts`, `workflow.test.ts` |
| Matrice de risques configurable | unitaire | `packages/core/test/core.test.ts` |
| Plan d'action, retest, clôture | intégration | `workflow.test.ts` |
| Génération DOCX, structure fidèle au modèle, tableaux natifs, en-têtes répétés, ouverture LibreOffice, rendu PNG | non-régression | `packages/reporting/test/memo.test.ts` |
| Personnalisation / modèle importé non écrasé | intégration | `packages/reporting/test/memo.test.ts` |
| Chiffrement base (sans clé = refus), pièces chiffrées, échec sûr | sécurité | `packages/services/test/storage.test.ts` |
| Journal d'audit append-only et détection d'altération | sécurité | `storage.test.ts` |
| Sauvegarde / restauration / altération / corruption | intégration | `storage.test.ts` |
| Migrations de schéma (base vide → courante, idempotence) | intégration | `storage.test.ts` |
| Permissions des rôles (moindre privilège, séparation des rôles, appels forgés) | sécurité | `core.test.ts`, `workflow.test.ts`, `sync.test.ts` |
| Synchronisation, conflits, isolation des organisations | intégration | `packages/services/test/sync.test.ts`, `apps/server/test/server.test.ts` |
| Authentification serveur (Argon2id, MFA TOTP, anti-brute-force, révocation appareil, CSRF) | sécurité | `apps/server/test/server.test.ts` |
| Performance (≥ 20 000 opérations : import + règles) | performance | `packages/services/test/perf.test.ts` |
| Édition concurrente sans écrasement silencieux | technique | `workflow.test.ts`, `sync.test.ts` |
| Récupération après arrêt brutal | technique | **non automatisé** (`KNOWN_LIMITATIONS.md` L8) |
| Démarrage de l'application **réseau coupé** (`unshare -n`) et parcours complet | E2E | `tests/e2e/desktop.e2e.mjs` |
| Application web en ligne (navigateur → serveur) et synchronisation d'un poste | E2E | `tests/e2e/web-sync.e2e.mjs` |
| Application empaquetée (fusibles, refus du débogage) | packaging | `tests/e2e/packaged-smoke.mjs` |
| Installation Windows (NSIS, MSI) et lancement de l'exécutable installé | packaging | CI `windows-latest` (`.github/workflows/veriflow-windows.yml`) |
