"""Étape 2 de la scission (script ponctuel, déjà exécuté) :
les chapitres 5 à 10 du tome 1 ne gardent que les exercices de compréhension.
Les exercices de calcul et les études de cas sont repris et développés dans le tome 2."""
import re
from pathlib import Path

D = Path(__file__).resolve().parent.parent / 'sources' / 'tome1' / 'partie2'

# chapitre : (exercices conservés, sections de cas conservées, renvoi vers le tome 2)
GARDER = {
    5: ([8, 9], [], 'chapitres 3 et 4'),
    6: ([5, 6], [], 'chapitres 2 et 5'),
    7: ([1, 2, 4, 5], ['Mini-cas 7.A'], 'chapitre 6'),
    8: ([7], [], 'chapitre 7'),
    9: ([], [], 'chapitre 8'),
    10: ([5, 6], [], 'chapitre 9'),
}

NOUVEAUX = {
    5: [
        ("Classe chaque élément dans l'une des quatre catégories (actif, passif, charge, produit) : (a) un stock de marchandises ; (b) un emprunt bancaire ; (c) le loyer du mois ; (d) les ventes de marchandises ; (e) les créances clients ; (f) la dotation aux amortissements.",
         "(a) **Actif** : le stock est une ressource que l'entreprise contrôle et qu'elle vendra. (b) **Passif** : c'est une dette envers la banque. (c) **Charge** : il consomme une ressource de l'exercice. (d) **Produit** : il enrichit l'entreprise. (e) **Actif** : c'est un droit à encaisser. (f) **Charge** : elle constate la consommation de la valeur d'une immobilisation, sans sortie d'argent."),
        ("Vrai ou faux ? Justifie en deux phrases. « La dotation aux amortissements est une sortie de trésorerie de l'exercice. »",
         "**Faux.** La dotation est une charge calculée : elle diminue le résultat mais ne provoque aucun décaissement, puisque l'immobilisation a été payée lors de son acquisition. C'est pour cette raison qu'on la rajoute au résultat net pour calculer la capacité d'autofinancement."),
    ],
    6: [
        ("Un ami hésite entre deux offres de crédit annoncées toutes deux « à 12 % ». Explique-lui en trois phrases pourquoi ce chiffre ne suffit pas pour comparer les offres.",
         "Le taux affiché est souvent un taux nominal : selon la périodicité des remboursements, le coût réel sur un an n'est pas le même. Les frais obligatoires (frais de dossier, assurance) s'ajoutent aux intérêts. Il faut donc comparer les offres sur le taux effectif global, qui intègre ces deux éléments, et sur le coût total du crédit."),
        ("Associe chaque information au critère des « 5 C » qu'elle éclaire : (a) le client n'a jamais eu d'incident de paiement ; (b) l'entreprise apporte 30 % du coût du projet sur ses fonds propres ; (c) une hypothèque est proposée sur l'entrepôt ; (d) le secteur du client traverse une baisse des prix ; (e) le salaire net couvre largement les mensualités.",
         "(a) **Caractère** ; (b) **Capital** ; (c) **Collatéral** ; (d) **Conditions** ; (e) **Capacité**. Rappelle-toi que la capacité reste le critère décisif : une bonne garantie ne compense pas une capacité de remboursement insuffisante."),
    ],
    8: [
        ("Classe chaque coût en fixe (F) ou variable (V) pour une entreprise de distribution : (a) le loyer de l'entrepôt ; (b) les achats de marchandises ; (c) la commission des vendeurs, calculée sur le chiffre d'affaires ; (d) le salaire du comptable ; (e) l'amortissement linéaire des camions ; (f) les emballages.",
         "(a) **F** ; (b) **V** ; (c) **V** ; (d) **F** ; (e) **F** : l'amortissement linéaire ne dépend pas du volume vendu ; (f) **V**. Un coût fixe ne l'est que dans une fourchette d'activité : au-delà d'une certaine taille, il faudra un second entrepôt."),
        ("QCM. Un écart défavorable sur le **prix** d'achat d'une matière relève en premier lieu de la responsabilité : (a) de la production ; (b) des achats ; (c) du service commercial ; (d) des ressources humaines.",
         "Réponse **(b)**. Le service achats négocie les prix ; l'écart sur quantité, lui, s'analyse d'abord avec la production. Une hausse de prix peut toutefois avoir une cause extérieure (inflation, change) : l'analyse doit le dire avant de désigner un responsable."),
        ("Une entreprise affiche un bénéfice prévisionnel de 50 000 USD, mais son budget de trésorerie montre un solde négatif en mars. Comment est-ce possible ? Donne deux explications.",
         "Le résultat mesure un enrichissement, la trésorerie mesure des encaissements et des décaissements, à des dates différentes. Deux explications possibles : (1) les clients paient plus tard que les fournisseurs, de sorte que le BFR absorbe la trésorerie ; (2) un investissement payé comptant en mars sort de la trésorerie en totalité, alors que seul son amortissement pèse sur le résultat."),
    ],
    9: [
        ("QCM. La prime pure correspond : (a) à la prime payée par l'assuré, taxes comprises ; (b) au coût moyen attendu des sinistres, soit la fréquence multipliée par le coût moyen ; (c) à la commission du courtier ; (d) à la prime commerciale diminuée des taxes.",
         "Réponse **(b)**. La prime pure couvre seulement le coût attendu des sinistres. La prime commerciale y ajoute les chargements (frais de gestion, commissions, marge de sécurité), puis les taxes s'y ajoutent pour donner la prime payée par l'assuré."),
        ("Explique à un client, en trois phrases et sans calcul, ce qu'est la règle proportionnelle de capitaux et pourquoi elle existe.",
         "Si un bien est assuré pour une valeur inférieure à sa valeur réelle, l'assuré a payé une prime calculée sur une partie seulement du risque. En cas de sinistre, l'assureur l'indemnise donc dans la même proportion. Cette règle est équitable pour les autres assurés, qui paient une prime calculée sur la valeur réelle de leurs biens."),
        ("Comment une compagnie d'assurance peut-elle dégager un bénéfice avec un ratio combiné de 102 % ?",
         "Avec un ratio combiné de 102 %, l'activité technique perd 2 % des primes. Mais l'assureur encaisse les primes avant de payer les sinistres et place ces fonds : si les **produits financiers** dépassent la perte technique, le résultat global reste positif. Cette situation est fragile, car elle dépend du rendement des placements."),
    ],
    10: [
        ("Explique en trois phrases pourquoi le prix d'une obligation à taux fixe baisse quand les taux d'intérêt du marché montent.",
         "Le coupon d'une obligation à taux fixe ne change pas. Si les nouvelles obligations rapportent davantage, plus personne n'accepte d'acheter l'ancienne à son prix initial. Son prix baisse donc jusqu'à ce que son rendement soit aligné sur celui du marché."),
        ("QCM. La diversification d'un portefeuille permet de réduire : (a) le risque systématique ; (b) le risque spécifique propre à chaque titre ; (c) tous les risques ; (d) aucun risque.",
         "Réponse **(b)**. En combinant des titres qui ne réagissent pas de la même façon, on réduit le risque propre à chacun. Le risque systématique, qui touche l'ensemble du marché (récession, crise), demeure : (a) et (c) sont faux."),
    ],
}


