# Rapport de contrôle qualité

**Ouvrage :** NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE (collection DUNAMIS)
**Date du contrôle :** 6 décembre 2026

## 1. Les deux tomes

L'ouvrage est désormais publié en deux tomes complémentaires. Le tome 1 explique (métiers, concepts, tests, entretiens, carrière) ; le tome 2 est exclusivement consacré aux calculs et aux applications pratiques.

| Contrôle | Tome 1 : Comprendre et se préparer | Tome 2 : Calculs et applications pratiques |
|---|---|---|
| Pages du PDF (couverture et quatrième incluses) | 125 | 116 |
| Structure | 5 parties, 22 chapitres | 6 parties, 15 chapitres |
| Exercices | Exercices de compréhension corrigés, avec renvoi « Passe à la pratique » vers le tome 2 | 95 exercices chiffrés corrigés, 4 cas chiffrés, plus de 130 questions de tests, 2 examens blancs sur 100 points |
| Figures | 29 figures numérotées de 1 à 29 | 3 figures numérotées de 1 à 3 |
| Version DOCX (LibreOffice) | Environ 116 pages, table des matières automatique | Environ 100 pages, table des matières automatique |
| Fichiers séparés | Couverture_Front_Tome1.pdf, Quatrieme_de_couverture_Tome1.pdf | Couverture_Front_Tome2.pdf, Quatrieme_de_couverture_Tome2.pdf |

| Contrôle commun | Résultat |
|---|---|
| Format | A4 |
| Texte | Justifié, avec césure française |
| Tableaux et figures | Bordures arrondies dans les PDF |
| Charte graphique | Intérieur : rouge, noir et papier texturé. Couverture et quatrième : design du modèle fourni par l'auteur, recoloré en rouge à sa demande (fond blanc et rose très clair, cercles pastel, filet rouge, histogramme rouge ascendant avec flèche, pastille ronde « +9 bonus » ou « +130 questions », scène de bureau de l'image fournie avec ses bleus passés en rouge, bandeau rouge « Collection DUNAMIS ») ; titre et sous-titre dans leurs couleurs d'origine : texte noir, « JAMAIS » et « ÉCHOUE » en rouge ; sous-titre agrandi (16,5 pt) |
| Polices | Toutes incorporées : Oswald, Source Serif 4, Source Sans 3, Cinzel et DejaVu pour certains symboles |

**Limite connue.** Word ne permet pas d'arrondir les coins des tableaux. Dans la version DOCX, les tableaux ont donc des angles droits. Les figures gardent leur cadre arrondi, car ce sont des images.

## 2. Kit du candidat (ZIP unique)

Le fichier DUNAMIS_Kit_du_Candidat_Finance.zip contient 33 fichiers, plus un LISEZ-MOI.

| Bonus | Contenu vérifié | Format |
|---|---|---|
| 1 | 8 CV compatibles ATS, une colonne, marqués comme exemples fictifs | DOCX |
| 2 | 12 fiches de révision, 14 pages | PDF |
| 3 | 11 classeurs avec formules, manuel de 15 pages | XLSX et PDF |
| 4 | 100 questions FIT, 100 techniques, 30 pièges, 20 situations, 10 simulations, grilles d'auto-évaluation, 19 fiches sectorielles, 31 pages | PDF |
| 5 | Guide de 8 pages, lettre de motivation, Benchmarking_Profils.xlsx, Suivi_Candidatures.xlsx | PDF, DOCX, XLSX |
| 6 | 32 prompts, chacun avec sa précaution, et une règle de confidentialité placée en tête, 11 pages | PDF |
| 7 | 13 semaines avec une tâche par jour, 16 pages, et Suivi_Preparation.xlsx | PDF et XLSX |
| 8 | 257 termes et 64 abréviations, 20 pages | PDF |
| 9 | Bibliographie de 4 pages et Sources_et_Licences.txt | PDF et TXT |

## 3. Vérification des classeurs Excel

