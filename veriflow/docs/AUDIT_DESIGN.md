# VERIFLOW — Audit de l'interface (principes de design Apple)

Audit de l'interface de bureau et web (`apps/web`) au regard de la compétence `apple-design` (principes des sessions WWDC d'Apple, transposés au web). Méthode : lecture du code (styles, composants, écrans) et examen des captures de l'application réelle produites par les tests de bout en bout.

## 1. Périmètre applicable

VERIFLOW est un outil de travail au clavier et à la souris : tableaux, formulaires, fenêtres. Il n'a ni glisser-déposer, ni balayage, ni panneau à faire glisser. Les principes liés aux gestes (suivi 1:1 du doigt, ressorts, transmission de vitesse, projection d'élan, élasticité aux bords) **ne s'appliquent pas** et n'ont pas été ajoutés : animer ce qui n'en a pas besoin irait contre les principes de « simplicité » et d'« utilité » de la même compétence. Ont été audités : réactivité, cohérence spatiale, matières, préférences d'accessibilité, typographie, retours d'information, orientation, finition.

## 2. Constats et corrections

| # | Principe | Constat | Correction |
|---|---|---|---|
| D1 | Fonctionnement (« Responsibility ») | **Deux actions étaient inopérantes sur le poste** : « Réinitialiser » un mot de passe (Paramètres > Utilisateurs) et « Annuler » une correction de donnée utilisaient `window.prompt`, qu'Electron ne prend pas en charge. Le clic ne faisait rien. | Nouvelle fenêtre de saisie de l'application (`Prompt`), avec longueur minimale vérifiée en direct. Test E2E ajouté. |
| D2 | Finition (« Craft ») | **Débordement horizontal** de toute la page à 1280 px : la colonne principale s'élargissait selon la barre du haut. Cartes coupées à droite, barre de défilement horizontale. | Colonne principale `minmax(0, 1fr)` ; listes d'organisation et de mission rétrécissables ; nom de l'utilisateur tronqué proprement. |
| D3 | Finition | **Indicateurs du tableau de bord décalés verticalement** : la marge entre cartes successives s'appliquait aussi dans les grilles. | Marge neutralisée dans les grilles et les rangées. |
| D4 | Réactivité (« Response ») | Aucun retour visuel à l'appui : les boutons ne réagissaient qu'au relâchement. | Léger enfoncement (`scale(0.97)`, 100 ms) dès l'appui sur les boutons, les entrées du menu et les onglets ; ligne de tableau marquée à l'appui. La sélection d'une page ou d'un onglet reste instantanée. |
| D5 | Cohérence spatiale | Les fenêtres apparaissaient en fondu mais disparaissaient d'un coup ; le panneau latéral entrait par la droite et disparaissait sans transition. | Entrée et sortie par le même chemin : fenêtre (légère montée + échelle), panneau (glisse depuis et vers la droite), voile (fondu). Sortie courte (140–160 ms). |
| D6 | Retours d'information | Notifications non fermables, sans animation, qui s'empilaient (y compris en double) et masquaient le contenu jusqu'à 8 s. Le type « information » n'avait pas de style. | Bouton de fermeture ; arrivée et départ par la droite ; une notification identique remplace la précédente ; style « information ». |
| D7 | Retours d'information | Les boutons de confirmation (opérations sensibles avec mot de passe) restaient cliquables pendant l'opération : double envoi possible, aucun état « en cours ». | Bouton désactivé et libellé « Opération en cours… » pendant l'opération. |
| D8 | Orientation (« Wayfinding ») | Après fermeture d'une fenêtre, le focus clavier était perdu. La fenêtre replaçait aussi le focus sur son premier champ **à chaque rendu**, ce qui pouvait déplacer le curseur pendant la saisie. | Focus placé une seule fois à l'ouverture et rendu à l'élément qui a ouvert la fenêtre. Échap ferme d'abord la fenêtre du dessus, pas le panneau en dessous. |
| D9 | Accessibilité | Aucune prise en compte de `prefers-reduced-motion`, `prefers-reduced-transparency` ni `prefers-contrast`. | Mouvement réduit : animations ramenées à un changement immédiat. Transparence réduite : barre latérale opaque. Contraste renforcé : bordures et textes secondaires plus contrastés, barre latérale opaque. |
| D10 | Confort visuel | Le passage clair ↔ sombre provoquait un saut brutal de luminosité. | Fondu bref (240 ms) lors du changement de thème, inactif en mouvement réduit. |
| D11 | Finition | L'état de synchronisation passait sur deux lignes (point au-dessus du texte). | Point et libellé sur une seule ligne. |

## 3. Points conformes, laissés en l'état

- **Typographie** : police système (San Francisco sur Mac, Segoe UI sous Windows), interlettrage négatif sur les grands titres et les chiffres clés, chiffres tabulaires dans les montants.
- **Matières** : barre latérale translucide, plus sombre que le contenu, et voile pour les fenêtres modales.
- **Libellés** : menus nommés d'après leur contenu (« Anomalies », « Constats », « Plans d'action ») ; anomalies présentées comme des indicateurs à investiguer, jamais comme des conclusions.
- **Barres des graphiques** : non animées, volontairement (données fonctionnelles).

## 4. Pistes non réalisées

- Tailles de texte en `px` : la mise à l'échelle passe aujourd'hui par le zoom (Ctrl + / Ctrl −). Passer en `rem` permettrait de suivre le réglage de taille de texte du système ; changement large, à planifier.
- Barre du haut translucide, avec le contenu défilant dessous : demande de revoir la structure de la page.

## 5. Vérification

- Typage et construction : OK.
- Tests unitaires et d'intégration : 150/150.
- E2E application de bureau (réseau coupé) : **24/24**, dont l'étape ajoutée pour D1 (fenêtre de saisie, longueur minimale, Échap, focus rendu).
- E2E en ligne + synchronisation : 15/15.
- Captures avant / après examinées : plus de débordement horizontal, indicateurs alignés, une seule entrée active dans le menu.
