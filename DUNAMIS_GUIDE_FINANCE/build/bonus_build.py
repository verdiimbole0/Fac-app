"""Construit le Kit du candidat : PDF, DOCX, XLSX, TXT, puis le ZIP unique.
Usage : python3 build/bonus_build.py"""
import os, sys, shutil, zipfile, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
KIT = os.path.join(ROOT, '02_KIT_DU_CANDIDAT')
SRC = os.path.join(ROOT, 'sources', 'bonus')
from bonus_lib import md_to_pdf
import data_entretien as E, data_prompts as PR, data_glossaire as GL
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH

NAVY = RGBColor(0x1B, 0x1B, 0x1B); GOLD = RGBColor(0xC4, 0x16, 0x1C)
pages = {}


def esc(s):
    return s.replace('|', '·')


def out(*p):
    path = os.path.join(KIT, *p); os.makedirs(os.path.dirname(path), exist_ok=True); return path


# ---------------------------------------------------------------- Bonus 2
def b2():
    md = open(os.path.join(SRC, 'B2_fiches.md'), encoding='utf-8').read()
    pages['Fiches'] = md_to_pdf(md, out('03_FICHES_DE_REVISION', 'Fiches_Revision_Finance.pdf'), 'BONUS 2',
                                'Fiches de révision finance', 'Douze fiches pour réviser l\'essentiel la veille d\'un test ou d\'un entretien.', 'Fiches de révision')


# ---------------------------------------------------------------- Bonus 3 (manuel)
CLASSEURS = [
    ('Tableau_Amortissement.xlsx', 'Emprunt ; Immobilisation', 'Tableau d\'amortissement d\'un emprunt à mensualités constantes (jusqu\'à 360 mois) et plan d\'amortissement linéaire au prorata temporis.', 'VPM (PMT), MOIS.DECALER (EDATE), ARRONDI, SI, MIN', 'Mensualité 5 054,09 ; coût du crédit 31 947,36 ; contrôle OK', 'Tome 1 : 6 ; tome 2 : 2, 5 et 14'),
    ('Analyse_Financiere_Ratios.xlsx', 'Données ; Ratios', 'Calcul du fonds de roulement, du BFR, de la trésorerie nette et de douze ratios à partir du bilan et du compte de résultat de Kivu Distribution SARL (fictive).', 'Références entre onglets, SI, ABS', 'FR 60 000 ; BFR 70 000 ; TN −10 000 ; ROE 19,1 %', 'Tome 1 : 5 ; tome 2 : 4'),
    ('Bilan.xlsx', 'Bilan', 'Bilan simplifié en colonnes brut, amortissements et net, avec contrôle d\'équilibre actif et passif.', 'SOMME, SI, TEXTE', 'Total 370 000 ; contrôle OK', 'Tome 1 : 5 ; tome 2 : 4'),
    ('Compte_de_Resultat.xlsx', 'Compte de résultat', 'Compte de résultat en cascade avec soldes intermédiaires de gestion, poids en pourcentage du chiffre d\'affaires et CAF simplifiée.', 'SOMME, ARRONDI, MAX', 'Marge commerciale 180 000 ; EBE 65 000 ; résultat net 28 700', 'Tome 1 : 5 ; tome 2 : 4'),
    ('Rapprochement_Bancaire.xlsx', 'Rapprochement', 'État de rapprochement bancaire en deux colonnes (entreprise et banque) avec contrôle automatique.', 'SOMME, SI, TEXTE', 'Soldes rectifiés 13 650 ; rapprochement équilibré', 'Tome 2 : 3'),
    ('Suivi_Budgetaire.xlsx', 'Suivi budgétaire', 'Suivi du budget par poste au prorata des mois écoulés, avec écarts, seuil d\'alerte, statut coloré et graphique.', 'SI imbriqués, mise en forme conditionnelle, graphique', 'Carburant en alerte ; formation en sous-consommation', 'Tome 1 : 8 ; tome 2 : 7'),
    ('Analyse_des_Ecarts.xlsx', 'Écarts', 'Décomposition de l\'écart total sur charges en écart sur quantité et écart sur prix, avec contrôle.', 'Formules arithmétiques, SI, ABS', 'Carburant : 3 600 défavorable = 2 400 (quantité) + 1 200 (prix)', 'Tome 1 : 8 ; tome 2 : 7'),
    ('Tableau_De_Bord.xlsx', 'Tableau de bord', 'Huit indicateurs avec cible, sens souhaité (liste déroulante), tendance et statut calculés.', 'SI, NB.SI (COUNTIF), validation de données, mise en forme conditionnelle', '4 indicateurs atteints sur 8', 'Tome 1 : 8 ; tome 2 : 14'),
    ('Prevision_Tresorerie.xlsx', 'Plan de trésorerie', 'Plan de trésorerie sur douze mois : encaissements, décaissements, flux net, trésorerie de fin de mois reportée, alertes et graphique.', 'SOMME, SI, MIN, graphique en courbe', 'Trésorerie minimale −7 200 en janvier ; 26 300 en décembre', 'Tome 1 : 8 ; tome 2 : 7'),
    ('Rentabilite_Investissement.xlsx', 'Projet ; Sensibilité', 'VAN, TRI, indice de profitabilité et délai de récupération d\'un projet, avec table de sensibilité de la VAN au taux.', 'VAN (NPV), TRI (IRR), EQUIV (MATCH), INDEX', 'VAN 13 723,60 ; TRI 15,24 % ; délai 3,33 ans', 'Tome 1 : 8 ; tome 2 : 7 et 14'),
    ('Grand_Livre.xlsx', 'Journal ; Plan de comptes ; Balance ; Grand livre', 'Saisie du journal, contrôle d\'équilibre par pièce, balance générale automatique et extrait du grand livre d\'un compte.', 'SOMME.SI (SUMIF), SOMMEPROD, NB.SI, INDEX, EQUIV', 'Total débit = total crédit = 26 550 ; balance équilibrée', 'Tome 2 : 3 et 14'),
]