Tous les classeurs ont été recalculés avec LibreOffice. Aucune cellule n'affiche d'erreur (#VALEUR!, #REF!, #N/A ou #DIV/0!) et tous les contrôles internes affichent « OK ». Les valeurs de démonstration correspondent à celles des deux tomes ; chaque classeur indique les chapitres concernés dans chaque tome.

| Classeur | Valeur de contrôle |
|---|---|
| Tableau d'amortissement | Mensualité 5 054,09 ; coût du crédit 31 947,36 ; capital restant dû final 0 |
| Analyse financière | FR 60 000 ; BFR 70 000 ; TN −10 000 ; ROE 19,1 % |
| Bilan | Actif = passif = 370 000 |
| Compte de résultat | Résultat net 28 700 |
| Rapprochement bancaire | Soldes rectifiés égaux à 13 650 |
| Analyse des écarts | 3 600 = 2 400 + 1 200 |
| Rentabilité d'un investissement | VAN 13 723,60 ; TRI 15,24 % |
| Grand livre | Débit = crédit = 26 550 ; balance équilibrée ; extrait du compte 521 correct |

## 4. Conformité éditoriale

| Règle | Résultat |
|---|---|
| Aucun tiret cadratin (—) ni demi-cadratin (–) | 0 occurrence dans les 69 fichiers contrôlés (PDF, DOCX, XLSX, TXT, sources) |
| Seule adresse de contact : dunamis578@gmail.com | Conforme ; aucune autre adresse personnelle |
| ISBN, éditeur, dépôt légal, prix | Aucun n'est inventé ; la mention « Année de publication, référence de l'édition » a été supprimée à la demande de l'auteur |
| Exemples de CV et entreprises | Tous signalés comme fictifs |
| Mise en garde sur l'IA | Règle de confidentialité dans le chapitre 20 du tome 1, le Bonus 6, le LISEZ-MOI et Sources_et_Licences.txt |
| Informations datées | Textes réglementaires datés ; le lecteur est invité à vérifier la version en vigueur |

## 5. Points à compléter par l'auteur avant publication

1. Si tu publies chez un éditeur ou sur une plateforme, ajouter l'ISBN et les mentions de dépôt légal qu'ils te fourniront.
2. Faire relire l'ensemble par un professionnel du secteur et vérifier les textes réglementaires à la date de publication.

## 6. Reconstruction

```
python3 build/figures.py build/figures
python3 build/couverture_image.py   # illustration de la couverture
python3 build/build_book.py          # les deux tomes (ou : build_book.py 1, build_book.py 2)
python3 build/build_docx.py build/ref_base.docx
python3 build/bonus_build.py
```

## 7. Audit de la version 2 (nouvelle charte)

| Contrôle | Constat | Correction |
|---|---|---|
| Numérotation des figures | Ordre de lecture incorrect (figures 13 et 14, 19 et 20 inversées ; trou entre 21 et 24 ; figure 32 isolée) | Figures renumérotées de 1 à 30 dans l'ordre de lecture |
| Chiffre annoncé en Partie III | « Plus de 200 questions corrigées » alors que la partie en contient 132 | Remplacé par « plus de 130 questions corrigées » |
| En-têtes courants | Le titre du chapitre se répétait sur sa page d'ouverture | En-têtes supprimés sur les pages d'ouverture |
| Pages peu remplies | Grands tableaux reportés à la page suivante, laissant des pages à moitié vides | Les longs tableaux se poursuivent d'une page à l'autre avec répétition de l'en-tête ; 11 pages gagnées |
| Césure des en-têtes de tableaux | Mots coupés (« Di-men-sion ») | Césure désactivée dans les en-têtes et la première colonne |
| Lettre de motivation | Consigne mentionnant des intertitres « en doré » | Corrigée en « en rouge » |
| Débordements | Aucun texte hors des marges (contrôle automatique des 157 pages) | Aucune |
| Orthographe | Contrôle par dictionnaire : seuls des sigles, noms propres et termes anglais volontaires sont signalés | Aucune |
| Exercices et corrigés | Chaque exercice a son corrigé, dans les 27 chapitres | Aucune |
| Tirets et adresse privée | 0 occurrence dans les 69 fichiers | Aucune |

## 8. Audit de la version 3 (scission en deux tomes)

| Contrôle | Constat | Correction |
|---|---|---|
| Répartition du contenu | Les calculs, exercices chiffrés, tests et cas étaient mêlés aux explications | Tome 1 recentré sur la compréhension ; tous les calculs regroupés et enrichis dans le tome 2 (9 chapitres de calcul nouveaux ou refondus, plus les tests, les cas, Excel et 2 examens blancs) |
| Vérification des calculs | Tous les résultats chiffrés du tome 2 recalculés par programme | 3 erreurs corrigées pendant la rédaction (seuil de baisse d'EBE 26 %, ligne du tableau de duration, corrigé 6.7 clarifié) |
| Renvois internes | Anciennes références au livre unique (chapitres 23 à 27, Partie VI et VII, tableaux numérotés) | Toutes converties en « chapitre N de ce tome » ou « tome 2, chapitre N » ; contrôle automatique : aucun renvoi vers un chapitre inexistant |
| Numérotation des figures | Numéros hérités du livre unique | Renumérotées dans l'ordre de lecture, séparément dans chaque tome |
| Exercices et corrigés | Appariement contrôlé chapitre par chapitre | Chaque exercice a son corrigé, dans les deux tomes ; liens cliquables exercice et corrigé dans le tome 2 |
| Pages peu remplies | Aide-mémoire des formules reporté seul sur une page | Tableau compacté et autorisé à se poursuivre sur la page suivante |
| Kit du candidat | Renvois vers les anciens numéros de chapitres | Classeurs Excel, fiches, programme de 90 jours, pack entretien, lexique, guide de marque personnelle et LISEZ-MOI renvoient désormais à « tome 1 » ou « tome 2 » |
| Tirets et adresse privée | Contrôle de toutes les sources, des PDF, du ZIP et de ses DOCX et XLSX | 0 occurrence (hors notes de conception qui citent la règle elle-même) |
| ISBN, éditeur, prix | Aucun ajout | Toujours à compléter par l'auteur |

## Audit v4 · Supports marketing (décembre 2026)

Livrables : `03_MARKETING/` (vignette 1600 x 1600, bannière 2106 x 780, page produit en MD, HTML et DOCX, FAQ, stratégie nudge, `Publicites_Facebook.zip` avec 9 visuels et leurs textes, `Publicites_TikTok.zip` avec 9 visuels et leurs textes). Régénération : `python3 build/marketing.py` (nécessite les PDF de `01_LIVRE_PRINCIPAL` et du kit).

Contrôles effectués :

| Contrôle | Résultat |
|---|---|
| Dimensions minimales (vignette 600 x 600, bannière 702 x 260) | Conformes : 1600 x 1600 et 2106 x 780, même rapport 2,7:1 pour la bannière |
| Poids de chaque image inférieur à 2 Mo | Conforme : de 0,14 à 0,48 Mo |
| Nom de l'auteur absent des visuels | Conforme |
| Tirets cadratin et demi-cadratin | Aucun dans les textes, les DOCX, le HTML et les ZIP |
| Adresse électronique privée, identifiant de modèle | Absents ; seul contact : dunamis578@gmail.com |
| Chiffres cités (22 et 15 chapitres, 125 et 116 pages, 95 exercices, +130 questions, 250 questions d'entretien, 8 CV, 11 classeurs, 12 fiches, 32 prompts, 257 termes) | Tous vérifiés dans les sources et le kit |
| Prix, avis, ventes, urgence | Aucun inventé ; prix et lien laissés entre crochets |
| Zones sûres 9:16 (Meta 14 / 35 / 6 %, TikTok 240 / 660 / 120 px) | Textes à l'intérieur sur tous les visuels verticaux |
| Longueur des textes Meta (titre 40, description 30, cartes de carrousel 20 et 18) et TikTok (100) | Conformes |

Anomalies trouvées et corrigées pendant l'audit : titre de FB_01 qui chevauchait le sous-titre, liste de FB_03, TT_02 et de la carte 4 du carrousel qui passait sous les livres, sur-titre de la bannière qui dépassait de son cadre, kit coupé en bas de la bannière et de FB_02, titres des documents du kit masqués par l'empilement, descriptions de cartes de carrousel trop longues, cases à cocher et bouton d'achat mal rendus dans la page HTML.

Ajout : `03_MARKETING/03_AFFICHES_MODELE/`, cinq affiches 1080 x 1350 reprenant à l'identique la mise en scène du modèle fourni (livre seul debout sur un bureau blanc, pièce lumineuse et plantes floues, aucun texte ajouté) : couverture et quatrième de chaque tome, puis les deux tomes ensemble. Poids : de 0,15 à 0,18 Mo.

Ajout : `03_MARKETING/04_AFFICHES_SANS_PLANTE/`, douze affiches 1080 x 1350 sans aucune plante, dans quatre décors (studio blanc avec reflet, bureau avec ordinateur, carnets, tasse et étagère floutés, prestige noir avec reflet, fond rouge DUNAMIS sur plateau blanc) : tome 1, tome 2 et les deux tomes ensemble pour chaque décor. Poids : de 0,15 à 0,17 Mo.
