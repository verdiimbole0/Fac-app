# VERIFLOW — Cahier des charges fonctionnel, technique et prompt maître pour Claude Code

**Objectif :** concevoir une application professionnelle de contrôle interne et d’analyse des anomalies, utilisable par une ASBL comme par une entreprise, installable sur PC, pleinement exploitable hors ligne et synchronisable en ligne, avec génération de mémorandums d’audit modifiables au format Word.

**Document de référence à fournir à Claude Code :** `Memo_Audit_Projet app.docx`  
**Nom du produit :** `Veriflow`

---

# PARTIE I — PROMPT MAÎTRE À COPIER DANS CLAUDE CODE

Tu es une équipe pluridisciplinaire senior composée d’un architecte logiciel, d’un développeur desktop, d’un ingénieur backend, d’un expert UX/UI, d’un auditeur financier, d’un expert en contrôle interne, d’un spécialiste des ASBL et projets financés par bailleurs, d’un expert-comptable OHADA, d’un ingénieur QA et d’un spécialiste cybersécurité.

Ta mission est de concevoir, développer, tester, sécuriser, documenter et empaqueter une application professionnelle appelée **VERIFLOW**. Il ne s’agit pas de produire une simple maquette ou un prototype visuel : je veux une application fonctionnelle, cohérente, installable sur PC, exploitable sans connexion Internet et capable de fonctionner en ligne avec synchronisation sécurisée.

## 1. Règles impératives de travail

1. Commence par examiner intégralement le fichier `Memo_Audit_Projet app.docx` placé dans le dossier `reference/` du projet. Analyse ses pages, tableaux, sections, en-têtes, pieds de page, orientations, polices, bordures, couleurs, espacements, logos et logique rédactionnelle. Ne te contente pas d’extraire le texte : inspecte aussi le rendu visuel.
2. Considère ce document comme le **modèle de référence du mémorandum**. Préserve sa structure, ses rubriques et son identité visuelle autant que possible. Ne remplace pas arbitrairement son organisation par un rapport générique.
3. Le mémorandum fourni est principalement orienté vers l’audit de projets/partenaires et les dépenses financées par bailleurs. Il ne couvre pas, à lui seul, tout le contrôle interne d’une entreprise commerciale. Construis donc un **socle commun**, puis deux bibliothèques de contrôles distinctes : `ASBL / ONG / projets` et `Entreprises`.
4. Ne confonds jamais une alerte automatique, une anomalie confirmée, une faiblesse de contrôle interne et une fraude prouvée. Le logiciel doit signaler des **indicateurs à investiguer**, jamais accuser automatiquement une personne ou conclure à une fraude sans éléments probants et validation humaine.
5. Aucune recommandation, conclusion, note de risque, conformité réglementaire ou constat ne doit être inventé. Chaque résultat doit être relié à des données, une pièce, un test, une règle ou une réponse de l’utilisateur.
6. Les règles, seuils, matrices de risques, critères d’éligibilité et formulaires doivent être paramétrables. Ne code pas en dur une règle propre à un bailleur, à une entreprise ou à une juridiction.
7. N’utilise pas l’IA générative comme moteur unique de détection. Les contrôles chiffrés et les règles reproductibles doivent être traités par un moteur déterministe. L’IA peut assister la lecture, la synthèse et la rédaction, mais ses propositions doivent toujours être vérifiées et validées par un auditeur.
8. Ne prétends jamais que le logiciel est « sans faille » ou « impossible à pirater ». Mets en place une sécurité défensive, teste-la, documente les limites et fais corriger les vulnérabilités identifiées.
9. Travaille par étapes vérifiables. Maintiens le projet compilable et testable. N’implémente pas une fonctionnalité fictive avec un bouton sans action réelle. N’utilise pas de fausses données en production.
10. Avant chaque choix de dépendance ou d’architecture, vérifie la documentation officielle et la version stable réellement disponible au moment du développement. Verrouille les versions dans les fichiers de dépendances.
11. Ne laisse aucun secret, mot de passe, clé API, certificat privé ou donnée sensible dans le code, les journaux, les captures d’écran ou le dépôt Git.
12. À la fin, réalise un audit complet du code, de l’architecture, des dépendances, des permissions, des flux de données, des tests, des exports Word, de l’installation et de la synchronisation. Corrige les problèmes trouvés, puis relance les tests. Remets les rapports d’audit et les preuves d’exécution.

Si le dépôt est vide, crée une architecture propre. Si un projet existe déjà, commence par l’auditer et conserve ce qui est fiable. Ne supprime pas de fonctionnalité existante sans justification écrite.

## 2. Vision du produit

Veriflow doit permettre à un auditeur, contrôleur interne, consultant, responsable administratif et financier ou dirigeant de :

- créer une organisation de type ASBL/ONG ou entreprise ;
- créer et organiser une mission d’audit ou d’évaluation du contrôle interne ;
- choisir les processus à examiner ;
- importer des données et pièces justificatives ;
- évaluer la conception et le fonctionnement réel des contrôles ;
- détecter automatiquement les incohérences et anomalies ;
- documenter les tests, preuves et exceptions ;
- classer les constats selon leur niveau de risque ;
- définir et suivre les mesures correctives ;
- générer un mémorandum Word modifiable conforme au document de référence ;
- produire une analyse complémentaire du dispositif de contrôle interne ;
- travailler en local sans Internet, puis synchroniser les données autorisées lorsque la connexion revient.