def b3():
    md = ['# Présentation du kit Excel', '',
          'Ce manuel accompagne les onze classeurs du dossier **04_EXCEL_FINANCE**. Chaque classeur contient un onglet « Lisez-moi », des **cellules jaunes** de saisie et des **cellules blanches** de calcul. Toutes les formules sont visibles : clique sur une cellule pour lire la formule dans la barre de formule. Les données de démonstration sont fictives et reprennent les exemples des deux tomes, ce qui te permet de contrôler tes calculs.', '',
          '::: {.conseil}', '**Le conseil du professionnel.** Avant de saisir tes propres données, fais une copie du classeur. Ne modifie pas les cellules blanches : elles contiennent les formules. Si un contrôle affiche « Erreur » ou « À vérifier », reprends ta saisie avant d\'interpréter les résultats.', ':::', '',
          '| Classeur | Onglets | Chapitres |', '|---|---|---|']
    md += [f'| {c[0]} | {c[1]} | {c[5]} |' for c in CLASSEURS]
    md += ['', '# Compatibilité et noms des fonctions', '',
           'Les classeurs sont enregistrés au format .xlsx. Ils s\'ouvrent avec Microsoft Excel (version 2010 ou ultérieure), LibreOffice Calc et la plupart des tableurs en ligne. Excel affiche les noms de fonctions dans la langue de son interface : une formule écrite avec VPM dans une version française apparaît sous le nom PMT dans une version anglaise. Le calcul est identique.', '',
           '| Français | Anglais | Usage dans le kit |', '|---|---|---|',
           '| SOMME | SUM | Totaux |', '| SI | IF | Contrôles et statuts |', '| SOMME.SI | SUMIF | Balance générale |', '| NB.SI | COUNTIF | Comptages de statuts |',
           '| VPM | PMT | Mensualité d\'emprunt |', '| VAN | NPV | Valeur actuelle nette |', '| TRI | IRR | Taux de rendement interne |', '| MOIS.DECALER | EDATE | Dates d\'échéance |',
           '| INDEX et EQUIV | INDEX et MATCH | Recherches |', '| ARRONDI | ROUND | Arrondis financiers |', '| AUJOURDHUI | TODAY | Relances et statuts |', '| SIERREUR | IFERROR | Cellules vides propres |', '']
    for c in CLASSEURS:
        md += [f'# {c[0].replace(".xlsx", "").replace("_", " ")}', '', f'**Objet.** {c[2]}', '', f'**Onglets.** {c[1]}.', '',
               f'**Fonctions utilisées.** {c[3]}.', '', f'**Résultat de l\'exemple fourni.** {c[4]}.', '', f'**Chapitres des deux tomes.** {c[5]}.', '']
        if c[0].startswith('Rentab'):
            md += ['::: {.piege}', '**Attention au piège.** La fonction VAN d\'Excel actualise le premier flux de la plage sélectionnée. L\'investissement de l\'année 0 ne doit donc pas être inclus dans la plage : il est ajouté à part. C\'est l\'erreur la plus fréquente en entretien technique.', ':::', '']
        if c[0].startswith('Grand'):
            md += ['::: {.piege}', '**Attention au piège.** La colonne G de l\'onglet Journal sert au calcul de l\'extrait du grand livre. Ne l\'efface pas. Pour ajouter un compte, complète l\'onglet Plan de comptes et prolonge les formules de l\'onglet Balance d\'une ligne.', ':::', '']
    md += ['# Exercices d\'entraînement', '',
           '1. Dans le tableau d\'amortissement, modifie le taux à 15 % : de combien augmente le coût total du crédit ?',
           '2. Dans l\'analyse financière, réduis le stock de 20 000 et augmente la banque du même montant : quels ratios changent et pourquoi ?',
           '3. Dans le plan de trésorerie, décale l\'investissement de mars en juin : la trésorerie devient-elle négative ?',
           '4. Dans le classeur de rentabilité, à partir de quel taux d\'actualisation la VAN devient-elle négative ? Compare avec le TRI.',
           '5. Dans le grand livre, enregistre une vente au comptant de 1 200 (débit 571, crédit 701) et vérifie la balance.', '',
           '::: {.retenir}', '**À retenir.** En entretien, ce n\'est pas la maîtrise d\'un classeur fourni qui compte, mais ta capacité à reconstruire une formule et à expliquer chaque calcul. Refais au moins trois de ces classeurs à partir d\'une feuille vide.', ':::']
    pages['Excel'] = md_to_pdf('\n'.join(md), out('04_EXCEL_FINANCE', 'Manuel_Utilisation_Excel.pdf'), 'BONUS 3',
                               'Excel pour la finance : manuel d\'utilisation', 'Onze classeurs avec formules réelles pour t\'entraîner sur les calculs demandés en test et en entretien.', 'Manuel Excel')


# ---------------------------------------------------------------- Bonus 4
GRILLE = ['| Critère | 1 | 2 | 3 | 4 | Note |', '|---|---|---|---|---|---|',
          '| Clarté et structure | Confus | Partiel | Clair | Clair et concis | ☐ |',
          '| Pertinence par rapport à la question | Hors sujet | Partielle | Pertinente | Ciblée sur le poste | ☐ |',
          '| Preuves et exemples | Aucun | Vague | Un exemple | Exemple chiffré | ☐ |',
          '| Exactitude technique | Erreurs | Approximatif | Exact | Exact et nuancé | ☐ |',
          '| Communication non verbale | Fermée | Hésitante | Posée | Assurée | ☐ |',
          '| Gestion du temps | Trop long ou trop court | Inégale | Correcte | Maîtrisée | ☐ |']


