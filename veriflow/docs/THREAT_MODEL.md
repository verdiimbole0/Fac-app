# VERIFLOW — Modèle de menace (STRIDE)

Ce document décrit les menaces retenues et les mesures **effectivement implémentées** dans cette version, avec le test qui les vérifie. Résultats de l'audit : `SECURITY_AUDIT_REPORT.md`. Limites : `KNOWN_LIMITATIONS.md`.

## 1. Actifs
| Actif | Sensibilité |
|---|---|
| Données d'audit (opérations, constats, montants, noms de bénéficiaires/employés, pièces d'identité) | Confidentielle — élevée |
| Pièces justificatives jointes | Confidentielle — élevée |
| Mémorandums générés | Confidentielle |
| Clé maître de la base locale, clé de récupération, phrase de passe de sauvegarde | Critique |
| Comptes, mots de passe, secrets TOTP, jetons d'appareil (serveur) | Critique |
| Journal d'audit | Intégrité critique |
| Clé maître serveur | Critique |

## 2. Acteurs de menace
1. **Voleur du poste / du disque** (accès hors ligne au fichier).
2. **Utilisateur local malveillant ou curieux** sur le même PC (autre session Windows).
3. **Utilisateur légitime d'une autre organisation** (serveur multi-clients).
4. **Utilisateur interne avec rôle limité** (lecteur, contributeur management) cherchant à élever ses droits.
5. **Attaquant réseau** (MITM, brute force, credential stuffing, énumération).
6. **Fichier piégé** fourni par l'entité auditée (XLSX/DOCX avec macros, zip bomb, chemins `../`, exécutable renommé).
7. **Contenu actif injecté** dans des champs texte (XSS dans l'UI Electron → tentative d'accès natif).
8. **Fournisseur IA externe** (fuite de données confidentielles ; menace future, aucun connecteur dans cette version).
9. **Administrateur cherchant à effacer ses traces**.

## 3. Frontières de confiance
- Renderer (non fiable : affiche des données importées) ↔ preload ↔ processus principal (fiable).
- Fichiers importés (non fiables) ↔ parseurs.
- Client (poste ou navigateur) ↔ serveur (Internet).
- Organisation A ↔ organisation B sur le serveur.
- Veriflow ↔ API IA externe (aucun connecteur dans cette version).

