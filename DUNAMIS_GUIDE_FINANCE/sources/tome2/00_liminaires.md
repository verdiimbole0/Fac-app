::: {.droits}
## Droits d'auteur et protection {.unnumbered .nontoc}

**© DUNAMIS. Tous droits réservés.**

Le présent ouvrage est une œuvre publiée sous la collection DUNAMIS.

Toute reproduction, représentation, adaptation, traduction, distribution, commercialisation, numérisation, extraction substantielle ou diffusion, totale ou partielle, du présent ouvrage, par quelque procédé que ce soit, sans l'autorisation écrite préalable de l'auteur ou du titulaire des droits, est interdite, sauf exceptions prévues par les dispositions légales applicables.

Il est notamment interdit de reproduire, partager, revendre, mettre à disposition sur des plateformes numériques ou intégrer substantiellement le contenu de cet ouvrage dans une autre publication ou formation sans autorisation préalable.

Toute utilisation non autorisée pourra faire l'objet de mesures et recours conformément à la législation applicable en matière de propriété intellectuelle.

Pour toute demande d'autorisation, de licence, de reproduction ou de partenariat, veuillez contacter : **dunamis578@gmail.com**

Collection DUNAMIS. Publication indépendante.

*Note.* Les droits de l'auteur s'exercent conformément aux législations applicables, notamment celles relatives à la propriété intellectuelle et au droit d'auteur dans les pays où l'ouvrage est diffusé. La présente mention informe le lecteur de ces droits ; elle ne suffit pas, à elle seule, à empêcher toute copie ni à garantir une protection juridique identique dans tous les pays.

### Avertissement et non-responsabilité {.unnumbered .nontoc}

Les entreprises, personnes, montants, taux de change, taux d'imposition, situations et données chiffrées utilisés dans les exemples, exercices, études de cas, simulations et modèles de documents sont **fictifs et pédagogiques**, sauf mention contraire accompagnée d'une source. Toute ressemblance avec des entités ou des personnes réelles serait fortuite.

Cet ouvrage ne constitue ni un conseil financier, ni un conseil juridique, fiscal ou d'investissement, ni une garantie de recrutement ou de réussite à un test, un concours ou un entretien. Les règles, normes, lois et pratiques citées peuvent évoluer : vérifie toujours les textes en vigueur auprès des sources officielles avant de les appliquer. Les informations datées sont signalées comme telles et reflètent l'état des connaissances au moment de la rédaction.
:::

::: {.dedicace}
À celles et ceux qui refont le calcul une seconde fois, pour être sûrs.
:::

# Avant-propos du tome 2 {.unnumbered .liminaire}

Dans les recrutements en finance, il existe un moment de vérité : celui où l'on te tend une feuille, une calculatrice et un chronomètre. À cet instant, peu importe ce que tu sais expliquer. Ce qui compte, c'est ce que tu sais **faire** : poser le bon calcul, l'exécuter sans erreur, contrôler l'ordre de grandeur et conclure en une phrase.

Le tome 1 t'a aidé à comprendre les métiers, les notions techniques, la logique des épreuves et les attentes des recruteurs. Ce tome 2 a une seule mission : **t'entraîner**. Il est exclusivement consacré aux calculs et aux applications pratiques. Chaque chapitre rappelle les formules utiles, déroule des exemples résolus pas à pas, puis te propose des exercices gradués et des études de cas, tous corrigés en détail.

Tu y retrouveras l'esprit de la collection : des situations ancrées dans la réalité de la RDC et de l'Afrique francophone, des entreprises fictives que tu croiseras d'un chapitre à l'autre, des pièges signalés avant que tu ne tombes dedans, et le regard du recruteur sur ce qu'il évalue vraiment.

Un conseil avant de commencer : ne lis pas ce tome, **travaille-le**. Un exercice lu est oublié le lendemain ; un exercice cherché, raté, corrigé puis refait une semaine plus tard est acquis pour longtemps.

# Mode d'emploi du tome 2 {.unnumbered .liminaire}

**Organisation.** Le tome compte six parties. Les quatre premières construisent tes compétences de calcul par domaine : les outils de calcul (Partie I), la comptabilité et l'analyse financière (Partie II), la banque, l'audit et le contrôle de gestion (Partie III), l'assurance et les marchés financiers (Partie IV). Les deux dernières te placent en conditions réelles : séries de tests chronométrés (Partie V), études de cas, Excel et examens blancs (Partie VI).

**Le lien avec le tome 1.** Chaque chapitre technique renvoie au chapitre du tome 1 qui en expose les notions. Si un calcul te paraît mystérieux, relis d'abord l'explication du tome 1, puis reviens à l'exercice.

**Les trois niveaux d'exercices.** Les exercices des chapitres 1 à 9 sont classés en trois niveaux. Le **niveau 1** vérifie les automatismes : une formule, un calcul. Le **niveau 2** demande un raisonnement en plusieurs étapes. Le **niveau 3** propose des problèmes complets, proches des épreuves de recrutement. Chaque énoncé est relié à son corrigé, en fin de chapitre.

**Les encadrés.** Ce tome reprend les encadrés du tome 1 et en ajoute deux, propres à l'entraînement :

::: {.legende}
| Encadré | Rôle |
|---|---|
| **Les formules à connaître** | L'aide-mémoire du chapitre, à relire avant chaque séance |
| **La méthode pas à pas** | Les étapes à suivre, dans l'ordre, pour ne rien oublier |
| **Attention au piège** | L'erreur que commettent la plupart des candidats |
| **Le conseil du professionnel** | Une pratique de terrain recommandée |
| **Dans la réalité du terrain** | Ce qui se passe vraiment dans les entreprises |
| **Ce que le recruteur veut vraiment savoir** | L'intention cachée derrière une question ou une épreuve |
| **Challenge-toi** | Les exercices à faire, crayon en main |
:::

**Le matériel.** Une calculatrice simple suffit pour presque tous les exercices ; quelques calculs (puissances, racines) demandent une calculatrice scientifique ou un tableur. Garde un carnet de progression : note la date, le temps passé, ton score et tes erreurs.

**Le statut des données.** Les entreprises (Kivu Distribution SARL, Lumière Services SARL, Mbanza Textiles SARL, Mbuji Ciment SA, Tanganyika Agro SARL et les autres), les personnes, les montants, les taux de change, les barèmes et les taux d'intérêt utilisés sont **fictifs et choisis pour la clarté pédagogique**. Le taux de TVA de 16 %, taux général en RDC au moment de la rédaction, et les numéros de comptes du SYSCOHADA révisé sont utilisés comme repères : vérifie toujours les textes et les taux en vigueur au moment où tu les appliques.

**Les arrondis.** Les calculs intermédiaires sont conduits avec toute la précision de la calculatrice ; les résultats sont arrondis au centime ou à l'unité. Selon le moment où tu arrondis, tu peux obtenir un écart de quelques centimes : ce n'est pas une erreur.