def b4():
    md = ['# Mode d\'emploi du pack', '',
          'Ce pack réunit **100 questions de motivation (FIT)**, **100 questions techniques**, **30 questions pièges**, **20 mises en situation**, **10 simulations complètes**, des **grilles d\'auto-évaluation** et **19 fiches sectorielles**. Les pistes de réponse ne sont pas des textes à réciter : elles indiquent ce que le recruteur attend. Construis tes réponses avec tes propres exemples (méthode STAR, chapitre 13 du tome 1).', '',
          '| Étape | Méthode |', '|---|---|',
          '| 1. Lire | Lis la question et cache la piste de réponse. |', '| 2. Répondre | Réponds à voix haute, en t\'enregistrant si possible. |',
          '| 3. Comparer | Compare ta réponse avec la piste. |', '| 4. Noter | Évalue-toi avec la grille de la dernière partie. |', '| 5. Recommencer | Reprends les questions notées 1 ou 2 la semaine suivante. |', '',
          '::: {.piege}', 'Ne mémorise pas des réponses mot à mot. Un recruteur expérimenté repère immédiatement une réponse apprise par cœur et pose alors une question de relance pour la déstabiliser.', ':::', '']
    n = 0
    md += ['# Partie A. 100 questions de motivation (FIT)', '']
    for cat, qs in E.FIT.items():
        md += [f'## {cat}', '', '| N° | Question | Piste de réponse |', '|---|---|---|']
        for q, r in qs:
            n += 1; md.append(f'| {n} | {esc(q)} | {esc(r)} |')
        md.append('')
    n = 0
    md += ['# Partie B. 100 questions techniques', '', '::: {.conseil}', 'Les réponses techniques renvoient aux chapitres 5 à 10 et 15 du tome 1, et aux chapitres 1 à 9 du tome 2. Vérifie toujours les références réglementaires dans le texte officiel en vigueur.', ':::', '']
    for cat, qs in E.TECH.items():
        md += [f'## {cat}', '', '| N° | Question | Éléments de réponse |', '|---|---|---|']
        for q, r in qs:
            n += 1; md.append(f'| {n} | {esc(q)} | {esc(r)} |')
        md.append('')
    md += ['# Partie C. 30 questions pièges', '', '| N° | Question | Ce qu\'il faut faire |', '|---|---|---|']
    md += [f'| {i} | {esc(q)} | {esc(r)} |' for i, (q, r) in enumerate(E.PIEGES, 1)]
    md += ['', '# Partie D. 20 mises en situation', '', '| N° | Secteur | Situation | Réponse attendue |', '|---|---|---|---|']
    md += [f'| {i} | {esc(s)} | {esc(t)} | {esc(r)} |' for i, (s, t, r) in enumerate(E.SITUATIONS, 1)]
    md += ['', '# Partie E. 10 simulations complètes', '', 'Chaque simulation dure 30 à 40 minutes. Demande à un partenaire de jouer le recruteur, ou utilise le prompt n° 1 du Bonus 6. Note-toi avec la grille de la partie F à la fin de chaque simulation.', '']
    for i, (poste, qs) in enumerate(E.SIMULATIONS, 1):
        md += [f'## Simulation {i}. {poste}', ''] + [f'{j}. {q}' for j, q in enumerate(qs, 1)] + ['', '**Note globale :** ☐ / 24     **Point fort :** ....................     **Point à travailler :** ....................', '']
    md += ['# Partie F. Grilles d\'auto-évaluation', '', '## Grille d\'évaluation d\'une réponse ou d\'une simulation', ''] + GRILLE + [
        '', '**Lecture du total (sur 24).** 6 à 11 : reprendre la préparation de fond. 12 à 17 : bonnes bases, travailler les preuves et la concision. 18 à 24 : niveau prêt pour l\'entretien.', '',
        '## Liste de contrôle de la veille de l\'entretien', '',
        '| Élément | Fait |', '|---|---|', '| J\'ai relu l\'offre et noté les cinq compétences clés | ☐ |', '| J\'ai étudié l\'employeur : activité, actualité, valeurs | ☐ |',
        '| Mes cinq histoires STAR sont prêtes | ☐ |', '| J\'ai révisé les fiches techniques du métier | ☐ |', '| J\'ai préparé trois questions à poser | ☐ |',
        '| Je connais le trajet et l\'heure d\'arrivée (15 minutes d\'avance) | ☐ |', '| Ma tenue est prête | ☐ |', '| J\'ai imprimé deux CV et préparé mes documents | ☐ |',
        '| Pour un entretien en ligne : connexion, caméra, son et arrière-plan testés | ☐ |', '| J\'ai dormi suffisamment | ☐ |', '',
        '## Bilan après l\'entretien', '', '| Question | Ma réponse |', '|---|---|', '| Quelles questions m\'ont surpris ? | |', '| Quelle réponse était la plus convaincante ? | |',
        '| Quelle réponse dois-je améliorer ? | |', '| Qu\'ai-je appris sur l\'employeur ? | |', '| Ai-je envoyé un message de remerciement ? | ☐ |', '']
    md += ['# Partie G. 19 fiches sectorielles', '', 'Ces fiches donnent des repères généraux. Les intitulés de postes et les exigences varient selon les employeurs : vérifie toujours l\'offre d\'emploi.', '']
    for i, (sec, postes, comp, defi, q) in enumerate(E.SECTEURS, 1):
        md += [f'## Fiche {i}. {sec}', '', '| Rubrique | Contenu |', '|---|---|', f'| Postes d\'entrée | {esc(postes)} |', f'| Compétences clés | {esc(comp)} |',
               f'| Défi du secteur | {esc(defi)} |', f'| Question typique | {esc(q)} |', '']
    pages['Entretien'] = md_to_pdf('\n'.join(md), out('05_PACK_ENTRETIEN', 'Questions_Entretiens_Corriges.pdf'), 'BONUS 4',
                                   'Pack entretien : questions et corrigés', '100 questions FIT, 100 questions techniques, 30 pièges, 20 situations, 10 simulations, grilles et 19 fiches sectorielles.', 'Pack entretien')


# ---------------------------------------------------------------- Bonus 5
def b5():
    md = open(os.path.join(SRC, 'B5_branding.md'), encoding='utf-8').read()
    pages['Branding'] = md_to_pdf(md, out('06_PERSONAL_BRANDING', 'Guide_Personal_Branding.pdf'), 'BONUS 5',
                                  'Personal branding en finance', 'LinkedIn, résumé, messages aux recruteurs, pitch de 60 secondes et outils de suivi.', 'Personal branding')


# ---------------------------------------------------------------- Bonus 6
def b6():
    md = ['# Règles d\'utilisation', '', '::: {.piege}', '**Attention au piège. Règle de confidentialité.** ' + PR.PRECAUTIONS_GENERALES[0], ':::', '',
          'Ces 32 prompts sont des modèles à adapter. Remplace les éléments entre crochets par tes propres informations, en respectant les précautions ci-dessous.', '',
          '| N° | Précaution générale |', '|---|---|'] + [f'| {i} | {p} |' for i, p in enumerate(PR.PRECAUTIONS_GENERALES, 1)] + [
          '', '::: {.conseil}', 'Un bon prompt précise le rôle de l\'outil, le contexte, la tâche, le format attendu et les limites (par exemple « n\'invente aucun fait »). Demande toujours à l\'outil de poser une question à la fois quand tu t\'entraînes à l\'entretien.', ':::', '']
    cat = None
    for i, (c, t, p, pr) in enumerate(PR.P, 1):
        if c != cat:
            md += [f'# {c}', '']; cat = c
        md += [f'## Prompt {i}. {t}', '', '> ' + p, '', f'**Précaution.** {pr}', '']
    md += ['# Après l\'usage', '', '- Relis la réponse de l\'outil avec esprit critique : il peut se tromper, inventer une source ou un chiffre.',
           '- Vérifie les calculs toi-même et les règles auprès des textes officiels.', '- Supprime l\'historique de conversation si tu y as saisi des informations personnelles.',
           '- Garde dans ton carnet de préparation ce que tu as appris, pas le texte produit par l\'outil.']
    pages['Prompts'] = md_to_pdf('\n'.join(md), out('07_PROMPTS_IA', 'Bibliotheque_Prompts_IA.pdf'), 'BONUS 6',
                                 'Bibliothèque de prompts d\'IA', '32 prompts pour t\'entraîner aux entretiens, aux tests et à la candidature, avec leurs précautions d\'usage.', 'Prompts d\'IA')