## 4. Scénarios et mesures
| # | STRIDE | Scénario | Mesures | Vérification |
|---|---|---|---|---|
| M1 | I | Vol du disque, lecture de la base | SQLCipher AES-256 ; clé enveloppée (mot de passe Argon2id + safeStorage/DPAPI) ; pièces AES-256-GCM | test : ouverture sans clé refusée ; en-tête non lisible ; recherche de chaînes en clair dans le fichier |
| M2 | I/E | Autre session Windows lit les fichiers | DPAPI lié à l'utilisateur ; mot de passe requis | conception ; documenté |
| M3 | S | Brute force du mot de passe local | Argon2id (m = 64 Mio, t = 3) ; après 5 échecs, temporisation croissante (30 s → 15 min) comptée dans le coffre de clés. Une copie du fichier attaquée hors ligne ne subit que le coût d'Argon2id (et DPAPI sous Windows) | test unitaire `storage.test.ts` ; E2E (mot de passe erroné refusé) |
| M4 | E | XSS dans un libellé importé → accès Node | React échappe par défaut, pas de `dangerouslySetInnerHTML` ; CSP `script-src 'self'` ; sandbox, contextIsolation, pas de nodeIntegration ; IPC liste blanche + zod | E2E web (libellé `<img onerror>` affiché en texte, aucun script exécuté) ; recherche dans le code |
| M5 | E | Rôle « lecteur » appelle une méthode d'écriture via l'IPC/HTTP | contrôle de permission dans la couche service pour chaque méthode | tests de permissions par rôle |
| M6 | I | Accès aux données d'une autre organisation (serveur) | base unique du serveur, **isolation dans la couche service** : chaque requête est filtrée par organisation après contrôle d'appartenance ; rôle recalculé à chaque requête ; identifiants aléatoires | tests d'isolation `server.test.ts` et `sync.test.ts` (autre organisation → 403) |
| M7 | T/D | Fichier piégé (macro, zip bomb, exécutable, path traversal) | signature binaire, liste blanche d'extensions, taille max, nb d'entrées et ratio de compression bornés, refus `vbaProject.bin`, noms de stockage aléatoires | tests unitaires dédiés |
| M8 | T | Injection SQL via champ ou nom de colonne de mapping | requêtes paramétrées, listes blanches de tables/colonnes, données importées en JSON | tests |
| M9 | R | Administrateur efface le journal | déclencheurs interdisant UPDATE/DELETE ; chaîne de hachage vérifiable ; actions du poste (déverrouillage, récupération, sauvegarde, restauration, export, association) journalisées ; sauvegardes hors poste comme référence externe | test de détection d'altération ; E2E (entrées présentes, chaîne intègre). Pas d'export du journal (limite connue) |
| M10 | S | Vol de session web / CSRF | cookie HttpOnly Secure SameSite=Strict, jeton haché en base, en-tête anti-CSRF requis, contrôle d'Origin, expiration, révocation d'appareil | tests serveur |
| M11 | S | Credential stuffing / énumération | limitation de débit IP et compte, messages génériques, temps constant, MFA TOTP | tests serveur |
| M12 | I | Écrasement silencieux lors de la synchro | versions optimistes ; conflits conservés ; aucun overwrite sans décision | tests de synchro |
| M13 | I | Fuite vers l'IA | **aucun connecteur IA dans cette version** : aucune donnée ne quitte le poste vers un fournisseur IA ; la pseudonymisation réversible existe pour un futur connecteur | test de pseudonymisation |
| M14 | I | Secrets dans le dépôt / les logs | `.gitignore`, `.env.example` vide, journaux sans secrets ni contenu de pièces, scan de secrets | scan dans l'audit final |
| M15 | D | Corruption de la base / arrêt brutal | WAL, transactions, migrations transactionnelles, `integrity_check` au démarrage et à la restauration, sauvegardes chiffrées testées | tests de migration et de restauration ; pas de test d'arrêt brutal automatisé |
| M16 | T | Sauvegarde altérée | AES-GCM (authentifié) + manifeste SHA-256 | test d'altération |
| M17 | E | Navigation du renderer vers un site distant / ouverture de fenêtre | `will-navigate` et `setWindowOpenHandler` bloqués ; protocole local ; toute requête réseau de la page bloquée ; synchronisation dans une session réseau séparée du processus principal | E2E (requête externe bloquée) |
| M18 | E | Prise de contrôle de l'application installée (`--remote-debugging-port`, `--inspect`, `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS`) | fusibles Electron ; refus des options de débogage dans la version installée ; points d'entrée de test inactifs hors développement | test de fumée de l'AppImage ; CI Windows (exécutable installé lancé avec `--remote-debugging-port` → code 1) |
| M19 | E/S | Session déverrouillée laissée sans surveillance : sauvegarde exfiltrée ou restauration malveillante | réauthentification par mot de passe pour sauvegarde, restauration, gestion des comptes, suppression d'organisation, nouvelle clé de récupération ; verrouillage automatique | E2E (sauvegarde refusée avec un mauvais mot de passe) |
| M20 | T | Document exporté remplacé par un fichier piégé avant « Ouvrir dans Word » | vérification du fichier (DOCX valide, sans macro, ActiveX, objet incorporé ni lien externe) juste avant l'ouverture | E2E (`piege.docx` au contenu exécutable refusé) |
| M21 | D | Requêtes surdimensionnées ou malformées vers le serveur | limite de 1 Mio (36 Mio sur les routes de fichiers authentifiées), taille des pièces bornée, en-têtes et URL malformés gérés sans erreur 500 | `server.test.ts` (robustesse) |
| M22 | S | Brute force du second facteur | les codes TOTP erronés comptent comme des échecs et verrouillent le compte ; anti-rejeu | `server.test.ts` |

## 5. Hypothèses et risques résiduels
- Un poste compromis par un logiciel malveillant exécuté sous la session de l'utilisateur pendant que Veriflow est déverrouillé peut lire les données (limite inhérente à toute application locale).
- La signature de code Windows nécessite un certificat que le propriétaire doit fournir.
- Sans coffre du système (Linux sans trousseau), la clé locale ne dépend que du mot de passe : sa robustesse est alors déterminante.
- Un administrateur disposant de la clé de la base peut réécrire une chaîne d'audit cohérente ; seules des copies externes (sauvegardes) permettent de le détecter.
- Le serveur utilise une base unique pour toutes les organisations : une faille dans la couche service pourrait exposer plusieurs organisations. Les tests d'isolation couvrent les chemins connus, pas l'ensemble des combinaisons.
- Aucun logiciel n'est exempt de failles. Un test d'intrusion indépendant est recommandé avant mise en production avec des données clients réelles.
