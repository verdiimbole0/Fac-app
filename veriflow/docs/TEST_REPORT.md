# VERIFLOW — Rapport de tests (version 1.0.0)

Tous les résultats ci-dessous proviennent d'**exécutions réelles**. Rien n'est simulé : les E2E pilotent l'application Electron réelle et un vrai serveur HTTPS, avec un vrai navigateur Chromium. Les captures d'écran et les résultats bruts sont dans `tests/e2e/screenshots/` (`desktop-results.json`, `web-sync-results.json`, `run-all-summary.json`).

## 1. Synthèse

| Campagne | Environnement | Résultat |
|---|---|---|
| Construction (web, bureau, serveur) + vérification des types | Linux | ✔ |
| Tests unitaires et d'intégration (vitest) | Linux | **150 / 150** réussis, 0 ignoré |
| Tests unitaires et d'intégration (vitest) | Windows (CI) | **149 réussis, 1 ignoré** (rendu LibreOffice, absent de la machine) |
| E2E application de bureau, **réseau coupé** (`unshare -n`) | Linux | **24 / 24** étapes |
| E2E application de bureau | Windows (CI) | **23 / 23** étapes |
| E2E en ligne : serveur HTTPS + navigateur + poste synchronisé | Linux et Windows (CI) | **15 / 15** étapes |
| Test de fumée de l'application **empaquetée** | Linux | **4 / 4** vérifications |
| Installateurs NSIS + MSI, **installation silencieuse réelle** et lancement | Windows (CI) | ✔ |
| `npm audit --omit=dev --audit-level=high` | Windows (CI) | ✔ (0 élevée, 0 critique ; 7 modérées acceptées) |

Commande unique (construction, typage, vitest, deux E2E) : `npm run e2e` (`tests/e2e/run-all.mjs`). Dernière exécution locale : **code de sortie 0**.

CI Windows (`.github/workflows/veriflow-windows.yml`, `windows-latest`) : exécution `47550769143` sur le commit `35e4e1b` — **toutes les étapes réussies**.

## 2. Tests unitaires et d'intégration

| Fichier | Tests | Couverture |
|---|---|---|
| `packages/core/test/rules.test.ts` | 99 | **chacune des 47 règles** : un cas positif et un cas négatif ; empreinte stable (pas de doublon) ; règle ignorée et signalée si les données manquent ; gravité relevée au-delà du seuil ; conversion de devise documentée |
| `packages/core/test/core.test.ts` | 16 | formats (montants, dates) ; bibliothèque de contrôles (12 domaines, attributs, ASBL / entreprise, référentiel proposé jamais imposé) ; import (correspondance, rejets motivés, provenance, formules neutralisées) ; sécurité des fichiers (macros, chemins dangereux, exécutable renommé, bombe zip) ; impacts sans double comptage ; matrice de risques ; rôles ; pseudonymisation |
| `packages/reporting/test/memo.test.ts` | 5 | structure fidèle au modèle de référence ; options d'affichage ; échappement XML ; modèle importé jamais modifié ; **rendu LibreOffice** (PDF puis PNG) |
| `packages/services/test/storage.test.ts` | 9 | base SQLCipher (mauvaise clé et absence de clé refusées, base en clair refusée) ; migrations ; journal d'audit (ajout seul, altération détectée) ; pièces chiffrées ; coffre de clés (mot de passe + coffre système, récupération, temporisation, mode sans coffre) ; sauvegarde / restauration / altération ; TOTP (vecteur RFC 6238) |
| `packages/services/test/workflow.test.ts` | 5 | flux complet organisation → mission → import → règles → anomalies → constats → plans d'action **avec séparation des rôles** ; conflit d'édition ; corbeille et purge avec réauthentification ; données de démonstration ; erreurs publiques sans détail technique |
| `packages/services/test/sync.test.ts` | 4 | envoi et réception sans perte ; modification concurrente → conflit, jamais d'écrasement ; résolution « garder la version serveur » ; refus serveur (rôle, autre organisation, données invalides) |
| `packages/services/test/perf.test.ts` | 1 | import et analyse de **20 000 opérations** |
| `apps/server/test/server.test.ts` | 11 | en-têtes de sécurité ; verrouillage après 5 échecs ; identifiant inconnu = mauvais mot de passe ; cookie, CSRF, révocation ; TOTP exigé et anti-rejeu ; isolation des organisations ; robustesse (2 Mio → 413, Origin `null` → 403, cookie mal encodé → 401, URL malformée < 500) ; verrouillage sur codes TOTP erronés ; révocation des sessions au changement de mot de passe ; traversée de répertoire ; scénario de synchronisation complet (association, second poste, conflit, pièce falsifiée refusée, autre organisation 403, membre retiré refusé, poste révoqué) |
| **Total** | **150** | |

## 3. E2E application de bureau (réseau coupé) — 24 / 24

Exécuté dans un espace de noms réseau sans aucune interface externe (`unshare -rn`, boucle locale seule) : l'application démarre et fonctionne entièrement hors ligne.

