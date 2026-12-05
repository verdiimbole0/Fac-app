# Analyse du modèle de référence — `reference/Memo_Audit_Projet app.docx`

Analyse réalisée par inspection du paquet OOXML (`word/document.xml`, en-têtes, pieds de page, styles, thème, médias) **et** par rendu visuel (LibreOffice → PDF → PNG, 6 pages). Les rendus sont conservés dans `docs/images/reference/p-1.png` … `p-6.png`.

## 1. Caractéristiques générales

| Élément | Valeur relevée |
|---|---|
| Nombre de pages rendues | 6 |
| Sections | 2 sections Word |
| Section 1 | A4 **paysage** (16 838 × 11 906 twips), marges haut/bas 600, gauche/droite 700 twips, en-tête/pied à 708 twips, `titlePg` (1re page sans en-tête/pied) |
| Section 2 | A4 **portrait** (11 906 × 16 838), une seule page : quatrième de couverture |
| Police par défaut | Calibri (docDefaults) ; thème Aptos/Aptos Display non utilisé dans le corps |
| Langue | fr-FR |
| Largeur utile paysage | 15 438 twips (= largeur exacte des tableaux de constats) |
| Couleurs | Rouge `C91B2C` (accent, titres, filets), bleu nuit `182232` (titre principal, en-têtes de tableaux, n° et observations), gris `595959` / `808080` (textes secondaires), gris clair `D9D9D9` (ligne de total), `A6A6A6` (bordures) |
| Tailles de police (demi-points) | 46 (titre 23 pt), 30 (Titre1 15 pt), 24 (12 pt), 21 (10,5 pt, lettre), 18, 17, 16, 15 (7,5 pt, tableaux) |

## 2. Structure page par page

### Page 1 — Page d'identification (couverture, sans en-tête ni pied)
1. Espacements vides puis **filet rouge épais** (bordure supérieure de paragraphe `sz=24`, `C91B2C`).
2. Titre centré **`MÉMORANDUM D'AUDIT`** — gras, 23 pt, bleu nuit `182232`.
3. Sous-titre centré **`Projets audités`** — gras, 12 pt, rouge.
4. **Tableau sans bordure à 5 colonnes égales** (5 × 3 000 twips, largeur 15 000, centré), une puce `▪` rouge + code projet par cellule ; remplissage par colonne (ordre alphabétique vertical) ; 30 projets sur 6 lignes. Lignes `cantSplit`.
5. Ligne centrée gris `595959` : `Période contractuelle : 01 Janvier 2026 – 30 Septembre 2026 | Devise : USD`.
6. Mention rouge gras 9 pt : `DOCUMENT PROVISOIRE — DIFFUSION RESTREINTE`.
7. Mention italique grise 8,5 pt : `Ne constitue pas le rapport officiel d'audit ; seul le rapport final validé fera foi.`

