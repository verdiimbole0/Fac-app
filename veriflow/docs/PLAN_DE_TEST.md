# VERIFLOW — Plan de test

Chaque exigence du §17 du cahier des charges est reliée à un test automatisé (fichier indiqué). Résultats réels : `docs/TEST_REPORT.md`.

| Exigence | Type | Fichier de test |
|---|---|---|
| Création d'une ASBL / d'une entreprise, référentiel proposé puis confirmé | intégration | `packages/services/test/rpc.test.ts` |
| Création, cycle de statuts et clôture d'une mission | intégration | `packages/services/test/rpc.test.ts` |
| Questionnaires, cotation conception / mise en œuvre / efficacité, échantillons | intégration | `packages/services/test/rpc.test.ts` |
| Bibliothèque de contrôles (socle, ASBL, entreprise ; champs obligatoires) | unitaire | `packages/core/test/controls.test.ts` |
| Import CSV/XLSX valide, invalide, réimport sans doublon, provenance | unitaire + intégration | `packages/core/test/import.test.ts`, `rpc.test.ts` |
| Sécurité des fichiers (macro, zip bomb, exécutable renommé, taille) | unitaire | `packages/core/test/filesafety.test.ts` |
| Déclenchement de **chaque** règle d'anomalie (cas positif et négatif) | unitaire | `packages/core/test/rules.test.ts` |
| Faux positifs / statuts / justification obligatoire / fusion / historique | intégration | `rpc.test.ts` |
| Une opération liée à plusieurs constats, dédoublonnage des montants | unitaire + intégration | `packages/core/test/amounts.test.ts`, `rpc.test.ts` |
| Matrice de risques configurable | unitaire | `packages/core/test/risk.test.ts` |
| Plan d'action, retest, clôture | intégration | `rpc.test.ts` |
| Génération DOCX, structure fidèle au modèle, tableaux natifs, en-têtes répétés, ouverture LibreOffice, rendu PNG | non-régression | `packages/reporting/test/memo.test.ts` |
| Personnalisation / modèle importé non écrasé | intégration | `packages/reporting/test/memo.test.ts` |
| Chiffrement base (sans clé = refus), pièces chiffrées, échec sûr | sécurité | `packages/services/test/storage.test.ts` |
| Journal d'audit append-only et détection d'altération | sécurité | `storage.test.ts` |
| Sauvegarde / restauration / altération / corruption | intégration | `storage.test.ts` |
| Migrations de schéma (base vide → courante, idempotence) | intégration | `storage.test.ts` |
| Permissions de chaque rôle | sécurité | `packages/services/test/permissions.test.ts` |
| Synchronisation, conflits, suppression, isolation des organisations | intégration | `apps/server/test/server.test.ts` |
| Authentification serveur (Argon2id, MFA TOTP, anti-brute-force, révocation appareil, CSRF) | sécurité | `apps/server/test/server.test.ts` |
| Performance (≥ 20 000 opérations : import + règles) | performance | `packages/core/test/perf.test.ts` |
| Concurrence (écritures simultanées, verrou) | technique | `storage.test.ts` |
| Récupération après arrêt brutal (processus tué pendant écriture) | technique | `storage.test.ts` |
| Démarrage de l'application **réseau coupé** (`unshare -n`) et parcours complet | E2E | `tests/e2e/desktop.e2e.mjs` |
| Application web en ligne (navigateur → serveur) | E2E | `tests/e2e/web.e2e.mjs` |
| Installation Windows | packaging | CI `windows-latest` (`.github/workflows/veriflow-windows.yml`) — à exécuter sur Windows |