L’application doit être compréhensible par un utilisateur novice. Chaque module doit expliquer son utilité, les informations attendues et les étapes à suivre. L’utilisateur doit être guidé sans devoir maîtriser préalablement les normes d’audit.

## 3. Architecture cible et choix technologiques

Propose une architecture **local-first**, avec séparation stricte entre interface, logique métier, base locale et services en ligne.

### 3.1 Application desktop

- Application Windows installable, avec possibilité d’extension future à macOS/Linux.
- Étudier prioritairement **Tauri 2 + React + TypeScript**, avec logique native sensible exécutée côté Rust.
- Interface commune réutilisable en ligne dans un navigateur moderne.
- Générer un véritable installateur Windows (`.msi` et/ou `.exe`) signé lorsque les certificats de signature seront disponibles.
- L’application doit démarrer et offrir ses fonctions principales sans Internet.
- Ne charge aucune police, bibliothèque JavaScript, image ou ressource critique depuis un CDN au démarrage.

### 3.2 Données locales

- Base de données locale SQLite chiffrée au repos avec une solution maintenue et vérifiée, par exemple SQLCipher si sa compatibilité de compilation et de maintenance est démontrée.
- Les clés de chiffrement ne doivent jamais être codées en dur ni stockées en clair dans la base ou dans un fichier de configuration.
- Utiliser le coffre-fort du système d’exploitation pour protéger les secrets : Windows Credential Manager/DPAPI sous Windows, Keychain sous macOS et un mécanisme sécurisé adapté sous Linux.
- Si le chiffrement de la base n’est pas activé ou si la clé est indisponible, l’application doit échouer de manière sûre et expliquer le problème, pas ouvrir silencieusement une base non chiffrée.
- Prévoir les migrations de schéma versionnées, sauvegardes, restauration et vérification d’intégrité.

### 3.3 Mode en ligne et synchronisation

- Prévoir un backend distinct, documenté et sécurisé, avec API versionnée.
- Base distante PostgreSQL ou technologie équivalente robuste.
- Authentification sécurisée, MFA/passkeys lorsque possible, gestion des sessions et révocation des appareils.
- Synchronisation chiffrée via HTTPS/TLS, avec file d’attente locale des opérations non synchronisées.
- Définir précisément les règles de résolution des conflits : aucune écrasement silencieux d’une donnée ou d’une pièce ; afficher le conflit, l’auteur, les dates et proposer une résolution traçable.
- La suppression synchronisée doit suivre une politique explicite, avec corbeille/restauration et traces d’audit.
- Séparer strictement les organisations, missions et espaces clients. Un client ne doit jamais pouvoir consulter les données d’un autre client.
- Permettre, selon la configuration, un usage 100 % local, un usage cloud hébergé ou un hébergement privé/autogéré.
- Le mode navigateur en ligne peut exiger une connexion ; le client desktop doit, lui, conserver les fonctions locales sans connexion.

### 3.4 Architecture logicielle

Organise le dépôt en modules clairs, par exemple :

- `apps/desktop` : enveloppe desktop Tauri ;
- `apps/web` : interface web ;
- `apps/api` : backend ;
- `packages/domain` : modèles et règles métier ;
- `packages/rules-engine` : règles de détection ;
- `packages/reporting` : génération Word ;
- `packages/ui` : composants partagés ;
- `docs` : documentation, décisions d’architecture et procédures ;
- `reference` : document Word fourni et autres références autorisées.

Tu peux adapter cette structure si une meilleure architecture est justifiée. Documente les décisions importantes dans `ARCHITECTURE.md`.

## 4. Expérience utilisateur et design

Créer un design **inspiré des principes d’Apple**, sans copier son logo, ses écrans propriétaires ni ses ressources protégées.

Principes visuels :

- interface élégante, minimaliste, lumineuse et professionnelle ;
- beaucoup d’espace blanc, alignements précis, typographie lisible ;
- palette sobre : blanc cassé, gris très clair, graphite, bleu nuit ou bleu profond comme accent ;
- ombres discrètes, bordures fines et rayons maîtrisés ;
- animations courtes, fluides et non distrayantes ;
- icônes cohérentes ;
- mode clair et mode sombre ;
- contraste, tailles de texte et navigation accessibles ;
- aucune surcharge de tableaux ou de cartes ;
- affichage responsive, adapté aux écrans de PC.

Écran principal :

- barre latérale : Tableau de bord, Organisations, Missions, Évaluations, Anomalies, Constats, Plans d’action, Rapports, Bibliothèque de contrôles, Paramètres ;
- zone centrale présentant les tâches et informations pertinentes ;
- barre supérieure avec organisation active, mission active, état de synchronisation, notifications et profil ;
- barre d’état indiquant clairement `Hors ligne`, `Synchronisation en attente`, `Synchronisé` ou `Erreur de synchronisation`.

Prévoir un assistant de première utilisation :

1. créer un profil utilisateur ;
2. créer ou sélectionner une organisation ;
3. choisir ASBL ou entreprise ;
4. choisir pays, devise, période et référentiel ;
5. choisir une mission modèle ou une mission vierge ;
6. importer les premiers documents ;
7. lancer les contrôles guidés.

Fournir une organisation et une mission de démonstration clairement identifiées comme fictives. L’utilisateur peut les supprimer ou les réinitialiser.

## 5. Gestion des organisations et des missions

### 5.1 Fiche organisation

Champs configurables :