1. Écran de création du coffre au premier lancement
2. Mot de passe faible refusé
3. Création du compte administrateur, clé de récupération affichée une seule fois
4. Base chiffrée sur disque (aucun en-tête SQLite en clair)
5. Assistant de démarrage en 7 étapes : organisation et mission réelles
6. Import CSV : aperçu, correspondance, rejet motivé, import
7. Réimport du même fichier : aucun doublon
8. Détection d'anomalies, traitement avec justification obligatoire
9. Organisation de démonstration (fictive) créée par le pipeline réel
10. Tableau de bord
11. Évaluation d'un contrôle avec proposition de risque résiduel
12. Constats et impacts sans double comptage
13. Génération du mémorandum Word et export DOCX
14. « Ouvrir dans Word » refuse un contenu qui n'est pas un document Word sûr
15. Journal d'audit intègre
15 bis. Réinitialisation d'un mot de passe : saisie dans une fenêtre de l'application (longueur minimale, Échap, focus rendu) — ajoutée avec l'audit de l'interface (`AUDIT_DESIGN.md`)
16. Thème sombre
17. Page sans accès réseau : toute requête externe bloquée
18. Verrouillage, mot de passe erroné refusé, déverrouillage
19. Persistance après redémarrage
20. Récupération d'accès avec la clé de récupération
21. Sauvegarde chiffrée `.vfbak` (refusée avec un mauvais mot de passe de compte ; nom de l'organisation absent du fichier)
22. Journal d'audit : déverrouillages, récupération, sauvegarde et export tracés
23. Sauvegarde altérée refusée, données intactes ; restauration réelle (élément postérieur disparu, restauration tracée, chaîne intègre)

## 4. E2E en ligne et synchronisation — 15 / 15

1. Le serveur refuse de démarrer sans TLS ni dérogation explicite
2. Démarrage du serveur, base chiffrée
3. Interface web : en-têtes de sécurité et écran de connexion
4. Connexion refusée avec un mauvais mot de passe (message générique)
5. Connexion réussie : cookie HttpOnly + SameSite=Strict
6. Création en ligne d'une organisation et d'une mission (assistant)
7. Requête sans jeton anti-CSRF refusée
8. Contenu actif (XSS) saisi : affiché comme texte, jamais exécuté
9. Poste : création du coffre local
10. Poste : rejoindre l'organisation du serveur et recevoir ses données
11. Une modification faite sur le poste apparaît dans l'interface web
12. Modifications concurrentes : conflit présenté au poste, aucune donnée écrasée, résolution explicite
13. Travail hors ligne : serveur arrêté, saisie conservée, envoi au retour du serveur
14. Déconnexion web : session invalidée côté serveur
15. Journal d'audit serveur : connexions, association et envois tracés, chaîne intègre

## 5. Application empaquetée

**Linux** (`npm run dist:linux`, puis `tests/e2e/packaged-smoke.mjs` sur `release/linux-unpacked`) :

- `ELECTRON_RUN_AS_NODE=1` sans effet (fusible actif) ;
- `--remote-debugging-port` et `--inspect` refusés (code de sortie 1) ;
- l'application démarre normalement et reste ouverte.

**Windows** (CI, commit `35e4e1b`) :

- installateurs construits : `VERIFLOW-Setup-1.0.0.exe` (NSIS) et `VERIFLOW-1.0.0.msi` ;
- fusibles appliqués à `VERIFLOW.exe` ; **non signés** (aucun certificat fourni) ;
- **installation silencieuse NSIS** (`/S`) → `%LOCALAPPDATA%\Programs\VERIFLOW\VERIFLOW.exe` ; lancé avec `--remote-debugging-port` : refusé (code 1) ; lancé normalement : toujours ouvert après 15 s, dossier de données créé ;
- **installation silencieuse MSI** (`/qn`) → `C:\Program Files\VERIFLOW\VERIFLOW.exe`.

Empreintes SHA-256 de cette construction (`SHA256SUMS.txt`, artefact CI) :

```
23b3b75c4e3a449d00da839324912d39075572322fa75bf1f316ea19fe7deed2  VERIFLOW-Setup-1.0.0.exe
012a8bed41c9149d501aa2b023794e1283713595a5cd806e4ea52ba120c7b134  VERIFLOW-1.0.0.msi
```

Chaque construction produit des binaires différents : utilisez toujours le `SHA256SUMS.txt` publié avec les installateurs que vous distribuez.

## 6. Non testé ou partiellement testé

- Ouverture effective dans Microsoft Word : non automatisable sur la CI. Le DOCX est validé structurellement et rendu par LibreOffice.
- Arrêt brutal pendant une écriture (voir `KNOWN_LIMITATIONS.md` L8).
- Coffre système Windows (DPAPI) : aucun test dédié d'accès depuis un autre compte Windows.
- Scan DAST HawkScan : non exécuté (pas de clé `HAWK_API_KEY`).
- Test d'intrusion indépendant : **non réalisé, recommandé**.
