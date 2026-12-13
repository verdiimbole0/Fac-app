# Sources visuelles, licences et références

## Icônes

- **Lucide** (https://lucide.dev), licence ISC, utilisées via le paquet npm `react-icons` (`react-icons/lu`).
  83 icônes, exportées en SVG dans `assets/icons/` (`lucide-<Nom>.svg`) et insérées dans la
  présentation en PNG 256 px, recolorées aux couleurs de la marque.
- Aucun emoji n'est utilisé comme icône.

## Illustrations

Les 6 illustrations de `assets/illustrations/` ont été dessinées pour cette formation (SVG générés
par `src/illustrations.js`, projection isométrique, palette de la marque). Elles sont libres
d'utilisation pour Billy, sans attribution.

| Fichier | Utilisation |
|---|---|
| `cover_scene` | Couverture : boutique « BILLY », colis, sacs, courbe de croissance |
| `billet_100` | Diapositives 5 et 16 : le billet de 100 USD encaissé |
| `stock_etageres_3d` | Diapositive 27 : le stock immobilisé |
| `colis_3d` | Diapositive 31 : le cycle d'une commande |
| `croissance_3d` | Diapositive 39 : la croissance |
| `boutique_3d` | Diapositive 46 : message final |

Les graphiques (seuil de rentabilité, répartition, trésorerie, tableau de bord, fuites, fonds
d'urgence) sont des graphiques **natifs** PowerPoint, modifiables via *Modifier les données*.

## Photographies : non intégrées

Le cahier des charges demandait des photos réelles (Unsplash, Pexels) avec leurs références de
licence. L'environnement de production n'avait pas accès à ces sites (images.unsplash.com,
images.pexels.com, upload.wikimedia.org et cdn.pixabay.com refusés par le réseau), et l'outil de
recherche web avait épuisé son quota. Plutôt que d'intégrer des images sans pouvoir en vérifier la
source et la licence, la formation s'appuie sur les illustrations ci-dessus. Le dossier
`assets/images/` est prêt à recevoir des photos ; emplacements suggérés : couverture, diapositive 7
(séparer les argents), 27 (stock), 32 (livraisons). Pour chaque photo ajoutée, noter ici : URL de la
page, auteur, licence (Unsplash License / Pexels License), date de téléchargement.

## Références réglementaires (RDC)

Le contenu juridique et fiscal est volontairement léger. Les mentions ci-dessous viennent de
connaissances générales : elles **n'ont pas pu être revérifiées en ligne** pendant la production
(accès web limité) et sont signalées dans la présentation comme « à confirmer par un professionnel ».

- La RDC applique le droit **OHADA** depuis 2012 (adhésion au Traité OHADA).
- **Acte uniforme relatif au droit commercial général** (AUDCG, révisé en 2010) : statut de
  l'« entreprenant », qui tient au jour le jour un livre des recettes et des dépenses.
- **Acte uniforme relatif au droit comptable et à l'information financière** (AUDCIF, 2017,
  SYSCOHADA révisé) : « système minimal de trésorerie » pour les très petites entités.
- Impôts et taxes : **aucun taux n'est donné**. L'enveloppe « Obligations » est une provision
  illustrative ; les montants réels dépendent du statut et du régime de Billy et se vérifient
  auprès de la Direction Générale des Impôts (DGI, https://www.dgi.gouv.cd), de l'administration
  provinciale ou d'un professionnel.
- Taux de change : 2 800 CDF pour 1 USD est un **taux illustratif** ; utiliser le taux du jour
  (Banque Centrale du Congo, https://www.bcc.cd) ou le taux réellement obtenu.

## Hypothèses pédagogiques

Tous les chiffres de Billy (prix, coûts, ventes, charges, stock, étude de cas d'avril) sont des
hypothèses réalistes construites pour la formation, cohérentes entre elles (chaque calcul est
détaillé dans les notes de l'intervenant) et à remplacer par ses données réelles.