- nom légal et nom usuel ;
- type : ASBL/ONG, association, fondation, projet, entreprise commerciale, entreprise de services, entreprise industrielle, autre ;
- pays et juridiction ;
- adresse et contacts ;
- numéro d’identification, RCCM, numéro fiscal et autres identifiants selon le pays ;
- secteur d’activité ;
- devise fonctionnelle et devises de reporting ;
- référentiel comptable : SYCEBNL, SYSCOHADA, IFRS, référentiel sectoriel, autre ou non applicable ;
- bailleurs et contrats de financement, le cas échéant ;
- logo et identité du rapport ;
- procédures internes et seuils d’approbation propres à l’organisation.

Ne présume jamais que toutes les ASBL suivent les mêmes règles. Pour une entité OHADA à but non lucratif, proposer SYCEBNL comme référentiel à sélectionner selon la situation, en tenant compte des exceptions et régimes particuliers applicables. L’utilisateur doit confirmer le référentiel.

### 5.2 Fiche mission

- référence et intitulé ;
- organisation auditée ;
- type de mission : revue du contrôle interne, audit financier, audit de projet, audit opérationnel, diagnostic, suivi des recommandations ;
- période examinée ;
- date de début et date de fin ;
- objectifs ;
- périmètre et exclusions ;
- processus couverts ;
- équipe et responsables ;
- seuil de signification ou seuils d’analyse si applicables ;
- méthodologie et échantillonnage ;
- devise et taux de conversion documentés ;
- statut : préparation, en cours, revue, finalisée, archivée.

## 6. Bibliothèque de contrôles : double profil ASBL et entreprise

Construis un catalogue de contrôles modulable, versionné et extensible. Chaque contrôle doit contenir : identifiant, domaine, objectif, risque couvert, activité de contrôle attendue, responsable théorique, fréquence, preuve attendue, méthode de test, critères d’évaluation, règle automatique éventuelle, niveau de risque, source/référentiel et date d’entrée en vigueur.

### 6.1 Socle commun

Évaluer au minimum :

1. gouvernance, environnement de contrôle et éthique ;
2. cartographie des risques et prévention de la fraude ;
3. délégations, pouvoirs et niveaux d’autorisation ;
4. séparation des tâches et incompatibilités de fonctions ;
5. trésorerie, banques, caisse et rapprochements ;
6. achats, fournisseurs, contrats et engagements ;
7. comptabilité, clôture et qualité de l’information financière ;
8. ressources humaines et paie ;
9. immobilisations et inventaires ;
10. gestion documentaire et piste d’audit ;
11. systèmes d’information, habilitations et sauvegardes ;
12. conformité, suivi des recommandations et contrôle permanent.

### 6.2 Bibliothèque ASBL / ONG / projets

Inclure notamment :

- conformité des dépenses aux accords de financement et budgets bailleurs ;
- comptabilité analytique par projet, bailleur, activité et ligne budgétaire ;
- séparation des fonds affectés et non affectés ;
- prévention du double financement ou de la double imputation ;
- éligibilité, période, nécessité et justification des dépenses ;
- dossiers de paiement complets ;
- pièces d’identité des bénéficiaires, participants et employés selon les règles applicables ;
- contrats de travail, dossiers du personnel et états de paie ;
- procédures d’achat, demandes de cotation, proformas, procès-verbaux, bons de commande et bons de livraison ;
- contrats des prestations, locations et assurances ;
- TDR validés, ordres de mission, rapports d’activités et rapports de mission ;
- listes de présence ou listes de bénéficiaires signées, contrôlées et rapprochées des paiements ;
- preuves de transport, cartes d’embarquement, go-pass et pièces de liquidation ;
- avances, justifications, soldes et avances anciennes ;
- suivi-évaluation/MEAL, preuves de réalisation et rapprochement entre activités et dépenses ;
- inventaire des biens financés sur projets et transfert en fin de projet ;
- respect des clauses particulières des bailleurs.

Les règles propres à un bailleur doivent être ajoutées par configuration et reliées à la convention ou procédure correspondante. Ne les applique pas par défaut à tous les clients.

### 6.3 Bibliothèque Entreprises

Inclure notamment :

- cycle ventes : commande, livraison, facturation, encaissement, avoirs, remises, créances et recouvrement ;
- cycle achats : demande d’achat, sélection fournisseur, commande, réception, facture, validation et paiement ;
- trésorerie : caisse, banques, paiements, rapprochements, prévisions et habilitations ;
- stocks : réception, mouvements, sorties, inventaires, valorisation, pertes et stocks négatifs ;
- ressources humaines : recrutement, contrats, présence, paie, départs et modifications de rémunération ;
- immobilisations : acquisition, mise en service, affectation, inventaire, amortissement, cession ;
- fiscalité et obligations déclaratives ;
- clôture comptable, écritures manuelles, cut-off et justification des soldes ;
- contrats, contentieux et engagements hors bilan ;
- accès informatiques, gestion des changements, sauvegardes et continuité d’activité.

### 6.4 Méthodologie de cotation

S’appuyer notamment sur les composantes du cadre COSO : environnement de contrôle, évaluation des risques, activités de contrôle, information et communication, activités de pilotage. Prévoir une cartographie reliée à ces composantes.

Pour chaque contrôle, distinguer obligatoirement :

- **conception du contrôle** : le contrôle est-il correctement défini et capable de prévenir/détecter le risque ?
- **mise en œuvre** : le contrôle existe-t-il réellement ?
- **efficacité opérationnelle** : le contrôle a-t-il fonctionné pendant la période testée ?