# ---------------------------------------------------------------- Bonus 7
SEM = [
 (1, 'Projet et diagnostic', 'Tome 1 : introduction, chapitres 1, 3 et 4', ['Auto-diagnostic de l\'introduction et notes', 'Lister vingt métiers, en retenir deux', 'Lister dix employeurs cibles et leurs offres', 'Rédiger une page « mon projet »', 'Créer le classeur de suivi et bloquer les créneaux'], 'Une page « mon projet »'),
 (2, 'Comptabilité et analyse financière', 'Tome 1 : chapitre 5 ; tome 2 : chapitres 3 et 4', ['Partie double et états financiers', 'FR, BFR, TN : refaire l\'exemple Kivu', 'Douze ratios avec le classeur Excel', 'Rapprochement bancaire et amortissements', 'Fiches 1 à 4 du Bonus 2'], 'Fiche de révision personnelle'),
 (3, 'Métier cible 1', 'Tome 1 : chapitre 6, 7 ou 8 ; tome 2 : chapitre 5, 6 ou 7 selon la cible', ['Lecture du chapitre du métier', 'Exercices et corrigés', 'Questions techniques du métier (Bonus 4)', 'Préparer cinq questions pour un professionnel', 'Échange de 15 minutes avec un professionnel'], 'Compte rendu d\'échange'),
 (4, 'Métier cible 2 et CV', 'Tome 1 : chapitres 9, 10 et 19 ; tome 2 : chapitres 8 et 9', ['Lecture du deuxième métier', 'Exercices du chapitre', 'Choisir un modèle de CV (Bonus 1)', 'Rédiger le CV avec réalisations chiffrées', 'Mettre à jour le profil LinkedIn (Bonus 5)'], 'CV version 1 et profil à jour'),
 (5, 'Logique des tests', 'Tome 1 : chapitre 11 ; tome 2 : chapitre 10', ['Lecture : types de tests et méthode', 'Suites logiques : 20 items', 'Série psychotechnique chronométrée n° 1', 'Analyse des erreurs par type', 'Série chronométrée n° 2'], 'Score et types d\'erreurs'),
 (6, 'Tests numériques', 'Tome 2 : chapitres 1, 2 et 11', ['Pourcentages et variations', 'Lecture de tableaux et graphiques', 'Série chronométrée n° 1', 'Fiche de formules personnelle', 'Séries chronométrées n° 2 et 3'], 'Progression du score'),
 (7, 'Tests techniques et études de cas', 'Tome 2 : chapitres 12 et 13', ['Série technique chronométrée n° 1', 'Série technique chronométrée n° 2', 'Méthode de l\'étude de cas', 'Étude de cas n° 1 en 90 minutes', 'Étude de cas n° 2 et note de synthèse'], 'Notes de synthèse rédigées'),
 (8, 'Entretien FIT', 'Tome 1 : chapitres 12, 13 et 14', ['Lecture : attentes du recruteur', 'Rédiger cinq histoires STAR', 'Pitch de 60 secondes', 'Réponses à 20 questions FIT à voix haute', 'Version de 3 minutes de « Parlez-moi de vous »'], 'Pitch enregistré'),
 (9, 'Entretien technique', 'Tome 1 : chapitre 15 ; tome 2 : chapitre 14', ['30 questions techniques à voix haute', 'Exercices Excel (tome 2, chapitre 14)', 'Reconstruire deux classeurs du Bonus 3', 'Mini-cas chiffré avec un partenaire', 'Liste des points faibles et révision'], 'Liste des points faibles'),
 (10, 'Anglais et glossaire', 'Tome 1 : chapitres 17 et 18', ['30 termes du lexique (Bonus 8)', 'Se présenter en anglais en 2 minutes', '30 termes et phrases d\'usage', 'Questions d\'entretien en anglais', 'Simulation en anglais enregistrée'], 'Entretien en anglais enregistré'),
 (11, 'Simulations complètes', 'Tome 1 : chapitre 16 ; tome 2 : chapitre 15 ; Bonus 4', ['Simulation complète n° 1', 'Analyse avec la grille', 'Simulation complète n° 2 et examen blanc n° 1 (tome 2)', 'Travail des points faibles', 'Simulation complète n° 3'], 'Grilles d\'auto-évaluation remplies'),
 (12, 'Candidatures', 'Tome 1 : chapitre 19 ; Bonus 1 et 5', ['Analyser cinq offres', 'Adapter CV et lettre à chaque offre', 'Envoyer les candidatures', 'Messages LinkedIn et relances', 'Mettre à jour le suivi des candidatures'], 'Tableau de suivi à jour'),
 (13, 'Consolidation', 'Fiches du Bonus 2 ; tome 1 : chapitre 22', ['Révision des points faibles techniques', 'Série de tests de contrôle', 'Simulation finale', 'Préparation du jour J (liste du Bonus 4)', 'Auto-diagnostic de fin de programme'], 'Liste du jour J prête'),
]