### Page 2 — Lettre de transmission (saut de page `pageBreakBefore`)
- En-tête (pages suivantes) : **logo** (image 4566 × 1136 px affichée 1 238 250 × 304 800 EMU ≈ 3,4 × 0,85 cm) + tabulation + texte italique gris 8 pt `Mémorandum d'audit — Partenaire`, filet rouge inférieur 0,5 pt.
- Destinataire en gras 10,5 pt : `Directeur Pays`.
- Ligne objet : `Concerne : Transmission du mémo de l'audit` (gras souligné) + tabulations + **lieu et date** en gras `Kinshasa, le 03 Novembre 2026`. *Remarque : la tabulation droite est positionnée à 9 026 twips (valeur d'un gabarit portrait), d'où une date qui n'est pas alignée sur la marge droite du paysage. Veriflow aligne la date sur la marge droite (15 438 twips) — écart volontaire et documenté.*
- Formule d'appel `Monsieur,`.
- Paragraphe de transmission justifié (texte de réserve, avec un champ `…` pour l'autorité de validation).
- Bloc signature gras : `Managing Director` / `Expert-comptable`.
- Pied de page : filet rouge supérieur, centré gris 7,5 pt `Document provisoire — diffusion restreinte  |  Page N` (champ `PAGE`).

### Pages 3 à 5 — Constats d'audit
- Titre **`Constats d'audit`** (style `Titre1` : gras, 15 pt, rouge).
- Intertitre rouge gras `I. CONSTATATIONS FINANCIÈRES – Opérations non justifiées` (`keepNext`).
- **Tableau à 8 colonnes** (largeur 15 438 twips, disposition fixe, bordures simples 0,5 pt `A6A6A6`, marges cellule 30/70) — grille : 500 | 2 300 | 1 300 | 2 300 | 2 200 | 2 200 | 2 600 | 2 038.
  - En-têtes : `N°`, `Observations`, `Impact financier (USD)`, `Causes / sources du problème`, `Risques`, `Conséquences`, `Recommandations`, `Commentaire du management` — fond bleu nuit, texte blanc gras 7,5 pt, centré, **ligne d'en-tête répétée** (`tblHeader`).
  - Lignes : `cantSplit` (pas de coupure de ligne entre pages). N° et observation en gras bleu nuit ; observation de la forme `Libellé (n opération(s) – cf. Annexe k)` ; montant aligné à droite au format `43 026,49` (espace milliers, virgule décimale) ; causes/risques/conséquences/recommandations en **listes numérotées manuelles** (`1. …`, `2. …`), un paragraphe par élément ; commentaire du management vide.
  - **Ligne de total** (section I) : `Total constatations financières` sur 2 colonnes fusionnées, montant, 5 colonnes fusionnées ; fond `D9D9D9`.
- Intertitre `II. CONSTATS LIEES AUX FAIBLESSES DU CONTRÔLE INTERNE` (*faute d'accord dans l'original — Veriflow utilise « LIÉS », conforme au cahier des charges*). Même tableau, numérotation continue (2 à 13), **sans ligne de total**.
- **Note de bas de tableau** italique grise 7,5 pt : `NB : une même opération peut présenter plusieurs manquements et figurer dans plusieurs annexes ; les impacts financiers de la section II ne sont donc pas cumulables. Montants = montants RAF en USD repris des annexes.`

### Page 6 — Quatrième de couverture (section 2, portrait)
- Une image ancrée derrière le texte (`behindDoc`, verrouillée), nommée **« Fond rouge DWAC »** / `backcover_red.png`, pleine page (7 560 310 × 10 692 130 EMU = A4 exact), couleur unie `#9C1C29` (image 64 × 90 px).
- **Conclusion** : il ne s'agit pas d'un artefact involontaire mais d'une **quatrième de couverture volontaire** à l'identité du cabinet (nom explicite de l'objet, ancrage page, section dédiée portrait). Veriflow la propose comme **option désactivée par défaut** (« Quatrième de couverture de couleur ») avec couleur paramétrable — elle n'est pas reproduite automatiquement.

## 3. Logique rédactionnelle relevée
- Distinction nette entre **constatations financières** (opérations non justifiées, montant cumulable avec total) et **faiblesses de contrôle interne** (montants indicatifs, non cumulables).
- Chaque constat suit la chaîne **Observation → Causes → Risques → Conséquences → Recommandations → Commentaire du management**.
- Renvoi systématique à une **annexe** listant les opérations (`cf. Annexe n`) et au **nombre d'opérations**.
- Statut **provisoire** affirmé à trois endroits (couverture, lettre, pied de page).

## 4. Éléments à paramétrer dans Veriflow (modèle de base « Veriflow — Mémorandum »)
Logo, nom du cabinet, texte d'en-tête (`Mémorandum d'audit — Partenaire`), titre, sous-titre de couverture, liste des projets/entités, période, devise, mentions de diffusion et de réserve, destinataire, objet, lieu/date, formule d'appel, paragraphe de transmission, autorité de validation, signataires, texte de pied de page, couleurs (accent, titre/entêtes, total), affichage du commentaire du management, intitulés des sections I et II, note de non-cumulabilité, quatrième de couverture (oui/non, couleur), sections additionnelles et leur ordre.

## 5. Points d'attention / limites
- Le logo d'origine (« DWAC ») est une identité de cabinet : il n'est **pas** intégré par défaut ; l'utilisateur importe son propre logo (PNG/JPEG contrôlé). Les couleurs d'origine sont conservées comme valeurs par défaut, modifiables.
- Les données du document (projets, montants, constats) sont des données réelles d'exemple : elles ne sont **pas** reprises comme données de démonstration ; la démonstration Veriflow utilise des données fictives explicitement marquées.
- Le document contient une extension Office (`webextensions/…`) et un `customXml` sans incidence sur le rendu : non reproduits.