Échelle configurable : efficace, partiellement efficace, inefficace, inexistant, non testé, non applicable. Une réponse ne doit jamais être convertie automatiquement en conclusion sans tenir compte des preuves et du périmètre.

## 7. Questionnaires et tests de contrôle interne

Créer des questionnaires guidés par processus. Chaque question doit proposer :

- la question en langage simple ;
- une explication de ce qui est recherché ;
- les réponses : Oui, Non, Partiellement, Non applicable, Non vérifié ;
- le contrôle attendu ;
- les documents à demander ;
- une zone de commentaire ;
- une possibilité de joindre des preuves ;
- un résultat de test ;
- une conclusion de l’auditeur.

Prévoir les tests suivants : inspection documentaire, observation, entretien, réexécution, rapprochement, recalcul, analyse de données, contrôle d’un échantillon.

Pour les échantillons, enregistrer la population, la méthode de sélection, la taille, les éléments testés, les exceptions et la conclusion. Afficher clairement les limites d’un échantillon non statistique.

## 8. Importation, lecture et contrôle des données

Permettre l’import de fichiers : XLSX, XLS, CSV, PDF, DOCX, images et pièces jointes usuelles. Prévoir :

- aperçu avant import ;
- sélection de feuille et de plage ;
- assistant de correspondance des colonnes ;
- validation des dates, montants, devises et identifiants ;
- détection des lignes vides, doublons et incohérences ;
- rapport des lignes rejetées et raisons ;
- possibilité de corriger le mapping et réimporter sans dupliquer les données ;
- provenance de chaque donnée (fichier, feuille, ligne ou page si disponible).

La lecture OCR ou extraction automatique de PDF doit être confirmée visuellement par l’utilisateur lorsqu’un résultat est incertain. Ne jamais traiter une valeur extraite avec incertitude comme une preuve certaine.

Les fichiers reçus doivent être analysés comme des données non fiables : contrôler les extensions, signatures MIME, tailles, archives, chemins et contenus ; refuser les formats dangereux ; ne jamais exécuter de macros, scripts ou contenus actifs. Prévoir une analyse antivirus lorsque l’environnement le permet.

## 9. Moteur de détection des anomalies

Développer un moteur de règles déterministes, avec seuils et paramètres administrables. Chaque anomalie générée doit montrer :

- code et nom de la règle ;
- description en langage simple ;
- données ou transactions concernées ;
- explication du déclenchement ;
- pièces manquantes ou incohérences ;
- risque associé ;
- montant concerné lorsque calculable ;
- niveau de sévérité proposé ;
- limite de l’analyse ;
- procédure de vérification ;
- lien avec la pièce source et la ligne importée.

### 9.1 Règles transversales minimales

- paiements en double ou potentiellement doublons ;
- même facture utilisée plusieurs fois ;
- numéros de facture dupliqués ou séquences incohérentes ;
- paiements fractionnés pour contourner un seuil d’approbation ;
- transactions sans approbation requise ;
- dépenses sans pièce justificative ;
- montants, dates ou fournisseurs incohérents entre commande, livraison, facture et paiement ;
- fournisseurs ou bénéficiaires en doublon ;
- comptes bancaires identiques associés à plusieurs tiers ;
- séparation des tâches insuffisante ;
- rapprochements bancaires manquants ou anciens ;
- avances non justifiées ou soldes anciens ;
- dépenses hors période ou hors budget ;
- écritures inhabituelles, rondes, tardives ou passées par un utilisateur inattendu, à traiter comme indicateurs et non comme preuve de fraude ;
- pièces manquantes au regard d’une checklist paramétrable ;
- incohérences entre paie, contrats, effectifs et présence ;
- erreurs de devise, taux ou conversion ;
- écarts entre grand livre, balance, états auxiliaires et tableaux de suivi.

### 9.2 Règles ASBL / projets

- dépense imputée à un projet ou bailleur non autorisé ;
- dépense hors période contractuelle ;
- dépassement d’une ligne budgétaire ;
- double financement potentiel d’une opération ;
- paiement sans voucher, bon de caisse ou reçu signé ;
- paiement sans pièce d’identité lorsque la procédure l’exige ;
- dépense de personnel sans contrat valide ;
- facture fournisseur absente ou incomplète ;
- fournisseur ne présentant pas les mentions obligatoires configurées ;
- dossier d’achat incomplet selon seuil ;
- prestation/location/assurance sans contrat ;
- activité sans TDR validés ;
- activité ou mission sans rapport de réalisation ;
- mission sans ordre de mission ;
- liste de présence ou de bénéficiaires absente/non signée ;
- frais de voyage sans preuve de transport requise ;
- avance de mission non liquidée ;
- incohérence entre participants, perdiems, listes et états de paiement.

### 9.3 Règles Entreprises

- ventes sans commande ou preuve de livraison lorsque requise ;
- factures de vente annulées ou avoirs inhabituels ;
- achats non autorisés ou sans réception documentée ;
- écarts commande/réception/facture ;
- dettes fournisseurs ou créances clients anciennes ;
- clients dépassant leur limite de crédit ;
- stocks négatifs, mouvements anormaux ou écarts d’inventaire ;
- immobilisations sans fiche ou sans inventaire physique ;
- amortissements incohérents avec les paramètres validés ;
- variation inhabituelle de paie ;
- utilisateurs disposant de droits incompatibles ;
- écritures de clôture sans justification.

### 9.4 Gestion des alertes

Statuts minimums : nouvelle, à examiner, en cours de vérification, confirmée, non confirmée, exception justifiée, transformée en constat, corrigée, clôturée.

