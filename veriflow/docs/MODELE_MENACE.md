# VERIFLOW — Modèle de menace (STRIDE)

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
8. **Fournisseur IA externe** (fuite de données confidentielles).
9. **Administrateur cherchant à effacer ses traces**.

## 3. Frontières de confiance
- Renderer (non fiable : affiche des données importées) ↔ preload ↔ processus principal (fiable).
- Fichiers importés (non fiables) ↔ parseurs.
- Client (poste ou navigateur) ↔ serveur (Internet).
- Organisation A ↔ organisation B sur le serveur.
- Veriflow ↔ API IA externe (si activée).

## 4. Scénarios et mesures
| # | STRIDE | Scénario | Mesures | Vérification |
|---|---|---|---|---|
| M1 | I | Vol du disque, lecture de la base | SQLCipher AES-256 ; clé enveloppée (mot de passe Argon2id + safeStorage/DPAPI) ; pièces AES-256-GCM | test : ouverture sans clé refusée ; en-tête non lisible ; recherche de chaînes en clair dans le fichier |
| M2 | I/E | Autre session Windows lit les fichiers | DPAPI lié à l'utilisateur ; mot de passe requis | conception ; documenté |
| M3 | S | Brute force du mot de passe local | Argon2id (m=19 Mio, t=2) ; temporisation croissante et verrouillage après 5 échecs | test unitaire |
| M4 | E | XSS dans un libellé importé → accès Node | React échappe par défaut, pas de `dangerouslySetInnerHTML` ; CSP `script-src 'self'` ; sandbox, contextIsolation, pas de nodeIntegration ; IPC liste blanche + zod | test E2E (injection `<img onerror>`) ; grep du code |
| M5 | E | Rôle « lecteur » appelle une méthode d'écriture via l'IPC/HTTP | contrôle de permission dans la couche service pour chaque méthode | tests de permissions par rôle |
| M6 | I | Accès aux données d'une autre organisation (serveur) | base par organisation ; contrôle d'appartenance à chaque requête ; identifiants non devinables | test d'isolation |
| M7 | T/D | Fichier piégé (macro, zip bomb, exécutable, path traversal) | signature binaire, liste blanche d'extensions, taille max, nb d'entrées et ratio de compression bornés, refus `vbaProject.bin`, noms de stockage aléatoires | tests unitaires dédiés |
| M8 | T | Injection SQL via champ ou nom de colonne de mapping | requêtes paramétrées, listes blanches de tables/colonnes, données importées en JSON | tests |
| M9 | R | Administrateur efface le journal | déclencheurs interdisant UPDATE/DELETE ; chaîne de hachage vérifiable ; export | test de détection d'altération |
| M10 | S | Vol de session web / CSRF | cookie HttpOnly Secure SameSite=Strict, jeton haché en base, en-tête anti-CSRF requis, contrôle d'Origin, expiration, révocation d'appareil | tests serveur |
| M11 | S | Credential stuffing / énumération | limitation de débit IP et compte, messages génériques, temps constant, MFA TOTP | tests serveur |
| M12 | I | Écrasement silencieux lors de la synchro | versions optimistes ; conflits conservés ; aucun overwrite sans décision | tests de synchro |
| M13 | I | Fuite vers l'IA | IA désactivée par défaut, consentement admin, pseudonymisation, aucune pièce envoyée | tests de pseudonymisation |
| M14 | I | Secrets dans le dépôt / les logs | `.gitignore`, `.env.example` vide, journaux sans secrets ni contenu de pièces, scan de secrets | scan dans l'audit final |
| M15 | D | Corruption de la base / arrêt brutal | WAL, transactions, `integrity_check` au démarrage, sauvegardes chiffrées testées | tests de restauration et de corruption |
| M16 | T | Sauvegarde altérée | AES-GCM (authentifié) + manifeste SHA-256 | test d'altération |
| M17 | E | Navigation du renderer vers un site distant / ouverture de fenêtre | `will-navigate` et `setWindowOpenHandler` bloqués ; protocole local | test E2E |

## 5. Hypothèses et risques résiduels
- Un poste compromis par un logiciel malveillant exécuté sous la session de l'utilisateur pendant que Veriflow est déverrouillé peut lire les données (limite inhérente à toute application locale).
- La signature de code Windows nécessite un certificat que le propriétaire doit fournir.
- Un test d'intrusion indépendant est recommandé avant mise en production avec des données clients réelles.
