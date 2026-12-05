# VERIFLOW — Limites connues (version 1.0.0)

Cette liste est volontairement exhaustive. Chaque point est un écart assumé, non une fonction présentée comme livrée.

## Fonctions

| # | Limite | Conséquence / contournement |
|---|---|---|
| L1 | **Assistance IA sans connecteur.** La pseudonymisation réversible et le point d'extension (`host.ai`) existent, mais aucun fournisseur n'est branché et l'option reste désactivée. | Aucune donnée ne quitte le poste vers une IA. Un connecteur devra être développé, revu et testé avant activation. |
| L2 | **Pas d'export du journal d'audit** en fichier signé. | La vérification d'intégrité se fait dans l'application ; les sauvegardes chiffrées servent de référence externe. |
| L3 | **Pas de mise à jour automatique** (`publish: null`). | Choix délibéré pour un poste hors ligne ; procédure manuelle dans `INSTALLATION_WINDOWS.md` §4. |
| L4 | Une **restauration** remplace les données métier mais **conserve** le coffre de clés et les comptes du poste. | Un compte présent uniquement dans la sauvegarde ne peut pas se connecter tant qu'il n'est pas recréé sur le poste. |
| L5 | Les pièces jointes supprimées côté poste restent stockées (chiffrées) sur le serveur : **pas de purge des pièces orphelines**. | Volume disque du serveur ; aucune exposition supplémentaire (contenu chiffré, accès contrôlé par organisation). |
| L6 | Certains messages de notification (« toasts ») restent affichés jusqu'à leur expiration, même après correction de l'erreur. | Gêne visuelle uniquement. |
| L7 | Le rendu du mémorandum via LibreOffice (conversion PDF/PNG) n'est testé que là où LibreOffice est installé ; il est **ignoré sur la CI Windows**. | La structure DOCX est vérifiée partout ; le rendu visuel a été contrôlé sous Linux. |
| L8 | Pas de test automatisé d'**arrêt brutal** (processus tué pendant une écriture). | Mesures en place : WAL, transactions, `integrity_check` au démarrage. |

## Sécurité et architecture

| # | Limite | Conséquence / contournement |
|---|---|---|
| S1 | Le serveur utilise **une base SQLCipher unique** pour toutes les organisations (et non une base par organisation). L'isolation est assurée par la couche service. | Une faille dans cette couche pourrait exposer plusieurs organisations. Tests d'isolation en place ; à couvrir par le test d'intrusion. |
| S2 | **Installateurs non signés** tant qu'aucun certificat Authenticode n'est fourni. | SmartScreen avertit ; vérifier l'empreinte SHA-256 publiée. Procédure de signature : `INSTALLATION_WINDOWS.md` §3. |
| S3 | **Linux sans trousseau** : la clé locale n'est protégée que par le mot de passe (Argon2id). | Avertissement affiché ; choisir un mot de passe long. Sous Windows, DPAPI s'ajoute. |
| S4 | Le compteur d'échecs de déverrouillage local applique une **temporisation**, pas un verrouillage définitif ; une copie du fichier attaquée hors ligne n'est freinée que par Argon2id (et DPAPI sous Windows). | Mot de passe robuste obligatoire (12 caractères, complexité). |
| S5 | Un administrateur disposant de la clé de la base peut **reconstruire une chaîne d'audit cohérente**. | Comparer avec les journaux des sauvegardes conservées hors du poste. |
| S6 | Les documents **exportés** (DOCX) ne sont plus chiffrés. | À ranger dans un emplacement protégé ; documenté dans le guide d'administration. |
| S7 | `npm audit` (production) : **7 vulnérabilités modérées** dans la chaîne d'`exceljs` (`archiver`, `glob`, `rimraf`, `uuid`, `zip-stream`…). | Acceptées : VERIFLOW n'utilise d'`exceljs` que la lecture et l'écriture de classeurs ; `uuid` n'est appelé qu'en v4 sans tampon fourni, `glob` jamais avec une entrée utilisateur. À suivre à chaque version. |
| S8 | `npm audit` (développement) : **1 vulnérabilité élevée** dans `tar`, utilisé par `electron-builder`/`node-gyp` à la construction. | N'est pas livré dans l'application ; les dépendances sont installées avec `--ignore-scripts`. |
| S9 | Le scan dynamique **HawkScan (StackHawk)** n'a pas pu être exécuté : aucune clé `HAWK_API_KEY` n'est configurée. | Les tests dynamiques internes (en-têtes, CSRF, XSS, traversée, robustesse) le remplacent partiellement. |
| S10 | **Aucun test d'intrusion indépendant** n'a été réalisé. | **Recommandé avant toute mise en production avec des données réelles.** |