L’utilisateur doit pouvoir :

- confirmer ou rejeter l’alerte avec justification ;
- créer un constat à partir de l’alerte ;
- fusionner des alertes liées sans perdre leur historique ;
- marquer une exception autorisée ;
- affecter un responsable ;
- créer une recommandation et une action corrective ;
- attacher une preuve de correction ;
- effectuer un retest avant clôture.

Ne supprime jamais l’historique d’une alerte confirmée ou rejetée.

## 10. Registre des constats d’audit

Créer une fiche de constat complète avec les rubriques suivantes :

1. numéro du constat ;
2. catégorie : constatation financière, faiblesse de contrôle interne, conformité, opérationnel, informatique, gouvernance ou autre ;
3. processus et sous-processus ;
4. titre de l’observation ;
5. critère/référentiel ou procédure applicable ;
6. situation observée (condition) ;
7. causes ou sources du problème ;
8. risques ;
9. conséquences/impacts ;
10. impact financier estimé, devise, méthode de calcul et statut de validation ;
11. nombre d’opérations et population concernée ;
12. références des pièces et tests ;
13. recommandations hiérarchisées ;
14. commentaire du management ;
15. réponse détaillée du management ;
16. niveau de risque inhérent et résiduel ;
17. responsable de la mesure corrective ;
18. échéance ;
19. statut du plan d’action ;
20. preuve de mise en œuvre ;
21. résultat du retest ;
22. conclusion et validation du réviseur.

Conserver dans le tableau principal du mémorandum les huit colonnes du document source : `N°`, `Observations`, `Impact financier (devise)`, `Causes / sources du problème`, `Risques`, `Conséquences`, `Recommandations`, `Commentaire du management`.

Les informations complémentaires doivent figurer dans la fiche détaillée du constat ou dans une annexe technique, afin de ne pas rendre le tableau principal illisible.

## 11. Gestion correcte des impacts financiers et des doublons

Le document de référence contient une note importante : **une même opération peut présenter plusieurs manquements et figurer dans plusieurs annexes ; les impacts financiers de la section II ne sont donc pas cumulables**.

Cette logique doit être reproduite dans Veriflow :

- chaque opération reçoit un identifiant unique dans la mission ;
- une même opération peut être liée à plusieurs anomalies et plusieurs constats ;
- conserver le montant par constat sans l’additionner automatiquement aux autres constats portant sur la même opération ;
- calculer les montants uniques à risque sur la base des opérations distinctes, après validation ;
- présenter séparément `montant brut des constats`, `montant potentiellement chevauchant`, `montant unique confirmé` et `montant non quantifié` ;
- afficher un avertissement dès qu’un total est potentiellement non cumulable ;
- permettre à l’auditeur de documenter la méthode de dédoublonnage.

Ne jamais afficher une somme globale erronée en additionnant simplement toutes les colonnes d’impact financier.

## 12. Cotation des risques et tableau de bord

Créer une matrice de risque configurable : probabilité x impact, avec niveaux par exemple critique, élevé, modéré et faible. Les seuils doivent être ajustables selon l’entité, le secteur et la mission.

Distinguer :

- risque inhérent ;
- efficacité du contrôle ;
- risque résiduel ;
- impact financier ;
- portée opérationnelle, juridique, réputationnelle ou réglementaire.

Ne calcule pas le risque résiduel uniquement à partir d’une formule arbitraire. Documente la méthode, rends les paramètres visibles et demande une validation humaine.

Le tableau de bord doit afficher :

- organisations et missions actives ;
- contrôles prévus, testés, non testés et non applicables ;
- contrôles efficaces, partiellement efficaces, inefficaces ou inexistants ;
- alertes nouvelles et alertes en cours ;
- constats par niveau de risque ;
- impacts financiers par catégorie, sans double comptage ;
- recommandations ouvertes, échues et clôturées ;
- répartition des faiblesses par processus ;
- évolution des risques résiduels ;
- statut de synchronisation et de sauvegarde.

## 13. Plans d’action et résolution des anomalies

Pour chaque constat, permettre de créer un plan d’action avec : problème à résoudre, action corrective, responsable, date cible, priorité, ressources nécessaires, indicateur de réalisation, preuve attendue, statut et date de clôture.

Prévoir les statuts : à planifier, planifiée, en cours, bloquée, réalisée en attente de vérification, validée/clôturée, rejetée après retest.

La correction ne doit jamais écraser la donnée initialement importée. Conserver la piste d’audit et enregistrer les corrections dans une couche distincte avec auteur, date et justification.

## 14. Génération du mémorandum Word

C’est une fonctionnalité centrale. Le livrable doit être un vrai fichier `.docx` **modifiable dans Microsoft Word** et non un PDF converti en image.

### 14.1 Reprise du modèle fourni

Créer un modèle Word Veriflow à partir du fichier fourni, en conservant autant que possible :

- la page d’identification des projets audités, avec présentation multicolonne ;
- le titre `MÉMORANDUM D’AUDIT` ;
- la période contractuelle et la devise ;
- la mention de confidentialité et le statut provisoire ;
- la page de transmission au partenaire avec destinataire, objet, lieu/date, salutation, paragraphe de transmission et signature ;
- le titre `Constats d’audit` ;
- la section `I. CONSTATATIONS FINANCIÈRES – Opérations non justifiées` ;
- la section `II. CONSTATS LIÉS AUX FAIBLESSES DU CONTRÔLE INTERNE` ;
- les tableaux à huit colonnes ;
- la ligne de total de la première section ;
- la note sur la non-cumulabilité des montants ;
- l’en-tête, le pied de page, la pagination, les couleurs et les bordures.

