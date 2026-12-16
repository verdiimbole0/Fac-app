# Formation « Prends le contrôle de ton argent ! » — Billy

Formation interactive en gestion financière et développement commercial pour Billy, entrepreneure
dans la vente et la livraison de vêtements et d'accessoires de mode (hypothèse de travail : Kinshasa,
RDC, ventes en USD et en CDF, espèces et mobile money).

## Livrables

| Fichier | Contenu |
|---|---|
| `output/Billy_Gestion_Financiere_Business.pptx` | Présentation 16:9 entièrement modifiable : 46 diapositives, 10 modules, notes de l'intervenant sur chaque diapositive, menu cliquable, quiz et animations au clic |
| `output/Billy_Gestion_Financiere_Business.pdf` | Version PDF (46 pages) pour lecture ou impression. Le PDF montre l'état final de chaque diapositive : sur les quiz, c'est la bonne réponse qui est visible |
| `output/Billy_Outils_Gestion.xlsx` | Classeur Excel de 21 onglets : les 12 outils numérotés du PPT, les autres outils pratiques des modules (clôture du soir, seuil de rentabilité, comparaison fournisseurs, petites fuites, matrice des risques, fonds d'urgence) et deux ajouts nécessaires (Paramètres, Créances clientes). Tous les résultats sont des formules ; cellules à saisir en bleu sur fond jaune |
| `output/Billy_Outils_Gestion_Vierge.xlsx` | Le même classeur en modèle vierge : aucune donnée chiffrée, formules, listes déroulantes et alertes en place. Seuls les libellés de structure sont conservés (postes du budget, critères fournisseurs, risques, destinations de l'excédent) |
| `src/` | Code source du générateur (voir « Régénérer la présentation ») |
| `assets/icons/` | Les 83 icônes Lucide utilisées, au format SVG |
| `assets/illustrations/` | Les 6 illustrations isométriques créées pour la formation (SVG + PNG) |
| `assets/images/` | Vide : aucune photographie n'a pu être intégrée (voir `documentation/sources_visuelles.md`) |
| `documentation/sources_visuelles.md` | Origine et licence de chaque visuel, références réglementaires et leurs limites |

## Plan de la formation (46 diapositives)

| Module | Diapositives |
|---|---|
| Ouverture | 1 Couverture · 2 Menu général cliquable |
| 1. Comprendre la gestion financière | 3 Vendre ≠ gagner · 4 Compétences visées · 5 Diagnostic « 100 USD » (interactif) |
| 2. Comprendre ton argent | 6 Les 4 notions · 7 Séparer les argents · 8 Parcours de l'argent · 9 Outil 1 Journal de caisse |
| 3. Coûts et prix de vente | 10 Catégories de coûts · 11 Outil 3 Coût de revient (12 → 16 USD) · 12 Outil 4 Fixation des prix · 13 Erreurs de prix · 14 Seuil de rentabilité · 15 Quiz 1 |
| 4. Répartir ton argent | 16 « Que devient ton argent après une vente ? » (interactif) · 17 Encaissé ≠ disponible · 18 6 enveloppes · 19 Outil 11 Répartition de 420 USD · 20 Rémunération · 21 Quiz 2 (200 USD) |
| 5. Charges et trésorerie | 22 Outil 5 Charges · 23 Outil 6 Budget mensuel · 24 Outil 7 Trésorerie 4 semaines · 25 Clôture quotidienne · 26 Quiz 3 |
| 6. Stocks et fournisseurs | 27 Le stock, de l'argent qui dort · 28 Outil 8 Fiche stock · 29 Dormants et ruptures · 30 Fournisseurs |
| 7. Commandes et livraisons | 31 Cycle d'une commande (animé au clic) · 32 Outil 9 Livraisons · 33 Outil 10 Retours et pertes |
| 8. Pertes et risques | 34 Petites fuites · 35 Matrice des risques · 36 Fonds d'urgence |
| 9. Mesurer et grandir | 37 Les 12 indicateurs · 38 Outil 12 Tableau de bord · 39 Croissance · 40 Scénario de décision (interactif) · 41 Erreurs de croissance |
| 10. Routines et cas pratique | 42 Routine · 43 Étude de cas (Outil 2 Suivi des ventes) · 44 Correction · 45 Grand miroir · 46 Message final |

Le cahier des charges visait 38 à 42 diapositives. La version livrée en compte 46 : les 3 quiz, la
diapositive interactive des 100 USD, le scénario de décision et la correction de l'étude de cas ont
chacun leur propre diapositive, pour que chaque exercice reste lisible et cliquable.

## Interactivité intégrée

Tout est natif PowerPoint (pas de macro, pas de module complémentaire) et ne fonctionne qu'en mode
**Diaporama** (F5) :

- **Liens internes (134)** : les cartes du menu général mènent à la première diapositive de chaque
  module ; le panneau « Exercices & quiz » mène à chaque mise en pratique ; sur chaque diapositive, le
  bouton « Menu » ramène au sommaire et le bouton rouge « Exercice » ouvre l'exercice du module ; le
  bouton « Voir la correction » (diapositive 43) ouvre la correction.
- **Animations déclenchées au clic sur une forme (31 déclencheurs)** :
  - diapositive 5 : chaque question révèle sa réponse ;
  - diapositives 15, 21, 26 (quiz) : un clic sur A, B, C ou D affiche le retour correspondant
    (bonne ou mauvaise réponse, avec l'explication) et masque les autres ;
  - diapositive 16 : un clic sur Stock, Charges, Obligations, Rémunération, Réserve ou Croissance
    affiche l'explication de cette destination et remplit sa part dans la barre des 100 USD ;
  - diapositive 40 : chaque option du scénario affiche ses conséquences.
- **Séquence au clic** (diapositive 31) : chaque clic fait avancer la commande d'une étape (8 étapes).
- **Transition en fondu** sur toutes les diapositives.

### Ce qui a été vérifié, et ce qui reste à vérifier

Microsoft PowerPoint n'était pas disponible dans l'environnement de production. Vérifié :

- le fichier passe la validation structurelle et de schéma OOXML (`validate.py`) ;
- les 134 liens pointent tous vers une diapositive existante ; chaque animation vise une forme qui
  existe sur sa diapositive ; les identifiants d'animation sont uniques ;
- LibreOffice Impress ouvre le fichier et importe les 7 diapositives animées, les 31 déclencheurs,
  les 8 étapes au clic et les 46 transitions ;
- rendu visuel des 46 diapositives contrôlé (débordements, chevauchements) dans LibreOffice.

**À vérifier une fois dans PowerPoint** (5 minutes) : lancer le diaporama, cliquer sur une carte du
menu, sur une réponse de chaque quiz, sur une destination de la diapositive 16 et sur une option de
la diapositive 40, puis avancer la diapositive 31 clic par clic.

## Polices

Titres : **Segoe UI Semibold** ; texte : **Segoe UI** (installées avec Windows et Office).
Aptos n'a pas été retenue : elle manque sur les versions d'Office antérieures à 2023 et ne peut pas
être contrôlée fidèlement hors de Windows. Sur Mac ou sur un poste sans Segoe UI, PowerPoint
substitue une police sans empattement voisine (Helvetica, Arial). Pour tout changer d'un coup :
*Création › Variantes › Polices* (les polices sont définies dans le thème). Le PDF fourni a été
produit avec Liberation Sans, police métriquement proche, faute de Segoe UI dans l'environnement.

## Modifier le contenu

- Dans PowerPoint : tout est modifiable (textes, tableaux, graphiques natifs, formes). Les formes
  cliquables portent un nom qui commence par `nav_`, `trig_` ou `rev_` (volet *Sélection*) : les
  renommer ou les supprimer casse le lien ou l'animation correspondante.
- Les couleurs de la marque (#801F2B, #10243A, #151515, #FFFFFF) sont dans le thème.
- Les chiffres de Billy sont des **hypothèses pédagogiques** : à remplacer par ses chiffres réels.

## Régénérer la présentation

Prérequis : Node.js 18+, Python 3.

```bash
cd src
npm install
./build.sh
```

`build.sh` enchaîne `illustrations.js` (illustrations, si absentes), `build.js` (diapositives),
`postprocess.py` (liens internes, animations, transitions, langue fr-FR) et `apply_theme.js`
(couleurs du thème). Pour le PDF : ouvrir le `.pptx` dans PowerPoint et *Enregistrer sous › PDF*, ou
`soffice --headless --convert-to pdf`.

## Régénérer le classeur Excel

```bash
cd src
python3 build_excel.py            # classeur avec les exemples de la formation
python3 build_excel.py --vierge   # modèle vierge
```

Le script (openpyxl) écrit `output/Billy_Outils_Gestion.xlsx` ou `output/Billy_Outils_Gestion_Vierge.xlsx`. Les deux reprennent le style de la présentation (polices Segoe UI, bleu nuit #10243A, bordeaux #801F2B, bandeau de module et bouton « Menu »). Excel recalcule les formules à l'ouverture ;
pour un autre lecteur, ouvrir puis enregistrer le fichier une fois dans Excel ou LibreOffice.