def items(block, ch):
    """Découpe un bloc en éléments « **ch.k.** texte »."""
    parts = re.split(rf'(?m)^\*\*{ch}\.(\d+)\.\*\*\s*', block)
    return {int(parts[i]): parts[i + 1].strip() for i in range(1, len(parts), 2)}


def traiter(ch):
    f = D / f'ch{ch:02d}.md'
    t = f.read_text()
    i_ex = t.index(f'## Exercices du chapitre {ch}')
    i_cor = t.index(f'## Corrigés du chapitre {ch}')
    corps, exos, cors = t[:i_ex], t[i_ex:i_cor], t[i_cor:]
    garder, cas_gardes, renvoi = GARDER[ch]

    m = re.search(r'::: \{\.challenge\}\n(.*?)\n:::\n', exos, re.S)
    enonces = items(m.group(1), ch)
    apres = exos[m.end():]
    # sections de cas : « ## Étude de cas 6.A. ... », « ## Cas 9.A. ... », « ## Mini-cas 7.A. ... »
    cas = re.split(r'(?m)^(?=## )', apres)
    cas = [c for c in cas if c.strip()]
    cas_gardes_txt = [c for c in cas if any(c.startswith('## ' + g) for g in cas_gardes)]

    # corrigés : éléments numérotés, puis blocs « **Cas X.** »
    m2 = re.split(r'(?m)^(?=\*\*(?:Cas|Mini-cas|Étude de cas) )', cors)
    cors_num = items(m2[0].split('\n', 1)[1], ch)
    cors_cas = [c for c in m2[1:] if any(c.startswith('**' + g) for g in cas_gardes)]

    liste = [(enonces[k], cors_num[k]) for k in garder] + NOUVEAUX.get(ch, [])
    lignes_e = [f'**{ch}.{n}.** {e}' for n, (e, _) in enumerate(liste, 1)]
    lignes_c = [f'**{ch}.{n}.** {c}' for n, (_, c) in enumerate(liste, 1)]

    box = (f'::: {{.renvoi}}\nLes exercices ci-dessous vérifient ta **compréhension**. '
           f'Les calculs, les études de cas chiffrées et leurs corrigés détaillés se trouvent '
           f'dans le **tome 2** ({renvoi}).\n:::\n\n')
    out = (corps + f'## Exercices du chapitre {ch}\n\n' + box + '::: {.challenge}\n'
           + '\n\n'.join(lignes_e) + '\n:::\n\n' + ''.join(c.rstrip() + '\n\n' for c in cas_gardes_txt)
           + f'## Corrigés du chapitre {ch}\n\n' + '\n\n'.join(lignes_c) + '\n\n'
           + ''.join(c.rstrip() + '\n\n' for c in cors_cas))
    f.write_text(out.rstrip() + '\n')
    print(ch, len(liste), 'exercices', len(cas_gardes_txt), 'cas')


for c in GARDER:
    traiter(c)
