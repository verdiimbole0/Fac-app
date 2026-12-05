# VERIFLOW — Architecture

## 1. Principes
- **Local-first** : toutes les fonctions métier (organisations, missions, contrôles, import, détection, constats, plans d'action, mémorandum Word, sauvegardes) s'exécutent sur le poste, sans Internet.
- **Un seul cœur métier TypeScript**, exécuté à l'identique sur le poste (processus principal Electron) et sur le serveur en ligne. Les règles de détection sont **déterministes** et testées unitairement.
- **Séparation stricte** : interface (React, sans accès Node) ↔ pont IPC/HTTP à liste blanche ↔ services (validation zod + contrôle des permissions) ↔ stockage chiffré.
- **Rien de distant au démarrage** : aucune police, script, image ou CDN externe ; CSP stricte.

## 2. Décision d'architecture (ADR-001) : Electron plutôt que Tauri
Le cahier des charges demande d'*étudier prioritairement* Tauri 2. Étude menée :

| Critère | Tauri 2 | Electron 45 (retenu) |
|---|---|---|
| Cœur métier | devrait être réécrit en Rust ou exposé par des commandes génériques (SQL brut) au frontend | même code TypeScript que le serveur, exécuté dans le processus principal |
| SQLite chiffrée | `rusqlite` + SQLCipher (OpenSSL vendored) | `better-sqlite3-multiple-ciphers` 13.2 (SQLite 3.54, chiffrement SQLCipher, binaires N-API précompilés Windows/macOS/Linux) — **vérifié** : en-tête de fichier aléatoire, ouverture sans clé refusée |
| Coffre-fort OS | crate `keyring` | `safeStorage` (DPAPI sous Windows, Keychain macOS, libsecret Linux) |
| Tests E2E du vrai binaire | WebDriver Tauri limité sous Linux | Playwright `_electron` : le binaire réel est piloté en CI et dans ce dépôt |
| Taille / surface | plus petite | plus grande → compensée par `sandbox`, `contextIsolation`, pas de `nodeIntegration`, IPC à liste blanche, CSP, blocage navigation/`window.open`, fuses Electron |

**Décision** : Electron, car il permet une base de code unique et testée de bout en bout pour le poste et le serveur, et un accès natif au coffre-fort OS sans réécriture. Tauri reste une option d'évolution : l'interface React et les paquets `core`/`reporting` sont indépendants du shell.

## 3. Organisation du dépôt
```
veriflow/
├─ reference/                Mémo Word de référence (non modifié)
├─ docs/                     Conception, guides, rapports d'audit et de tests
├─ packages/core/            Domaine pur (sans E/S) : types, référentiels, bibliothèque de contrôles,
│                            moteur de règles, cotation des risques, dédoublonnage des montants,
│                            import (CSV/XLSX), sécurité des fichiers, permissions, pseudonymisation
├─ packages/reporting/       Générateur DOCX natif (WordprocessingML via JSZip) reproduisant le modèle
├─ packages/services/        Couche Node : base SQLCipher, migrations, dépôts, chiffrement des pièces,
│                            journal d'audit chaîné, sauvegarde/restauration, RPC (API métier), client de synchro
├─ apps/web/                 Interface React (Vite) — utilisée par le poste ET par le navigateur
├─ apps/desktop/             Shell Electron (main, preload), coffre-fort de clés, packaging Windows
├─ apps/server/              Serveur en ligne (Fastify) : comptes, MFA TOTP, sessions/appareils,
│                            API RPC multi-organisations, synchronisation, pièces jointes
└─ tests/e2e/                Tests de bout en bout (binaire Electron réel, hors ligne, serveur)
```

## 4. Flux
```
 ┌──────────── Poste (Electron) ────────────┐            ┌──────── Serveur (Fastify) ────────┐
 │ Renderer React (sandbox, CSP, sans Node) │            │ Navigateur → même UI React        │
 │        │ window.veriflow.rpc()/host()    │            │        │ HTTPS /api/v1/rpc        │
 │ Preload (contextBridge, liste blanche)   │            │ Auth (Argon2id, TOTP, sessions)   │
 │        │ IPC                             │   HTTPS    │        │                          │
 │ Main : services RPC (zod + RBAC)  ───────┼──sync────► │ Services RPC identiques (zod+RBAC)│
 │        │                                 │  (outbox)  │        │                          │
 │ SQLCipher local + pièces AES-256-GCM     │ ◄──pull─── │ Base SQLCipher + base de contrôle │
 │ Clé maître : safeStorage + mot de passe  │            │ Clé maître serveur (env/fichier)  │
 └──────────────────────────────────────────┘            └───────────────────────────────────┘
```

## 5. Stockage et chiffrement
- **Base locale** : SQLite chiffrée (SQLCipher via sqlite3mc). La clé de 256 bits est générée aléatoirement à l'installation, **jamais stockée en clair** : elle est enveloppée (AES-256-GCM) par une clé dérivée du mot de passe (Argon2id) **puis** par le coffre-fort OS (`safeStorage`). Une **clé de récupération** affichée une seule fois enveloppe aussi la clé. Sans coffre-fort sûr (Linux sans trousseau : `safeStorage` en mode `basic_text`), l'enveloppe ne dépend que du mot de passe (Argon2id) ; l'utilisateur en est averti à la création du compte (voir `KNOWN_LIMITATIONS.md`).
- Si la clé est indisponible ou incorrecte : **échec sûr**, message explicite, aucune base non chiffrée n'est ouverte ni créée.
- **Pièces jointes** : fichiers chiffrés AES-256-GCM (clé dérivée HKDF par pièce), noms de fichiers aléatoires, empreinte SHA-256 vérifiée à la lecture.
- **Migrations** versionnées (`packages/services/src/migrations.ts`), exécutées dans une transaction, avec `PRAGMA integrity_check` au démarrage.
- **Sauvegardes** : archive `.vfbak` = (copie cohérente de la base + pièces + manifeste d'empreintes) chiffrée AES-256-GCM avec une clé dérivée (Argon2id) d'une phrase de passe de sauvegarde. Restauration avec vérification d'intégrité et retour arrière automatique en cas d'échec.

## 6. Synchronisation
- Chaque ligne synchronisable porte `id` (UUID), `org_id`, `version`, `updated_at`, `updated_by`, `deleted_at`. Toute mutation locale alimente la file `change_log` (outbox) **dans la même transaction**.
- **Push** : le client envoie la ligne et la `base_version`. Le serveur accepte si sa version est identique, sinon renvoie un **conflit** (aucune donnée écrasée).
- **Pull** : le serveur renvoie les lignes dont `server_seq` > dernier curseur. Une ligne distante qui touche une ligne localement modifiée non poussée crée aussi un **conflit**.
- **Conflits** : stockés dans `sync_conflicts` avec les deux versions, l'auteur et les dates ; l'utilisateur choisit « garder ma version » (re-push forcé tracé) ou « prendre la version serveur » (version locale archivée dans le conflit). Tout est journalisé.
- **Suppression** : logique (`deleted_at`) → corbeille restaurable ; la purge définitive est une action administrateur tracée.
- Tables append-only (journal d'audit, historique d'alertes) : insertion seule, sans conflit possible.
- **Isolation** : base serveur unique ; la couche service vérifie, à chaque requête, l'appartenance du compte à l'organisation et son rôle ; les jetons d'appareil sont liés à une organisation et le rôle est recalculé à chaque requête (voir `KNOWN_LIMITATIONS.md` pour la séparation physique par organisation, non retenue dans cette version).
- **Association** : un poste publie une organisation (créée sur le serveur au premier envoi, l'utilisateur en devient administrateur) ou rejoint une organisation existante (rôle accordé par le serveur, reporté localement). Le jeton d'appareil est stocké dans la base chiffrée du poste et sous forme d'empreinte sur le serveur. Les requêtes de synchronisation passent par une session réseau dédiée du processus principal (la page n'a aucun accès réseau).
- **Pièces jointes** : envoyées avant leur ligne de métadonnées ; le serveur refuse une ligne dont le contenu reçu ne correspond pas à l'empreinte ; un contenu enregistré n'est jamais écrasé.

## 7. Sécurité applicative (résumé — détail dans `THREAT_MODEL.md` et `ADMIN_SECURITY_GUIDE.md`)
- Electron : `contextIsolation`, `sandbox`, `nodeIntegration:false`, `webSecurity`, CSP `default-src 'self'`, navigation et nouvelles fenêtres bloquées, permissions (caméra, géoloc…) refusées, protocole `app://` local, fuses (désactivation `RunAsNode`, inspection, chargement de modules hors asar).
- RPC : liste blanche de méthodes, schéma zod par méthode, contrôle de permission par rôle **et** par organisation dans la couche service (pas dans l'UI).
- SQL exclusivement paramétré ; noms de tables/colonnes issus de listes blanches.
- Fichiers importés : extension + signature binaire + taille + nombre d'entrées/ratio de compression des archives ; macros (`vbaProject.bin`), exécutables et scripts refusés.
- Mots de passe Argon2id ; verrouillage progressif ; messages génériques ; verrouillage de session après inactivité ; réauthentification pour les opérations sensibles (sauvegarde/restauration, suppression d'organisation, gestion des comptes, nouvelle clé de récupération).
- Version installée : fusibles Electron, options de débogage à distance refusées, points d'entrée de test inactifs.
- Journal d'audit append-only (déclencheurs SQLite interdisant UPDATE/DELETE) avec **chaîne de hachage** vérifiable.

## 8. Génération Word
Le générateur écrit directement du WordprocessingML (tableaux Word natifs, en-têtes/pieds, champs `PAGE`, lignes d'en-tête répétées `tblHeader`, lignes insécables `cantSplit`), d'après les mesures exactes relevées dans `ANALYSE_MODELE_MEMO.md`. Un modèle `.docx` importé est conservé intact ; Veriflow en reprend les styles, le thème, les en-têtes et pieds (avec remplacement de champs `{{...}}`), et génère le corps. Les rendus sont contrôlés par conversion LibreOffice → PDF → PNG dans les tests.

## 9. IA facultative
**Cette version ne contient aucun connecteur IA** : l'onglet « Assistance IA » l'indique et rien n'est envoyé à l'extérieur. Les fondations sont en place et testées : module de pseudonymisation (`packages/core/src/pseudonymize.ts` : noms, montants, identifiants remplacés par des jetons réversibles localement), point d'extension `host.ai` du service (nul par défaut), libellé `Suggestion IA – à valider`. Le futur connecteur devra : rester désactivé par défaut, exiger l'activation explicite d'un administrateur, chiffrer la clé API, n'envoyer que du texte pseudonymisé (jamais de pièce), et ne jamais modifier un statut, un montant ou une conclusion.

## 10. Internationalisation
Interface en français ; les libellés sont centralisés dans `apps/web/src/i18n/fr.ts` pour permettre d'autres langues.