def b7():
    md = ['# Le principe du programme', '',
          'Le programme dure treize semaines, à raison de 60 à 90 minutes par jour en semaine et de 2 à 3 heures le samedi. Il suit l\'ordre des deux tomes : les bases techniques, puis les tests, puis l\'entretien, puis la candidature. Si ton concours a lieu plus tôt, garde l\'ordre et réduis la durée de chaque bloc (prompt n° 29 du Bonus 6).', '',
          '| Jour | Type d\'activité |', '|---|---|', '| Lundi | Lecture et prise de notes |', '| Mardi | Exercices et corrigés |', '| Mercredi | Tests chronométrés ou travail pratique |',
          '| Jeudi | Préparation orale |', '| Vendredi | Anglais ou consolidation |', '| Samedi | Séance longue : étude de cas, simulation ou candidature |', '| Dimanche | Repos et bilan de 20 minutes dans le classeur |', '',
          '::: {.conseil}', '**Le conseil du professionnel.** Note chaque dimanche tes heures, ton score et le livrable dans **Suivi_Preparation.xlsx**. Une semaine est validée si tu as réalisé au moins 80 % des heures prévues et terminé le livrable.', ':::', '']
    jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']
    for n, th, ch, tasks, liv in SEM:
        md += [f'# Semaine {n}. {th}', '', f'**Chapitres.** {ch}.     **Livrable.** {liv}.', '', '| Jour | Tâche | Fait |', '|---|---|---|']
        md += [f'| {j} | {t} | ☐ |' for j, t in zip(jours, tasks)]
        md += ['| Samedi | Séance longue : ' + ('étude de cas ou simulation' if n >= 7 else 'exercices de synthèse et rattrapage') + ' | ☐ |',
               '| Dimanche | Bilan : heures, score, livrable, priorité de la semaine suivante | ☐ |', '',
               '**Mon bilan.** Heures réalisées : ........     Score aux tests : ........     Point fort : ....................     Priorité : ....................', '']
    md += ['# Après les 90 jours', '', 'Refais l\'auto-diagnostic de l\'introduction et compare-le avec ton premier résultat. Si tu n\'as pas encore obtenu le poste visé, reprends les semaines correspondant à tes points faibles et continue d\'envoyer des candidatures ciblées. Le chapitre 21 du tome 1 explique comment analyser un échec et rebondir.']
    pages['Programme'] = md_to_pdf('\n'.join(md), out('08_PROGRAMME_90_JOURS', 'Programme_90_Jours.pdf'), 'BONUS 7',
                                   'Programme de préparation en 90 jours', 'Treize semaines, une tâche par jour, un livrable par semaine.', 'Programme de 90 jours')
    return SEM


# ---------------------------------------------------------------- Bonus 8
def b8():
    md = ['# Comment utiliser ce lexique', '',
          f'Ce lexique réunit **{len(GL.G)} termes** anglais de la finance avec leur équivalent français, une définition simple, le domaine d\'usage et une phrase d\'exemple, ainsi que **{len(GL.ABBR)} abréviations**. Apprends dix termes par jour : lis le terme, cache la traduction, dis la définition, puis lis la phrase à voix haute.', '',
          '::: {.vocabulaire}', 'Les cent vingt premiers termes figurent aussi au chapitre 18 du tome 1. Les traductions proposées sont les plus courantes en contexte professionnel ; certains termes ont d\'autres équivalents selon le domaine.', ':::', '']
    terms = sorted(GL.G, key=lambda t: t[0].lower())
    letter = None
    for en, fr, d, ctx, ph in terms:
        L = en[0].upper()
        if L != letter:
            if letter: md.append('')
            md += [f'## {L}', '', '::: {.glossaire}', '| Terme anglais | Équivalent français | Définition | Exemple |', '|---|---|---|---|'] if letter is None else [':::', '', f'## {L}', '', '::: {.glossaire}', '| Terme anglais | Équivalent français | Définition | Exemple |', '|---|---|---|---|']
            letter = L
        md.append(f'| **{esc(en)}** *({esc(ctx)})* | {esc(fr)} | {esc(d)} | *{esc(ph)}* |')
    md += [':::', '', '# Abréviations', '', '::: {.glossaire}', '| Sigle | Forme développée | Domaine |', '|---|---|---|']
    md += [f'| **{esc(a)}** | {esc(b)} | {esc(c)} |' for a, b, c in sorted(GL.ABBR, key=lambda x: x[0])]
    md += [':::']
    md = '\n'.join(md).replace('# Comment utiliser ce lexique', '# Comment utiliser ce lexique', 1)
    md = md.replace('\n## A\n', '\n# Termes de A à Z\n\n## A\n', 1)
    pages['Lexique'] = md_to_pdf(md, out('09_LEXIQUE_FINANCIER', 'Lexique_Francais_Anglais.pdf'), 'BONUS 8',
                                 'Lexique financier français et anglais', f'{len(GL.G)} termes et {len(GL.ABBR)} abréviations avec définitions et phrases d\'usage.', 'Lexique')


# ---------------------------------------------------------------- Bonus 9
def b9():
    src = open(os.path.join(ROOT, 'sources', 'tome1', '99_fin.md'), encoding='utf-8').read()
    bib = src[src.index('# Bibliographie et webographie'):src.index('# Le Kit du candidat')]
    bib = bib.replace('# Bibliographie et webographie {.unnumbered .liminaire}', '# Bibliographie et webographie')
    bib += ('\n# Comment vérifier une information\n\n| Type d\'information | Où la vérifier |\n|---|---|\n'
            '| Norme comptable OHADA | Site de l\'OHADA, texte de l\'AUDCIF et du SYSCOHADA révisé |\n| Norme IFRS | Site de l\'IFRS Foundation |\n'
            '| Règle bancaire en RDC | Site de la Banque Centrale du Congo (instructions et circulaires) |\n| Règle bancaire en zone CEMAC ou UEMOA | Sites de la BEAC, de la COBAC ou de la BCEAO |\n'
            '| Assurance en RDC | Site de l\'ARCA |\n| Lutte contre le blanchiment | Site de la CENAREF et recommandations du GAFI |\n'
            '| Normes d\'audit | Sites de l\'IAASB et de l\'IIA |\n| Fonction Excel | Documentation officielle de Microsoft |\n\n'
            '::: {.piege}\nUne information trouvée sur un forum, dans un résumé en ligne ou produite par un assistant d\'IA doit toujours être confirmée par le texte officiel avant d\'être citée dans un test ou un entretien.\n:::\n')
    pages['Bibliographie'] = md_to_pdf(bib, out('10_DOCUMENTATION', 'Bibliographie.pdf'), 'BONUS 9',
                                       'Bibliographie et sources officielles', 'Les textes, normes, institutions et ouvrages de référence pour approfondir et vérifier.', 'Bibliographie')
    txt = """SOURCES ET LICENCES
Collection DUNAMIS · NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE
Kit du candidat · Contact : dunamis578@gmail.com

1. CONTENUS ORIGINAUX
Les textes, fiches, questions, prompts, tableaux, figures et classeurs de ce kit ont été rédigés et conçus pour la collection DUNAMIS. Ils sont réservés à l'usage personnel de l'acheteur du livre. Toute reproduction, diffusion, revente ou mise en ligne, totale ou partielle, sans autorisation écrite est interdite, dans les limites prévues par la loi applicable.

2. DONNÉES FICTIVES
Toutes les entreprises, personnes, montants et parcours utilisés dans les exemples (dont Kivu Distribution SARL, les CV et les candidatures) sont fictifs. Toute ressemblance avec des personnes ou organisations réelles serait fortuite.

3. SOURCES CITÉES
Les textes juridiques, normes et publications cités dans la bibliographie appartiennent à leurs auteurs et organismes respectifs (OHADA, IFRS Foundation, IAASB, IIA, COSO, Comité de Bâle, GAFI, BCC, BEAC, COBAC, BCEAO, ARCA, CIMA, Banque mondiale, FMI, BAD, Microsoft, NIST, Union européenne). Ils sont cités à titre de référence ; aucun extrait substantiel n'est reproduit. Consulte toujours la version officielle en vigueur sur le site de l'organisme.

4. POLICES DE CARACTÈRES
Les documents PDF utilisent les polices Montserrat et Source Sans 3, distribuées sous licence SIL Open Font License 1.1, et DejaVu (licence libre Bitstream Vera et domaine public) pour certains symboles.

5. LOGICIELS
Les classeurs sont au format Office Open XML (.xlsx) et les modèles au format .docx. Ils s'ouvrent avec Microsoft Office, LibreOffice ou tout logiciel compatible. Les noms de marques cités (Excel, LinkedIn, Power BI) appartiennent à leurs propriétaires.

6. INTELLIGENCE ARTIFICIELLE
Les prompts du Bonus 6 sont des modèles d'entraînement. Ne saisis jamais de données confidentielles d'un employeur, d'un client ou d'un tiers dans un outil d'IA non autorisé. Vérifie toute réponse produite par un outil d'IA auprès d'une source officielle.

7. LIMITE DE RESPONSABILITÉ
Ce kit a une vocation pédagogique. Il ne constitue ni un conseil juridique, fiscal, comptable ou financier, ni une garantie de réussite à un test ou à un recrutement. Les règles citées peuvent évoluer après la rédaction.
"""
    open(out('10_DOCUMENTATION', 'Sources_et_Licences.txt'), 'w', encoding='utf-8').write(txt.replace('\n', '\r\n'))