Le logo, le nom du cabinet, le signataire, le destinataire, le texte de réserve, le lieu/date, les couleurs, les mentions de diffusion et les intitulés doivent être modifiables dans les paramètres de modèle.

Le document comporte une dernière page qui semble être une page unie rouge/bordeaux sans contenu lisible. Vérifie s’il s’agit d’un élément graphique involontaire ou d’une page de garde de fin. Ne la reproduis pas automatiquement sans justification.

### 14.2 Sections et annexes additionnelles

En plus du noyau du modèle, prévoir des sections facultatives, activables par l’utilisateur :

- synthèse exécutive ;
- appréciation globale du contrôle interne ;
- matrice des risques ;
- analyse détaillée par processus ;
- points d’attention complémentaires ;
- recommandations prioritaires ;
- plan d’action du management ;
- suivi des recommandations antérieures ;
- limites de l’examen et documents non reçus ;
- annexes des opérations et pièces justificatives.

Ajouter une annexe intitulée `ANALYSE COMPLÉMENTAIRE DU DISPOSITIF DE CONTRÔLE INTERNE` présentant, par processus, les objectifs, contrôles attendus, contrôles observés, résultats de tests, faiblesses, risques et pistes d’amélioration.

### 14.3 Personnalisation du modèle

L’utilisateur doit pouvoir :

- choisir le modèle Veriflow de base ;
- importer un modèle Word `.docx` propre à son cabinet ou client ;
- modifier les titres, textes fixes, couleurs, logo, signature, en-têtes et pieds de page ;
- choisir les sections à inclure ;
- définir l’ordre des sections ;
- choisir si les commentaires du management apparaissent ;
- enregistrer plusieurs modèles et les réutiliser.

Si le document Word importé ne peut pas être utilisé tel quel, expliquer les limitations et proposer un assistant de correspondance des champs. Ne jamais écraser le modèle original.

### 14.4 Qualité de génération

- Les tableaux doivent se répéter correctement sur plusieurs pages avec ligne d’en-tête répétée.
- Éviter les lignes coupées de manière illisible et les cellules débordant de la page.
- Répéter les en-têtes et pieds de page et mettre à jour les numéros de page.
- Gérer les montants et devises selon les paramètres régionaux.
- Garder les textes modifiables, les tableaux Word natifs et les liens internes utilisables.
- Générer le DOCX hors ligne.
- Après génération, permettre l’aperçu et le téléchargement local.
- Prévoir un bouton `Ouvrir dans Word` si Word est installé, ainsi qu’un bouton `Exporter en DOCX`.
- Tester le document généré par rendu PDF/PNG avec LibreOffice ou un moteur équivalent, puis inspecter visuellement chaque page. Corriger les débordements avant de considérer le modèle comme validé.

## 15. Assistant de rédaction et IA facultative

Prévoir une assistance IA désactivée par défaut ou soumise à consentement explicite. Elle peut :

- reformuler une observation de manière professionnelle ;
- proposer une cause possible à vérifier ;
- distinguer risque et conséquence ;
- proposer une recommandation SMART ;
- résumer des réponses de questionnaire ;
- suggérer des contrôles complémentaires selon le processus ;
- aider à rédiger une synthèse.

Règles de sécurité et de fiabilité :

- l’IA ne décide pas si un contrôle est efficace ;
- l’IA ne confirme pas une fraude ;
- l’IA ne crée pas de montant, preuve, norme ou citation ;
- toute proposition est marquée `Suggestion IA – à valider` ;
- chaque texte généré doit pouvoir être édité et refusé ;
- aucune pièce confidentielle n’est envoyée à un fournisseur IA sans consentement clair de l’administrateur et information de l’utilisateur ;
- proposer un mode sans IA entièrement fonctionnel ;
- prévoir masquage/pseudonymisation des données avant tout traitement externe ;
- ne jamais enregistrer les clés API dans le code ou la base non chiffrée.

## 16. Sécurité : exigences minimales obligatoires

Traite les données de Veriflow comme des informations financières et professionnelles confidentielles.

### 16.1 Authentification et autorisations

- authentification moderne ; mots de passe hachés avec un algorithme adapté tel qu’Argon2id ;
- MFA/passkeys lorsque possible ;
- protection contre essais répétés, credential stuffing et énumération de comptes ;
- verrouillage de session configurable et déconnexion ;
- contrôle d’accès basé sur les rôles et les organisations ;
- principe du moindre privilège ;
- réauthentification pour les opérations sensibles ;
- révocation à distance des appareils en mode en ligne.

Rôles initiaux : administrateur système, administrateur organisation, chef de mission, auditeur, réviseur/superviseur, contributeur management, lecteur. Les permissions doivent être détaillées par action et par périmètre de données.

### 16.2 Chiffrement et secrets

- chiffrement en transit via TLS ;
- chiffrement des bases locales et distantes au repos ;
- chiffrement des pièces jointes et sauvegardes ;
- clés protégées par le coffre-fort OS ou un gestionnaire de clés serveur ;
- rotation, révocation et versionnement des clés ;
- aucun secret dans Git, le frontend, les logs ou les fichiers `.env` livrés ;
- fournir un fichier `.env.example` sans valeurs secrètes.

### 16.3 Sécurité applicative

