# VERIFLOW — Sauvegarde et restauration

## 1. Principe

Une sauvegarde VERIFLOW est un fichier unique `.vfbak`, **chiffré et authentifié** :

- **Contenu** : un en-tête `VFBAK` v1, suivi d'une archive chiffrée en AES-256-GCM. La clé de cette archive est dérivée de la **phrase de passe de sauvegarde** par Argon2id ; l'en-tête est lui-même authentifié.
- **L'archive contient** :
  - une copie cohérente de la base, toujours chiffrée SQLCipher ;
  - les pièces jointes, toujours chiffrées ;
  - un **manifeste** qui donne l'empreinte SHA-256 de chaque élément.
- **Portabilité** : le fichier ne dépend pas du poste. Il peut être restauré sur un autre PC, à condition de connaître la phrase de passe de sauvegarde.
- **Confidentialité** : sans la phrase de passe, le fichier ne révèle rien, pas même le nom des organisations. Ce point est vérifié par les tests.

> La phrase de passe de sauvegarde (12 caractères minimum) est **distincte** du mot de passe de session. **Si elle est perdue, la sauvegarde est inutilisable.** Conservez-la dans un coffre-fort de mots de passe ou sous enveloppe scellée.

## 2. Créer une sauvegarde

1. Paramètres > **Sauvegarde** > Créer une sauvegarde. Votre mot de passe est demandé pour confirmer l'opération.
2. Saisissez la phrase de passe de sauvegarde et, si vous le souhaitez, un libellé (par exemple « avant mise à jour 1.1 »).
3. Choisissez l'emplacement. L'application affiche ensuite la taille et l'**empreinte SHA-256** du fichier ; notez-la pour vérifier plus tard que le fichier n'a pas été altéré.

L'opération est inscrite au journal d'audit (`backup.create`).

**Fréquence recommandée** : à la fin de chaque journée de travail sur une mission, **avant chaque mise à jour**, et avant toute restauration. Conservez au moins une copie hors du poste (clé USB chiffrée, serveur de fichiers) et appliquez la règle 3-2-1 : 3 copies, 2 supports, 1 hors site.

## 3. Restaurer

Seul l'**administrateur système** peut restaurer.

1. Paramètres > Sauvegarde > **Restaurer**, avec la phrase de passe de la sauvegarde.
2. VERIFLOW **vérifie tout avant de remplacer quoi que ce soit** :
   - l'authenticité du fichier (AES-GCM) ;
   - l'empreinte de chaque élément ;
   - la cohérence de la base (`integrity_check`) ;
   - la compatibilité de la version du schéma.

   Si une vérification échoue (fichier altéré, mauvaise phrase de passe, version incompatible), la restauration est **refusée** et les données actuelles restent **intactes**.
3. Si tout est valide :
   - la base restaurée est rechiffrée avec la clé du poste ;
   - les données actuelles sont **déplacées** (et non supprimées) dans `previous-<date>` ;
   - les données restaurées prennent leur place ;
   - l'application se verrouille.
4. Déverrouillez avec votre mot de passe **actuel**. La restauration est inscrite au journal d'audit (`backup.restore`) de la base restaurée.

Les comptes, mots de passe et la clé de récupération du poste ne changent **pas** lors d'une restauration : seules les données métier sont restaurées. Les comptes de la base restaurée doivent exister dans le coffre du poste pour pouvoir se connecter ; le compte qui restaure y figure toujours.

**Revenir en arrière** : quittez VERIFLOW, puis remettez les fichiers de `previous-<date>` (`veriflow.db` et `attachments`) dans le dossier `data`.

## 4. Ce qui a été vérifié

Le test E2E de l'application réelle, exécuté réseau coupé (voir `TEST_REPORT.md`), vérifie les points suivants :

- la création d'une sauvegarde `.vfbak` : en-tête correct, nom de l'organisation absent du fichier ;
- le **refus d'une sauvegarde altérée** (un octet modifié), sans aucune perte de données ;
- une **restauration réelle** : un élément créé après la sauvegarde disparaît, les données sauvegardées sont présentes, la restauration est tracée et la chaîne du journal reste intègre.

Les tests unitaires couvrent en plus :

- la mauvaise phrase de passe ;
- le fichier altéré (aucun fichier restauré n'est alors créé) ;
- la base restaurée rechiffrée : elle s'ouvre avec la nouvelle clé et refuse l'ancienne.

## 5. Serveur

Le serveur se sauvegarde au niveau des fichiers :

1. Arrêtez le service.
2. Copiez le dossier de données (`veriflow-server.db`, `veriflow-control.db`, `attachments/`).
3. Redémarrez.

Ces fichiers sont chiffrés avec des clés dérivées de `VERIFLOW_SERVER_MASTER_KEY`. Conservez la clé maître **séparément** des sauvegardes. Les postes synchronisés détiennent aussi une copie complète des organisations qu'ils synchronisent, avec leurs pièces jointes.