# ---------------------------------------------------------------- Bonus 1 : CV et lettre
CVS = {
 'Generaliste': ('Analyste financier junior', 'Diplômé en finance et comptabilité, je maîtrise l\'analyse des états financiers, Excel et le SYSCOHADA révisé. Mon stage en direction financière m\'a appris à produire des reportings fiables dans des délais courts. Je recherche un premier poste en finance d\'entreprise ou en banque.',
   [('Stagiaire en direction financière', 'Entreprise de distribution (fictive), Kinshasa', 'Février à juillet [année]', ['Préparé le reporting mensuel de 4 agences et réduit son délai de production de 5 à 3 jours', 'Rapproché 12 comptes bancaires par mois et identifié 23 écarts, tous régularisés', 'Construit un tableau de suivi des créances clients dans Excel'])],
   ['Analyse financière', 'SYSCOHADA révisé', 'Excel avancé (RECHERCHEX, tableaux croisés dynamiques)', 'Reporting', 'Rapprochement bancaire']),
 'Audit': ('Auditeur junior', 'Titulaire d\'un master en comptabilité, contrôle et audit, j\'ai participé à des missions d\'audit légal et d\'inventaire. Rigoureux et méthodique, je souhaite rejoindre un cabinet d\'audit pour développer mon expertise.',
   [('Stagiaire auditeur', 'Cabinet d\'audit (fictif), Lubumbashi', 'Janvier à mai [année]', ['Participé à l\'inventaire physique de 3 dépôts et testé 60 références de stock', 'Réalisé des tests de circularisation sur 40 comptes clients', 'Documenté le cycle achats d\'un client et proposé 4 recommandations de contrôle interne'])],
   ['Normes ISA (notions)', 'Contrôle interne, COSO', 'SYSCOHADA révisé', 'Échantillonnage', 'Excel']),
 'Banque': ('Analyste crédit junior', 'Diplômé en banque et finance, je maîtrise l\'analyse financière, les mathématiques financières et les règles de connaissance du client. Je souhaite contribuer à la qualité du portefeuille de crédit d\'une banque commerciale.',
   [('Stagiaire au service des crédits', 'Banque commerciale (fictive), Goma', 'Mars à août [année]', ['Analysé 25 dossiers de crédit PME et rédigé les notes de synthèse', 'Calculé les capacités de remboursement et tableaux d\'amortissement', 'Contribué à la mise à jour de 80 dossiers KYC'])],
   ['Analyse crédit', 'Mathématiques financières', 'KYC et LCB-FT', 'Ratios de solvabilité', 'Excel']),
 'Conseil': ('Consultant junior en finance', 'Diplômé d\'une école de commerce, j\'ai mené une étude de marché et un diagnostic financier pour une PME. J\'aime structurer les problèmes, analyser les données et présenter des recommandations claires.',
   [('Stagiaire consultant', 'Cabinet de conseil (fictif), Kinshasa', 'Juin à novembre [année]', ['Réalisé le diagnostic financier de 2 PME et présenté 6 recommandations', 'Construit un modèle de prévision de trésorerie sur 24 mois', 'Préparé 3 présentations pour les comités de direction des clients'])],
   ['Diagnostic financier', 'Modélisation Excel', 'Présentations PowerPoint', 'Gestion de projet', 'Communication écrite']),
 'Assurance': ('Gestionnaire sinistres junior', 'Diplômé en finance avec une spécialisation en assurance, je connais le Code des assurances et les principes d\'indemnisation. Je souhaite rejoindre une compagnie d\'assurance au service des assurés.',
   [('Stagiaire au service sinistres', 'Compagnie d\'assurance (fictive), Kinshasa', 'Février à juin [année]', ['Instruit 45 déclarations de sinistres automobiles', 'Contrôlé les pièces justificatives et détecté 3 dossiers incohérents', 'Mis à jour le tableau de suivi des délais de règlement'])],
   ['Code des assurances', 'Gestion des sinistres', 'Relation client', 'Lutte contre la fraude', 'Excel']),
 'Controle_de_Gestion': ('Contrôleur de gestion junior', 'Diplômé en contrôle de gestion, je maîtrise le budget, l\'analyse des écarts et la construction de tableaux de bord. Je souhaite accompagner les opérationnels dans le pilotage de la performance.',
   [('Stagiaire contrôle de gestion', 'Entreprise industrielle (fictive), Kolwezi', 'Janvier à juin [année]', ['Construit le tableau de bord mensuel de 8 indicateurs pour la direction', 'Analysé les écarts budgétaires de 5 centres de coûts', 'Automatisé le suivi du carburant et réduit le temps de saisie de 40 %'])],
   ['Budget et écarts', 'Tableaux de bord', 'Comptabilité analytique', 'Excel avancé', 'Power BI (notions)']),
 'Analyste_Financier': ('Analyste financier', 'Diplômé en finance d\'entreprise, je réalise des analyses financières, des évaluations et des modèles de prévision. Je recherche un poste d\'analyste en entreprise, en banque d\'investissement ou en fonds.',
   [('Stagiaire analyste', 'Société d\'investissement (fictive), Kinshasa', 'Mars à septembre [année]', ['Modélisé les flux de trésorerie de 3 projets et calculé VAN et TRI', 'Comparé 10 entreprises du secteur à l\'aide de multiples', 'Rédigé 4 notes d\'analyse pour le comité d\'investissement'])],
   ['Évaluation (DCF, multiples)', 'Modélisation financière', 'VAN, TRI', 'Anglais professionnel', 'Excel']),
 'Jeune_Diplome': ('Jeune diplômé en finance', 'Titulaire d\'une licence en sciences économiques, option finance, je suis motivé pour débuter en audit, en banque ou en contrôle de gestion. Mon engagement associatif m\'a appris la rigueur et le travail en équipe.',
   [('Trésorier', 'Association étudiante (fictive), Bukavu', 'Septembre [année] à juin [année]', ['Géré un budget annuel de 6 000 USD et présenté les comptes en assemblée générale', 'Mis en place un registre des encaissements et décaissements']),
    ('Stagiaire comptable', 'PME commerciale (fictive), Bukavu', 'Juillet à août [année]', ['Saisi 600 pièces comptables dans le logiciel de l\'entreprise', 'Préparé le rapprochement bancaire mensuel'])],
   ['Comptabilité générale', 'SYSCOHADA révisé', 'Excel', 'Travail en équipe', 'Anglais intermédiaire']),
}