- validation côté serveur de toute entrée ;
- requêtes SQL paramétrées ;
- protection XSS, CSRF, injection, SSRF, path traversal, désérialisation dangereuse et upload malveillant ;
- CSP stricte, permissions Tauri minimales et scopes restreints ;
- éviter les scripts, contenus et polices distants ;
- ne pas exposer au frontend des commandes natives non nécessaires ;
- vérifier et valider tous les chemins de fichiers ;
- limiter les types, tailles et nombres de fichiers ;
- journaliser les actions de sécurité sans y inscrire de secrets ni le contenu complet des pièces ;
- mettre en place des protections anti-brute-force et des limites d’API ;
- gérer proprement les erreurs sans révéler les chemins, requêtes SQL, clés ou détails internes.

### 16.4 Journal d’audit fonctionnel

Journaliser de façon append-only autant que possible : connexion, déconnexion, création, consultation sensible, modification, export, changement de rôle, synchronisation, suppression logique, validation de constat, changement de statut et opérations administratives.

Chaque événement doit mentionner l’auteur, l’horodatage, l’organisation, la mission, l’action, l’objet et le résultat. Prévoir détection d’altération ou chaîne d’intégrité si faisable. Les administrateurs ordinaires ne doivent pas pouvoir effacer discrètement les traces.

### 16.5 Sauvegarde et continuité

- sauvegardes locales chiffrées ;
- sauvegardes cloud chiffrées si le service est activé ;
- restauration testée ;
- possibilité d’exporter une sauvegarde pour archivage sécurisé ;
- politique de conservation configurable ;
- mécanisme de reprise après interruption pendant import ou synchronisation ;
- tests de corruption de base et récupération.

### 16.6 Référence de vérification

Utilise OWASP ASVS 5.0.0 comme référentiel principal de vérification de sécurité applicative, en visant au minimum un niveau d’assurance adapté à une application traitant des données confidentielles. Justifie les exigences non applicables. Complète par les recommandations officielles Tauri et les pratiques de sécurité des dépendances.

## 17. Tests, assurance qualité et audit final

Aucune fonctionnalité n’est considérée comme terminée sans tests.

### 17.1 Tests fonctionnels

- création d’une ASBL ;
- création d’une entreprise ;
- création et clôture d’une mission ;
- questionnaires et tests ;
- import de fichiers valides et invalides ;
- déclenchement de chaque règle d’anomalie ;
- gestion des faux positifs ;
- liaison d’une transaction à plusieurs constats ;
- dédoublonnage des montants ;
- création et retest d’un plan d’action ;
- génération du DOCX ;
- personnalisation du modèle ;
- sauvegarde/restauration ;
- démarrage hors ligne ;
- synchronisation en ligne et gestion des conflits ;
- contrôle des permissions selon chaque rôle.

### 17.2 Tests techniques

- tests unitaires ;
- tests d’intégration ;
- tests end-to-end ;
- tests de migration de base ;
- tests de performance sur volumes réalistes ;
- tests de concurrence ;
- tests de récupération après arrêt brutal ;
- tests de non-régression du DOCX ;
- tests Windows d’installation, mise à jour et désinstallation.

### 17.3 Audit de sécurité final obligatoire

À la fin du développement :

1. établir un modèle de menace (actifs, acteurs, frontières de confiance, scénarios d’attaque) ;
2. examiner authentification et autorisations ;
3. analyser les permissions Tauri et les commandes exposées ;
4. rechercher les secrets et données sensibles dans le dépôt ;
5. auditer les dépendances JavaScript, Rust et backend ;
6. exécuter les scanners adaptés (dépendances, secrets, SAST, configuration, conteneurs si présents) ;
7. effectuer des tests dynamiques sur les parcours critiques ;
8. tester les imports, pièces jointes, synchronisations et sauvegardes ;
9. vérifier l’isolation entre organisations ;
10. vérifier les journaux et la non-divulgation de données ;
11. corriger toutes les vulnérabilités critiques et élevées identifiées ;
12. relancer tous les tests après correction ;
13. documenter les vulnérabilités restantes et les mesures compensatoires.

Ne déclare jamais un audit réussi uniquement parce que le code compile ou qu’un scanner ne signale rien. Pour une mise en production avec des données clients réelles, recommander un test d’intrusion indépendant.

## 18. Livrables techniques attendus

Fournir dans le dépôt :

- application desktop installable ;
- application web en ligne ;
- backend et scripts de déploiement ;
- schéma de base et migrations ;
- modèle Word Veriflow reproduisant le document de référence ;
- bibliothèque de contrôles ASBL et entreprise ;
- règles de détection initiales documentées ;
- données de démonstration fictives ;
- `README.md` avec instructions simples ;
- `INSTALLATION_WINDOWS.md` ;
- `GUIDE_UTILISATEUR.md` en français ;
- `ADMIN_SECURITY_GUIDE.md` ;
- `BACKUP_RESTORE.md` ;
- `ARCHITECTURE.md` ;
- `THREAT_MODEL.md` ;
- `SECURITY_AUDIT_REPORT.md` ;
- `TEST_REPORT.md` ;
- `KNOWN_LIMITATIONS.md` ;
- `.env.example` sans secret ;
- installateur Windows et instructions de signature/mise à jour.

L’interface utilisateur doit être en français par défaut, avec une architecture permettant une traduction ultérieure.

## 19. Critères d’acceptation avant livraison

La livraison est refusée si l’un des points suivants n’est pas satisfait :

