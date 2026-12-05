# VERIFLOW — Guide de l'utilisateur

## 1. Premier lancement

1. **Créer le compte du poste** : identifiant, nom affiché, mot de passe (12 caractères minimum, avec majuscules, minuscules et chiffres ; il ne doit pas contenir l'identifiant).
2. **Clé de récupération** : elle s'affiche **une seule fois**. Recopiez-la et rangez-la hors du PC, puis cochez « J'ai conservé ma clé… ». Sans le mot de passe **ni** cette clé, les données chiffrées sont définitivement perdues.
3. **Assistant de démarrage**, en 7 étapes :
   - Bienvenue.
   - Organisation : nom, sigle, pays, type.
   - Profil.
   - **Référentiel comptable** : VERIFLOW propose un référentiel (par exemple SYCEBNL pour une ASBL en zone OHADA) que vous devez **confirmer** ou modifier.
   - Paramètres financiers : devise, seuils.
   - Première mission.
   - Récapitulatif.

   Vous pouvez aussi créer l'**organisation de démonstration**. Ses données sont entièrement fictives.

L'écran principal comporte trois zones :

- **Menu à gauche** : Tableau de bord, Organisations, Missions, Évaluations, Anomalies, Constats, Plans d'action, Rapports, Bibliothèque de contrôles, Paramètres.
- **Barre du haut** : choix de l'organisation et de la mission, état de la synchronisation, notifications, thème clair ou sombre, verrouillage.
- **Barre d'état en bas** : rappelle que la base est chiffrée et indique l'état de la synchronisation.

## 2. Missions

**Missions** : créez et modifiez la mission. Vous y renseignez :

- la référence, l'intitulé et le type ;
- la période auditée, les objectifs, le périmètre et les exclusions ;
- l'équipe, les projets et bailleurs concernés ;
- les recommandations antérieures.

Le statut suit un cycle contrôlé : Préparation → En cours → Revue → Finalisée → Archivée.

### Importer des données (onglet « Import de données »)

1. Choisissez un fichier **CSV ou XLSX**. Les fichiers `.xls`, les documents à macros et les exécutables sont refusés.
2. Choisissez le **jeu de données** : opérations, tiers, personnel, paie, avances, rapprochements, budget, ventes, dettes, stocks, immobilisations, habilitations ou soldes.
3. Vérifiez la **correspondance des colonnes** proposée et corrigez-la si besoin.
4. **Analyser** : VERIFLOW affiche les lignes *acceptées*, *rejetées* (avec le motif de chaque rejet), *nouvelles* et *inchangées*.
5. **Importer**. Si vous réimportez le même fichier, aucun doublon n'est créé.

L'onglet « Données » permet de **corriger** une valeur. La justification correspondante est obligatoire et la valeur d'origine reste conservée et visible.

## 3. Évaluations (bibliothèque de 35 contrôles)

Pour chaque contrôle applicable :

1. Répondez au questionnaire.
2. Choisissez le type de test : inspection documentaire, observation, entretien, réexécution, rapprochement, recalcul, analyse de données ou contrôle d'un échantillon.
3. Notez la conception et l'efficacité.
4. Cotez le risque inhérent (probabilité × impact) sur la matrice.

VERIFLOW **propose** alors un risque résiduel calculé (« Proposition calculée »). Vous pouvez le **reprendre** ou le modifier.

L'onglet « Échantillons » sert à documenter les tests.

**Bibliothèque de contrôles** : un administrateur peut y désactiver des contrôles, activer ou désactiver des règles de détection et ajuster leurs seuils, pour chaque organisation.

## 4. Anomalies

**Lancer la détection** : les 47 règles actives sont appliquées aux données importées. Chaque anomalie est un **indicateur à investiguer, pas une conclusion**. La description de la règle indique le risque visé, ses limites et la procédure de vérification.

- Filtres par règle, statut, gravité et responsable ; sélection multiple ; fusion de doublons.
- Statuts : Nouvelle, À examiner, En cours de vérification, Confirmée, Non confirmée, Exception justifiée, Transformée en constat, Corrigée, Clôturée. **Une justification écrite est obligatoire** pour certains statuts.
- Commentaires, historique complet, affectation à un membre de l'équipe.
- **Transformer en constat** pour une anomalie confirmée.

Une détection relancée ne crée pas de doublons. Les anomalies déjà traitées conservent leur statut.

## 5. Constats et plans d'action

**Constats** : 22 champs, parmi lesquels :

- condition, critère, cause et conséquence ;
- montants concernés, risque, recommandation ;
- réponse du management et pièces jointes.

La carte **Impacts financiers** fait la somme des montants **sans double comptage** : un même paiement rattaché à plusieurs constats n'est compté qu'une fois, et les chevauchements sont affichés.

**Plans d'action** : action, responsable, échéance et statut, avec un suivi jusqu'au re-test. Les actions en retard apparaissent sur le tableau de bord.

## 6. Mémorandum Word (Rapports)

1. **Générer** : VERIFLOW produit le mémorandum au format du modèle de référence : en-têtes, tableaux, numérotation des pages, sections.
2. **Exporter en DOCX** pour enregistrer le fichier, ou **Ouvrir dans Word** pour l'ouvrir directement. Le document est vérifié avant ouverture.
3. Paramètres du modèle : textes, logo, couleurs et sections affichées. Vous pouvez **importer votre propre modèle `.docx`**. Il est conservé intact ; VERIFLOW en reprend les styles, les en-têtes et les pieds de page.

L'historique des mémorandums générés reste consultable.

## 7. Paramètres

| Onglet | Usage |
|---|---|
| Mon compte | changer le mot de passe ; en ligne : double authentification |
| Utilisateurs (administrateur) | créer des comptes, désactiver un compte, réinitialiser un mot de passe |
| Sécurité | délai de verrouillage automatique (15 min par défaut), nouvelle clé de récupération ; en ligne : sessions et postes, avec révocation |
| Sauvegarde | voir `BACKUP_RESTORE.md` |
| Synchronisation | associer l'organisation à un serveur, rejoindre une organisation du serveur, synchroniser, résoudre les conflits |
| Journal d'audit | consulter le journal et **vérifier son intégrité** |
| Corbeille | restaurer un élément supprimé |
| Démonstration | créer ou supprimer l'organisation fictive |

### Synchronisation et conflits

- Le travail hors ligne est toujours possible. Les modifications partent dès que le serveur est joignable : toutes les minutes, ou avec « Synchroniser maintenant ».
- **Aucun écrasement silencieux** : si un même élément a été modifié sur le poste et sur le serveur, un **conflit** s'affiche. Il présente les champs qui diffèrent, version du poste et version du serveur. Choisissez « Garder la version locale » ou « Garder la version serveur ». Le choix est tracé dans le journal.

## 8. Rôles

| Rôle | Peut |
|---|---|
| Administrateur système | tout, y compris la gestion des comptes, la restauration et la purge |
| Administrateur organisation | gérer l'organisation, ses membres et ses paramètres |
| Chef de mission | piloter les missions, importer, détecter, rédiger, générer les rapports |
| Auditeur | évaluer, importer, traiter les anomalies, rédiger des constats |
| Réviseur / superviseur | revoir et valider |
| Contributeur management | répondre aux constats et suivre les plans d'action qui le concernent |
| Lecteur | consulter |

Les droits sont vérifiés par l'application à chaque opération, et non seulement par l'affichage.

## 9. Bonnes pratiques

- Verrouillez le poste (icône cadenas) en vous absentant.
- Faites une sauvegarde chiffrée **avant** chaque mise à jour et régulièrement. Conservez-la sur un support séparé.
- Ne partagez jamais votre mot de passe ni la clé de récupération.