def set_font(doc):
    st = doc.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(10.5)
    for s in doc.sections:
        s.top_margin = s.bottom_margin = Cm(1.8); s.left_margin = s.right_margin = Cm(2)


def heading(doc, txt):
    p = doc.add_paragraph(); r = p.add_run(txt.upper()); r.bold = True; r.font.size = Pt(11.5); r.font.color.rgb = NAVY
    p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(3)
    pPr = p._p.get_or_add_pPr()
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    b = OxmlElement('w:pBdr'); bt = OxmlElement('w:bottom')
    for k, v in (('w:val', 'single'), ('w:sz', '6'), ('w:space', '1'), ('w:color', 'C4161C')): bt.set(qn(k), v)
    b.append(bt); pPr.append(b)


def cv(key, poste, profil, exps, comp):
    doc = Document(); set_font(doc)
    w = doc.add_paragraph(); r = w.add_run('EXEMPLE FICTIF À REMPLACER : nom, coordonnées, employeurs et chiffres sont inventés.'); r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x9B, 0x2C, 0x2C)
    p = doc.add_paragraph(); r = p.add_run('PRÉNOM NOM'); r.bold = True; r.font.size = Pt(20); r.font.color.rgb = NAVY; p.paragraph_format.space_after = Pt(0)
    p = doc.add_paragraph(); r = p.add_run(poste); r.bold = True; r.font.size = Pt(13); r.font.color.rgb = GOLD; p.paragraph_format.space_after = Pt(2)
    doc.add_paragraph('Ville, pays · +243 000 000 000 · prenom.nom@exemple.com · linkedin.com/in/prenom-nom').paragraph_format.space_after = Pt(2)
    heading(doc, 'Profil'); pp = doc.add_paragraph(profil); pp.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    heading(doc, 'Expérience professionnelle')
    for t, org, dates, bullets in exps:
        p = doc.add_paragraph(); r = p.add_run(t); r.bold = True; p.add_run(f' · {org}'); p.paragraph_format.space_after = Pt(0)
        p = doc.add_paragraph(); r = p.add_run(dates); r.italic = True; r.font.size = Pt(9.5); p.paragraph_format.space_after = Pt(2)
        for b in bullets: doc.add_paragraph(b, style='List Bullet')
    heading(doc, 'Formation')
    for t, d in (('Master en [spécialité]', 'Université [nom], ville · [année de début] à [année de fin] · Mémoire : [titre]'), ('Licence en [spécialité]', 'Université [nom], ville · [années]')):
        p = doc.add_paragraph(); r = p.add_run(t); r.bold = True; p.paragraph_format.space_after = Pt(0)
        doc.add_paragraph(d)
    heading(doc, 'Compétences')
    doc.add_paragraph('Techniques : ' + ', '.join(comp) + '.')
    doc.add_paragraph('Outils : Microsoft Excel, Word, PowerPoint ; logiciel comptable [nom].')
    heading(doc, 'Langues')
    doc.add_paragraph('Français : courant · Anglais : [niveau réel, par exemple B1] · [Langue nationale] : courant')
    heading(doc, 'Certifications et activités')
    doc.add_paragraph('[Certification en cours ou obtenue, avec date] · [Engagement associatif avec une responsabilité précise]')
    note = doc.add_paragraph(); r = note.add_run('Conseils ATS : garde une seule colonne, des intitulés de rubriques standards, aucune image ni tableau, et reprends les mots-clés exacts de l\'offre. Enregistre en .docx ou en PDF texte selon la demande du recruteur. Supprime ce paragraphe et la mention d\'exemple fictif avant envoi.')
    r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x55, 0x60, 0x70)
    doc.core_properties.author = 'Collection DUNAMIS'; doc.core_properties.title = f'Modèle de CV : {poste}'
    doc.save(out('02_CV_PROFESSIONNELS', f'CV_{key}.docx'))


