# VERIFLOW — Rapport d'audit de sécurité (version 1.0.0)

> **Ce rapport ne déclare pas l'application « sans faille ».** Il rend compte d'un audit **interne**, réalisé par l'équipe de développement, avec ses méthodes et ses limites. Un **test d'intrusion indépendant** reste nécessaire avant toute mise en production avec des données réelles (§6).

## 1. Périmètre

- Application de bureau Electron : processus principal, pont IPC, interface React, coffre de clés, sauvegardes, client de synchronisation, empaquetage Windows et Linux.
- Couche services commune : base SQLCipher, migrations, autorisations, journal d'audit, pièces jointes, import de fichiers.
- Serveur Fastify : authentification, MFA TOTP, sessions, CSRF, API, synchronisation des postes, service de l'interface web.
- Dépendances et dépôt Git (secrets).

Référentiel de menaces : `THREAT_MODEL.md` (M1 à M22).

## 2. Méthode

| Méthode | Détail |
|---|---|
| Revue manuelle du code | chaque route du serveur, chaque canal IPC, chaque méthode de service (contrôle de rôle et d'organisation), parseurs de fichiers, cryptographie, gestion des erreurs |
| Confrontation documentation ↔ code | chaque affirmation de sécurité des guides a été vérifiée dans le code ; les écarts ont été **corrigés dans le code**, pas dans la documentation |
| Tests dynamiques | tests d'intégration du serveur (requêtes forgées, corps surdimensionnés, en-têtes malformés), E2E de l'application réelle réseau coupé, E2E navigateur + serveur + poste |
| Recherche de secrets | historique Git complet et arborescence : mots de passe, clés, certificats, jetons |
| Analyse des dépendances | `npm audit` (production et développement) |
| Exécutable installé | lancement avec options de débogage, `ELECTRON_RUN_AS_NODE` ; installation silencieuse NSIS et MSI sur la CI Windows |
| Scan DAST HawkScan | **non exécuté** : pas de clé `HAWK_API_KEY` dans l'environnement |

## 3. Vulnérabilités et défauts trouvés, puis corrigés

Chaque correction est couverte par un test automatisé qui échouait ou n'existait pas avant (voir `TEST_REPORT.md`).

| # | Gravité | Constat | Correction | Preuve |
|---|---|---|---|---|
| V1 | Élevée | **Brute force du second facteur** : les codes TOTP erronés n'entraient pas dans le compteur d'échecs. | Même verrouillage progressif que le mot de passe, entrée `auth.failed` (facteur `totp`) au journal. | `server.test.ts` : 5 codes erronés → 423 |
| V2 | Élevée | **Debug distant de l'exécutable installé** : `--remote-debugging-port` / `--inspect` permettaient de piloter une session déverrouillée. | Refus de ces options dans la version installée (sortie code 1) ; fusibles Electron (pas de `RUN_AS_NODE`, `NODE_OPTIONS`, inspection). | test de fumée AppImage ; CI Windows sur l'exécutable installé |
| V3 | Élevée | **Points d'entrée de test** activables par variable d'environnement dans l'application installée. | Actifs seulement si `VERIFLOW_E2E=1` **et** application non empaquetée. | test de fumée |
| V4 | Moyenne | **Sauvegarde et restauration sans réauthentification** (contrairement à la documentation) : une session déverrouillée sans surveillance permettait d'exfiltrer une sauvegarde. | Mot de passe du compte exigé et vérifié dans le processus principal. | E2E bureau : sauvegarde refusée avec un mauvais mot de passe |
| V5 | Moyenne | **Actions du poste non journalisées** : déverrouillage, récupération, nouvelle clé, sauvegarde, restauration, exports, association. | Entrées d'audit côté poste (`auth.unlock`, `auth.recovery`, `backup.create`, `backup.restore`, `export.*`, `sync.link`…). | E2E bureau : entrées présentes, chaîne intègre après restauration |
| V6 | Moyenne | **« Ouvrir dans Word »** ouvrait le fichier exporté sans le revérifier : un fichier substitué (exécutable renommé `.docx`) aurait été lancé. | Contrôle complet du fichier (signature, DOCX valide, sans macro/ActiveX/objet/lien externe) juste avant l'ouverture. | E2E bureau : `piege.docx` refusé |
| V7 | Moyenne | **Corps de requête jusqu'à 36 Mio** acceptés sur toutes les routes, y compris la connexion non authentifiée. | 1 Mio par défaut ; 36 Mio seulement sur les routes de fichiers authentifiées ; taille des pièces bornée à 25 Mio. | `server.test.ts` : 2 Mio sur la connexion → 413 |
| V8 | Moyenne | **Changement de mot de passe** sans révocation des autres sessions. | Révocation de toutes les autres sessions de l'utilisateur. | `server.test.ts` |
| V9 | Faible | **Erreurs 500** sur cookie mal encodé, en-tête `Origin` invalide (`null`) et URL mal encodée (risque de fuite d'informations et de bruit dans les journaux). | Décodages protégés ; `Origin` invalide → 403 ; cookie invalide → 401. | `server.test.ts` (robustesse) |
| V10 | Fonctionnel / sécurité | La **synchronisation du poste** passait par la session réseau de l'interface, dont toutes les requêtes sont bloquées ; la contourner aurait affaibli le cloisonnement. | Session réseau distincte, réservée au processus principal ; l'interface reste sans accès réseau. | E2E web-sync ; E2E bureau (requête externe de la page bloquée) |
| V11 | Fonctionnel | Validation des identifiants trop stricte (format UUID v4) rejetant des identifiants réels ; un second poste ne pouvait pas **rejoindre** une organisation existante. | Validation par expression régulière stricte du format réel ; parcours « Rejoindre » avec rôle serveur recalculé ; organisation inconnue refusée. | `server.test.ts` (synchronisation) ; E2E web-sync |
| V12 | Faible | Une surcharge de dépendance (`tar`) cassait `node-gyp` sous Windows et incitait à exécuter les scripts d'installation tiers. | Surcharge retirée ; installation `--ignore-scripts` avec binaires natifs préconstruits. | CI Windows verte |

## 4. Contrôles vérifiés sans défaut

- **Chiffrement au repos** : base SQLCipher illisible sans clé, aucun en-tête SQLite en clair ; pièces AES-256-GCM avec empreinte vérifiée ; échec sûr sans clé (`storage.test.ts`, E2E).
- **Autorisations** : contrôle de rôle et d'organisation dans la couche service pour chaque méthode ; appels forgés refusés (`workflow.test.ts`, `sync.test.ts`, `server.test.ts`).
- **Isolation des organisations** sur le serveur (`server.test.ts`).
- **Sessions web** : cookie `__Host-` HttpOnly, Secure, SameSite=Strict ; CSRF obligatoire ; contrôle d'`Origin` ; message identique pour un identifiant inconnu ; verrouillage après 5 échecs.
- **XSS** : contenu actif saisi affiché comme texte, aucun script exécuté (E2E web) ; CSP stricte.
- **Traversée de répertoire** sur le service de fichiers statiques (`server.test.ts`).
- **Fichiers importés** : macros, bombes zip, chemins `../`, exécutables renommés refusés ; formules neutralisées (`core.test.ts`).
- **Journal d'audit** : ajout seul, altération détectée (`storage.test.ts`).
- **Sauvegardes** : altération et mauvaise phrase de passe refusées, aucune donnée perdue (`storage.test.ts`, E2E).
- **Synchronisation** : aucun écrasement silencieux, empreinte des pièces vérifiée, poste révoqué ou membre retiré refusé immédiatement.
- **Journaux du serveur** : aucun mot de passe journalisé (E2E web-sync).
- **Secrets** : l'historique Git ne contient que des mots de passe fictifs de test et le vecteur public de la RFC 6238. `.env.example` ne contient aucune valeur secrète. Aucun certificat dans le dépôt.

## 5. Risques résiduels

Détail dans `KNOWN_LIMITATIONS.md` (S1 à S10). Principaux :

1. Base unique côté serveur : l'isolation repose sur la couche service.
2. Installateurs non signés tant qu'aucun certificat n'est fourni.
3. Poste compromis par un logiciel malveillant pendant une session déverrouillée : les données sont lisibles (limite de toute application locale).
4. Linux sans trousseau : clé protégée par le seul mot de passe.
5. Dépendances : 7 vulnérabilités modérées acceptées (chaîne `exceljs`) et 1 élevée de construction (`tar`), non livrée.
6. Scan DAST HawkScan non exécuté (pas de clé `HAWK_API_KEY`).

## 6. Recommandation : test d'intrusion indépendant

Avant toute mise en production avec des données réelles, faire réaliser par un prestataire indépendant :

- **Serveur et interface web** (boîte grise, comptes de chaque rôle dans deux organisations) : isolation multi-organisation, contournement d'autorisation sur `/api/v1/rpc/*` et les routes de synchronisation, sessions, CSRF, MFA, limitation de débit, téléversement de pièces.
- **Application de bureau** : extraction de données d'un poste volé (avec et sans DPAPI), attaques sur le coffre de clés et les sauvegardes, tentatives d'exécution de code via des fichiers importés et le mémorandum, détournement de l'exécutable installé.
- **Configuration de production** : TLS, proxy inverse, droits du compte de service, gestion de la clé maître.
- Un scan DAST automatisé (par exemple HawkScan avec une clé valide) à chaque version.
