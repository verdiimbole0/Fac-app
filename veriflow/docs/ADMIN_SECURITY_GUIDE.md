# VERIFLOW — Guide d'administration et de sécurité

Ce guide s'adresse à l'administrateur système du poste ou du serveur. Il décrit les mécanismes **tels qu'implémentés** dans cette version. Les limites sont signalées ici et dans `KNOWN_LIMITATIONS.md`.

## 1. Protection des données sur le poste

### Clé de la base
- La base `veriflow.db` est chiffrée par **SQLCipher** (AES-256) avec une clé aléatoire de 256 bits générée à l'installation.
- Cette clé n'est **jamais écrite en clair**. Le fichier `keystore.json` contient deux enveloppes :
  - **une par compte** : la clé est chiffrée en AES-256-GCM par une clé dérivée du mot de passe (**Argon2id**, m = 64 Mio, t = 3). Sous Windows, cette enveloppe est **en plus** protégée par le coffre du système (**DPAPI** via `safeStorage`). Elle est alors inutilisable depuis un autre compte Windows ou un autre PC ;
  - **une pour la clé de récupération** (≈ 150 bits d'entropie), affichée une seule fois.
- Sans coffre du système (Linux sans trousseau, cas affiché à l'écran), l'enveloppe ne dépend que du mot de passe. Un avertissement s'affiche à la création du compte ; choisissez alors un mot de passe long.
- **Échec sûr** : si la clé est indisponible ou erronée, aucune base n'est ouverte ni créée en clair, et un message explicite s'affiche.
- En mémoire, la clé n'existe que pendant la session déverrouillée. Elle est effacée au verrouillage.

### Pièces jointes et exports
- Pièces jointes : chaque fichier est chiffré en AES-256-GCM, sous un nom aléatoire, et son empreinte SHA-256 est vérifiée à chaque lecture.
- Exports : un document ouvert avec « Ouvrir dans Word » est écrit dans un dossier temporaire du compte (`veriflow-exports`), avec des droits restreints. **Les documents exportés ne sont plus chiffrés** : rangez-les dans un emplacement protégé.

### Comptes et session
- Mots de passe : 12 caractères minimum, majuscules, minuscules et chiffres. Ils ne doivent pas contenir l'identifiant ni un motif trivial.
- Après 5 échecs de déverrouillage, une **temporisation croissante** s'applique (30 s, puis 1 min, etc., jusqu'à 15 min).
- **Verrouillage automatique** après inactivité : 15 min par défaut, réglable dans Paramètres > Sécurité.
- **Réauthentification** exigée pour les opérations sensibles : suppression d'organisation, gestion des comptes, sauvegarde et restauration, nouvelle clé de récupération.
- Mot de passe oublié : utilisez la **clé de récupération** sur l'écran de déverrouillage, puis générez une nouvelle clé dans Paramètres > Sécurité.

## 2. Durcissement de l'application de bureau

| Mesure | Effet |
|---|---|
| `contextIsolation`, `sandbox`, `nodeIntegration: false` | l'interface n'a aucun accès au système |
| pont IPC à liste blanche, vérification de l'émetteur (`app://veriflow/`) | seule la fenêtre de l'application peut appeler les services |
| validation zod + contrôle du rôle **dans la couche service** pour chaque méthode | un appel forgé ne contourne pas les droits |
| CSP stricte (`default-src 'self'`, aucun script en ligne) | protection contre l'injection de script ; testée en E2E |
| blocage de toute requête réseau de la page, des navigations, des nouvelles fenêtres et des permissions (caméra, micro…) | la page ne peut pas exfiltrer de données |
| synchronisation dans une session réseau distincte, propre au processus principal | séparation entre l'interface et le réseau |
| fusibles Electron : pas de `ELECTRON_RUN_AS_NODE`, pas de `NODE_OPTIONS` ni d'inspection, intégrité de l'archive, chargement depuis l'archive uniquement | l'exécutable installé ne peut pas être détourné en interpréteur |
| version installée : refus de `--remote-debugging-port` et `--inspect`, points d'entrée de test inactifs | pas de prise de contrôle à distance de l'application déverrouillée |
| « Ouvrir dans Word » : le document est vérifié avant ouverture (Word valide, sans macro, ActiveX, objet incorporé ni lien externe) | défense en profondeur |
| fichiers importés : extension autorisée, signature binaire, taille ≤ 25 Mio, archives inspectées (bombes zip, chemins `../`), macros, ActiveX et exécutables déguisés refusés, `.xls` refusé | protection contre les fichiers piégés |

## 3. Rôles et droits

7 rôles (voir `GUIDE_UTILISATEUR.md` §8). Le premier compte du poste est administrateur système. Bonnes pratiques :

- attribuez le rôle minimal nécessaire ;
- désactivez un compte plutôt que de le supprimer, pour conserver la traçabilité ;
- vérifiez régulièrement les membres de chaque organisation.

## 4. Journal d'audit

- Ce qui est enregistré :
  - **toutes les opérations métier qui modifient des données** : créations, modifications, suppressions, restaurations depuis la corbeille, imports, détections, changements de statut, rapports, gestion des comptes ;
  - **sur le poste** : déverrouillages, récupérations d'accès, nouvelles clés de récupération, sauvegardes, restaurations, exports et associations de postes ;
  - **sur le serveur** : connexions réussies et échouées, associations de postes et envois de synchronisation.
- Les entrées sans organisation (connexions, sauvegardes, exports) ne sont visibles que de l'administrateur système.
- Les échecs de déverrouillage **du poste** ne peuvent pas être écrits dans la base, qui est alors chiffrée et fermée. Ils sont comptés dans le coffre de clés et déclenchent la temporisation.
- Les mots de passe, jetons et contenus de fichiers n'y figurent **jamais**.
- Il est **en ajout seul** : des déclencheurs SQLite refusent toute modification ou suppression.
- Il est **chaîné** : chaque entrée contient l'empreinte de la précédente. « Vérifier l'intégrité » (Paramètres > Journal d'audit) détecte toute altération et indique l'entrée concernée.
- Limite : un administrateur disposant de la clé de la base et d'outils SQLite pourrait recréer une chaîne cohérente. Les sauvegardes chiffrées régulières, conservées hors du poste, servent de référence externe : comparez leurs journaux en cas de doute. L'export du journal en fichier n'existe pas dans cette version (voir `KNOWN_LIMITATIONS.md`).

## 5. Serveur en ligne

### Mise en service
- Clé maître : `VERIFLOW_SERVER_MASTER_KEY`, 32 octets aléatoires. Les clés des bases du serveur en sont dérivées (HKDF). Stockez-la dans un gestionnaire de secrets ou un fichier d'environnement en droits 600, **jamais dans Git**, et gardez-en une copie hors ligne.
- HTTPS est **obligatoire** : sans certificat ni proxy déclaré, le serveur refuse de démarrer. Derrière un proxy, n'activez `VERIFLOW_TRUST_PROXY` que si le serveur n'est joignable **que** par ce proxy, car l'adresse IP utilisée pour la limitation de débit en dépend.
- Lancez-le sous un compte de service sans privilège, avec le dossier de données en accès exclusif et un pare-feu n'exposant que le port HTTPS.

### Authentification et sessions
- Argon2id. Après 5 échecs, le compte est verrouillé de façon progressive (1, 2, 4… jusqu'à 60 min), **y compris pour les codes de double authentification erronés**. Le message d'erreur est identique que l'identifiant existe ou non, et le temps de réponse est homogène.
- **Double authentification TOTP** (Paramètres > Mon compte), avec anti-rejeu : un code déjà utilisé est refusé. **Activez-la au minimum pour les administrateurs.**
- Sessions :
  - jeton aléatoire de 256 bits, stocké sous forme d'empreinte ;
  - cookie `__Host-vf_session` HttpOnly, Secure, SameSite=Strict ;
  - jeton anti-CSRF exigé sur toute écriture, et contrôle de l'en-tête Origin ;
  - expiration après 30 min d'inactivité et 12 h au maximum.
- Révocation automatique des sessions :
  - désactivation d'un compte ou réinitialisation de son mot de passe : toutes ses sessions **et ses postes** sont révoqués ;
  - changement de son propre mot de passe : toutes les autres sessions sont révoquées.
- Paramètres > Sécurité : liste et révocation des sessions et des postes associés.
- Limitation de débit : 600 requêtes par minute et par IP en général, 10 par minute pour la connexion et l'association de postes. Taille de requête : 1 Mio, ou 36 Mio sur les routes authentifiées de fichiers.
- En-têtes de sécurité :
  - CSP stricte, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` ;
  - COOP et CORP, HSTS (en HTTPS), `Cache-Control: no-store` sur l'API.

### Postes synchronisés
- Un poste s'associe avec un compte du serveur. Il reçoit un **jeton d'appareil** propre à une organisation, stocké dans la base chiffrée du poste et sous forme d'empreinte sur le serveur.
- Le rôle est **recalculé à chaque requête**. Un retrait d'appartenance, une désactivation ou une révocation du poste prend effet immédiatement.
- Une pièce jointe n'est acceptée que si son contenu reçu correspond à l'empreinte déclarée. Un contenu déjà enregistré n'est jamais écrasé.
- Conflits : jamais d'écrasement silencieux. La décision appartient à un utilisateur du poste qui dispose du droit de gestion de la synchronisation.

### Exploitation
- Journaux du serveur : les en-têtes d'authentification et les cookies sont masqués. Les mots de passe ne sont jamais journalisés (vérifié par les tests E2E).
- Sauvegarde du serveur : arrêtez le service, puis copiez le dossier de données. Il est chiffré : la copie seule est inutile sans la clé maître, et la clé maître seule est inutile sans la copie. Conservez-les **séparément**.
- Mises à jour : suivez les avis de sécurité de Node.js, d'Electron et des dépendances (`npm audit`). La chaîne CI vérifie les vulnérabilités de niveau élevé des dépendances de production.

## 6. Incident de sécurité

| Événement | Actions |
|---|---|
| Poste perdu ou volé | révoquez le poste (Paramètres > Sécurité) et changez le mot de passe serveur du compte. Les données locales restent chiffrées. |
| Mot de passe compromis | changez-le (les autres sessions sont révoquées) et activez la double authentification. |
| Clé de récupération exposée | Paramètres > Sécurité > nouvelle clé de récupération : l'ancienne est invalidée. |
| Clé maître serveur exposée | traitez l'incident comme une compromission du serveur : nouvelle installation, puis rechargement des données depuis les postes et les sauvegardes. |

## 7. Recommandation

Cette version a fait l'objet d'un audit interne (`SECURITY_AUDIT_REPORT.md`). **Faites réaliser un test d'intrusion indépendant**, sur l'application de bureau et sur le serveur, avant toute mise en production avec des données réelles.