def lettre():
    doc = Document(); set_font(doc)
    w = doc.add_paragraph(); r = w.add_run('MODÈLE À PERSONNALISER : remplace tous les éléments entre crochets. Les exemples sont fictifs.'); r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x9B, 0x2C, 0x2C)
    for l in ['[Prénom Nom]', '[Adresse ou ville]', '[Téléphone] · [Adresse électronique]']: doc.add_paragraph(l).paragraph_format.space_after = Pt(0)
    doc.add_paragraph('')
    for l in ['[Nom du recruteur ou Service des ressources humaines]', '[Nom de l\'employeur]', '[Adresse]']:
        p = doc.add_paragraph(l); p.alignment = WD_ALIGN_PARAGRAPH.RIGHT; p.paragraph_format.space_after = Pt(0)
    p = doc.add_paragraph('[Ville], le [date]'); p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p = doc.add_paragraph(); r = p.add_run('Objet : candidature au poste de [intitulé exact du poste], référence [référence de l\'offre]'); r.bold = True
    doc.add_paragraph('Madame, Monsieur,')
    paras = [
        ('Paragraphe 1 : l\'accroche (vous).', 'Votre [cabinet, banque, entreprise] [fait précis et vérifiable : activité, projet, valeur, actualité]. C\'est pourquoi l\'offre de [poste] publiée le [date] sur [source] a retenu toute mon attention.'),
        ('Paragraphe 2 : mes preuves (moi).', 'Titulaire d\'un [diplôme] en [spécialité], j\'ai effectué un stage de [durée] chez [organisation] où j\'ai [réalisation chiffrée n° 1]. J\'ai également [réalisation chiffrée n° 2], ce qui m\'a permis de développer [compétence demandée dans l\'offre].'),
        ('Paragraphe 3 : la rencontre (nous).', 'Rejoindre votre équipe me permettrait de mettre ma rigueur et ma maîtrise de [compétence] au service de [mission décrite dans l\'offre], tout en continuant à apprendre auprès de professionnels expérimentés.'),
        ('Paragraphe 4 : la conclusion.', 'Je serais heureux de vous exposer ma motivation lors d\'un entretien. Je vous prie d\'agréer, Madame, Monsieur, l\'expression de mes salutations distinguées.')]
    for t, x in paras:
        h = doc.add_paragraph(); r = h.add_run(t); r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = GOLD; h.paragraph_format.space_after = Pt(0)
        p = doc.add_paragraph(x); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    doc.add_paragraph('')
    p = doc.add_paragraph('[Prénom Nom]'); p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    note = doc.add_paragraph(); r = note.add_run('Rappels : une page maximum ; une lettre par offre ; aucune phrase générique ; relecture par une autre personne ; supprime les intertitres en rouge et cette note avant envoi.')
    r.italic = True; r.font.size = Pt(8.5)
    doc.core_properties.author = 'Collection DUNAMIS'; doc.core_properties.title = 'Modèle de lettre de motivation'
    doc.save(out('06_PERSONAL_BRANDING', 'Lettre_de_Motivation_Modele.docx'))


LISEZMOI = """LISEZ-MOI
DUNAMIS · KIT DU CANDIDAT FINANCE
Ressources des deux tomes du livre « NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE »
Tome 1 : Comprendre et se préparer · Tome 2 : Calculs et applications pratiques
Contact : dunamis578@gmail.com

CONTENU DU KIT

02_CV_PROFESSIONNELS (Bonus 1)
  Huit modèles de CV compatibles ATS (format .docx) : généraliste, audit, banque, conseil, assurance, contrôle de gestion, analyste financier, jeune diplômé. Tous les contenus sont fictifs et doivent être remplacés par ton parcours réel.

03_FICHES_DE_REVISION (Bonus 2)
  Fiches_Revision_Finance.pdf : douze fiches de synthèse.

04_EXCEL_FINANCE (Bonus 3)
  Onze classeurs avec formules réelles et Manuel_Utilisation_Excel.pdf.

05_PACK_ENTRETIEN (Bonus 4)
  Questions_Entretiens_Corriges.pdf : 100 questions FIT, 100 questions techniques, 30 questions pièges, 20 mises en situation, 10 simulations, grilles d'auto-évaluation, 19 fiches sectorielles.

06_PERSONAL_BRANDING (Bonus 5)
  Guide_Personal_Branding.pdf, Lettre_de_Motivation_Modele.docx, Benchmarking_Profils.xlsx, Suivi_Candidatures.xlsx.

07_PROMPTS_IA (Bonus 6)
  Bibliotheque_Prompts_IA.pdf : 32 prompts avec leurs précautions.
  Règle absolue : ne copie jamais de données confidentielles d'un employeur, d'un client ou d'un tiers dans un outil d'IA non autorisé.

08_PROGRAMME_90_JOURS (Bonus 7)
  Programme_90_Jours.pdf et Suivi_Preparation.xlsx.

09_LEXIQUE_FINANCIER (Bonus 8)
  Lexique_Francais_Anglais.pdf.

10_DOCUMENTATION (Bonus 9)
  Bibliographie.pdf et Sources_et_Licences.txt.

PAR OÙ COMMENCER ?
  1. Lis l'introduction du tome 1 et fais l'auto-diagnostic.
  2. Ouvre Programme_90_Jours.pdf et Suivi_Preparation.xlsx.
  3. Suis le programme semaine par semaine : chaque semaine indique les bonus à utiliser.

LOGICIELS
  PDF : tout lecteur PDF. DOCX : Microsoft Word, LibreOffice Writer ou équivalent. XLSX : Microsoft Excel 2010 ou ultérieur, LibreOffice Calc ou équivalent. Dans les classeurs, les cellules jaunes servent à la saisie et les cellules blanches contiennent les formules.

DROITS
  Ce kit est réservé à l'usage personnel de l'acheteur du livre. Toute reproduction, diffusion ou revente sans autorisation écrite est interdite. Voir 10_DOCUMENTATION/Sources_et_Licences.txt.
"""


def main():
    if os.path.isdir(KIT): shutil.rmtree(KIT)
    os.makedirs(KIT)
    for k, v in CVS.items(): cv(k, *v)
    lettre()
    subprocess.run([sys.executable, os.path.join(HERE, 'bonus_excel.py'), KIT], check=True)
    b2(); b3(); b4(); b5(); b6(); b7(); b8(); b9()
    open(os.path.join(KIT, 'LISEZ-MOI.txt'), 'w', encoding='utf-8').write(LISEZMOI.replace('\n', '\r\n'))
    z = os.path.join(ROOT, 'DUNAMIS_Kit_du_Candidat_Finance.zip')
    if os.path.exists(z): os.remove(z)
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
        for d, _, fs in sorted(os.walk(KIT)):
            for f in sorted(fs):
                p = os.path.join(d, f)
                zf.write(p, os.path.join('DUNAMIS_Kit_du_Candidat_Finance', os.path.relpath(p, KIT)))
    print('pages', pages)
    print('zip', z, os.path.getsize(z))


if __name__ == '__main__':
    main()