- l’application ne démarre pas après installation propre ;
- les principales fonctions ne marchent pas sans Internet ;
- une donnée locale est perdue après une coupure ;
- la synchronisation écrase des modifications sans avertissement ;
- une organisation peut accéder aux données d’une autre ;
- la base ou les pièces sensibles sont stockées sans chiffrement prévu ;
- l’export Word n’est pas modifiable ;
- le mémorandum s’éloigne sans raison du modèle fourni ;
- les tableaux Word sont illisibles ou débordent ;
- les montants liés à la même opération sont additionnés à tort ;
- les alertes présentent une suspicion comme une fraude établie ;
- un bouton majeur est inactif ;
- il reste une vulnérabilité critique ou élevée non corrigée sans dérogation formelle et mesure compensatoire documentée ;
- les sauvegardes ne peuvent pas être restaurées ;
- les tests essentiels ne sont pas exécutés.

## 20. Plan de réalisation à suivre

Procède dans l’ordre suivant, en conservant un état fonctionnel à chaque étape :

**Étape A — Analyse et conception** : inspecter le document Word de référence, rédiger le cahier d’architecture, les cas d’usage, le modèle de données, le modèle de menace et les maquettes de navigation. Identifier les points non spécifiés et documenter les hypothèses sans bloquer inutilement le projet.

**Étape B — Socle desktop et UX** : créer le shell Tauri, l’interface React, les thèmes, la navigation, l’assistant de démarrage et le mode démonstration.

**Étape C — Données et missions** : organisations, profils ASBL/entreprise, missions, utilisateurs, rôles, pièces et journaux.

**Étape D — Contrôle interne** : bibliothèques de contrôles, questionnaires, échantillonnage, tests, matrices de risques et plans d’action.

**Étape E — Import et moteur d’anomalies** : assistant d’import, mapping, règles déterministes, gestion des alertes et rapprochements.

**Étape F — Rapport Word** : reproduction du modèle, champs dynamiques, tableaux à lignes répétées, annexes supplémentaires, personnalisation, aperçu et contrôle visuel.

**Étape G — Mode en ligne** : backend, authentification, autorisations, synchronisation, conflits et déploiement.

**Étape H — Sécurité et robustesse** : chiffrement, sauvegardes, durcissement, audits et tests.

**Étape I — Livraison** : installateur, guide utilisateur, guide administrateur, rapports de test et audit final.

À la fin de chaque étape, indique ce qui est réellement terminé, les commandes exécutées, les tests réussis/échoués, les éléments non terminés et la prochaine étape. Ne masque aucun échec.

## 21. Première action à effectuer

Commence maintenant par :

1. vérifier la présence de `reference/Memo_Audit_Projet app.docx` ;
2. analyser sa structure et rendre ses pages en images pour en contrôler la présentation ;
3. produire `docs/ANALYSE_MODELE_MEMO.md` avec la structure exacte relevée ;
4. produire `docs/ARCHITECTURE.md`, `docs/MODELE_DONNEES.md`, `docs/MODELE_MENACE.md` et `docs/PLAN_DE_TEST.md` ;
5. présenter une courte synthèse des choix techniques et des risques avant de commencer l’implémentation.

Ensuite, poursuis l’implémentation étape par étape sans remplacer le produit par une maquette statique.

**Nom définitif de l’application : VERIFLOW.**

---

# PARTIE II — RÉFÉRENCES À CONSULTER PAR CLAUDE CODE

Ces références servent de points de départ. Vérifie toujours leur version et leur applicabilité au moment du développement :

- COSO — Internal Control, Integrated Framework : https://www.coso.org/internal-control
- IAASB — ISA 315 (Revised 2019), identification et évaluation des risques d’anomalies significatives : https://www.iaasb.org/publications/isa-315-revised-2019-identifying-and-assessing-risks-material-misstatement
- OHADA — Acte uniforme relatif au système comptable des entités à but non lucratif (SYCEBNL) : https://www.ohada.org/acte-uniforme-relatif-au-systeme-comptable-des-entites-a-but-non-lucratif/
- Tauri v2 — Security : https://v2.tauri.app/security/
- Tauri v2 — Capabilities : https://v2.tauri.app/security/capabilities/
- OWASP — Application Security Verification Standard : https://owasp.org/www-project-application-security-verification-standard/
- Microsoft — Handling Passwords / Windows Credential Manager / DPAPI : https://learn.microsoft.com/en-us/windows/win32/SecBP/handling-passwords

---

# PARTIE III — NOTES DE CONFIGURATION POUR LE PROPRIÉTAIRE DU PROJET

Avant de lancer Claude Code :

1. Créer un dossier de projet nommé `Veriflow`.
2. À l’intérieur, créer le dossier `reference`.
3. Copier le document `Memo_Audit_Projet app.docx` dans `Veriflow/reference/` sans le modifier.
4. Ouvrir un terminal dans le dossier `Veriflow` et lancer Claude Code.
5. Coller la **PARTIE I** du présent document dans Claude Code.
6. Laisser Claude Code analyser le modèle et produire les documents de conception avant de lui demander de poursuivre l’implémentation.
7. Conserver une copie indépendante du document Word de référence et des sauvegardes du projet.

Pour une première version exploitable, privilégier d’abord une application desktop locale complète (mission, contrôles, anomalies, plans d’action et export Word). Ajouter ensuite la synchronisation cloud et l’accès web sans fragiliser le mode hors ligne. Le mode hors ligne ne doit toutefois pas être une simple promesse : il doit être testé en coupant réellement la connexion réseau.
