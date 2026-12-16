"""Génère output/Billy_Outils_Gestion.xlsx : les outils de la formation, avec formules.

Usage : python3 build_excel.py   (depuis le dossier src)
Les valeurs d'exemple sont celles de la présentation (hypothèses pédagogiques).
"""
import datetime as dt
import sys
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

BLANK = "--vierge" in sys.argv
OUT = "../output/Billy_Outils_Gestion_Vierge.xlsx" if BLANK else "../output/Billy_Outils_Gestion.xlsx"
NAVY, RED, BLACK, WHITE = "10243A", "801F2B", "151515", "FFFFFF"
G1, G2, G5, NAVYT, REDT, INPUT = "F1F3F6", "E4E7EB", "5A6470", "E8EDF3", "F6E8EA", "FFF2CC"
F, FH = "Segoe UI", "Segoe UI Semibold"  # polices du thème de la présentation
USD = '#,##0.00;-#,##0.00;"-"'
INT = '#,##0;-#,##0;"-"'
PCT = '0.0%;-0.0%;"-"'
DATE = "dd/mm/yyyy"
NUM2 = '0.00;-0.00;"-"'
thin = Side(style="thin", color="C9CFD6")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)

wb = Workbook()
wb.remove(wb.active)


def q(name):
    return "'" + name.replace("'", "''") + "'"


def D(y, m, d):
    return dt.date(y, m, d)


M = {i: t for i, t in enumerate([None,
     "MODULE 1 · COMPRENDRE LA GESTION FINANCIÈRE", "MODULE 2 · COMPRENDRE TON ARGENT",
     "MODULE 3 · MAÎTRISER TES COÛTS ET FIXER LES BONS PRIX", "MODULE 4 · RÉPARTIR TON ARGENT ET TES BÉNÉFICES",
     "MODULE 5 · MAÎTRISER LES CHARGES ET LA TRÉSORERIE", "MODULE 6 · GÉRER LES STOCKS ET LES FOURNISSEURS",
     "MODULE 7 · GÉRER LES COMMANDES ET LES LIVRAISONS", "MODULE 8 · IDENTIFIER ET LIMITER LES PERTES ET LES RISQUES",
     "MODULE 9 · MESURER ET FAIRE GRANDIR TON BUSINESS", "MODULE 10 · TRANSFORMER LES INTENTIONS EN HABITUDES"])}
# Bandeau « kicker » de chaque onglet, comme en haut des diapositives
KICK = {"Paramètres": "RÉGLAGES · VALEURS COMMUNES À TOUS LES OUTILS", "01 Journal de caisse": M[2], "Clôture du soir": M[5],
        "Créances clientes": M[2] + " · AJOUT AU CLASSEUR", "02 Suivi des ventes": M[10], "03 Coût de revient": M[3], "04 Fixation des prix": M[3],
        "Seuil de rentabilité": M[3], "05 Suivi des charges": M[5], "06 Budget mensuel": M[5], "07 Trésorerie 4 semaines": M[5],
        "08 Fiche de stock": M[6], "Fournisseurs": M[6], "09 Commandes et livraisons": M[7], "10 Retours et pertes": M[7],
        "Petites fuites": M[8], "Matrice des risques": M[8], "11 Répartition bénéfices": M[4], "Fonds d'urgence": M[8], "12 Tableau de bord": M[9]}
HOME = "Mode d'emploi"


def sheet(name, title, desc, widths, tab=NAVY):
    ws = wb.create_sheet(name)
    ws.sheet_properties.tabColor = RED if name in ("12 Tableau de bord", HOME) else tab
    ws.sheet_view.showGridLines = False
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[L(i)].width = w
    kick = KICK.get(name, "")
    ws["A1"] = CellRichText(TextBlock(InlineFont(rFont=F, sz=9, b=True, color=RED), kick + "\n"),
                            TextBlock(InlineFont(rFont=FH, sz=18, color=NAVY), title)) if kick else title
    ws["A1"].font = Font(name=FH, size=18, color=NAVY)
    ws["A1"].alignment = Alignment(vertical="bottom", wrap_text=bool(kick))
    ws.row_dimensions[1].height = 50 if kick else 30
    if kick:
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(widths))
    ws["A2"] = desc
    ws["A2"].font = Font(name=F, size=10, color=G5)
    if name != HOME:  # bouton « Menu », comme sur chaque diapositive
        mc = ws.cell(row=1, column=len(widths) + 1, value="⌂  Menu")
        ws.column_dimensions[mc.column_letter].width = 12
        mc.hyperlink = f"#{q(HOME)}!A1"
        mc.font = Font(name=F, size=10, bold=True, color=WHITE)
        mc.fill = PatternFill("solid", fgColor=RED)
        mc.alignment = Alignment(horizontal="center", vertical="center")
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.left.text = "Billy · Prends le contrôle de ton argent"
    ws.oddFooter.left.size, ws.oddFooter.left.color = 8, G5
    ws.oddFooter.right.text = "&A · page &P / &N"
    ws.oddFooter.right.size, ws.oddFooter.right.color = 8, G5
    return ws


def st(c, bold=False, color=BLACK, fill=None, fmt=None, align=None, italic=False, size=10, border=True, wrap=False):
    c.font = Font(name=F, size=size, bold=bold, color=color, italic=italic)
    if fill:
        c.fill = PatternFill("solid", fgColor=fill)
    if fmt:
        c.number_format = fmt
    if align or wrap:
        c.alignment = Alignment(horizontal=align, vertical="center", wrap_text=wrap)
    if border:
        c.border = BOX
    return c


def inp(ws, ref, v=None, fmt=None, align=None, wrap=False, keep=False):
    """Cellule de saisie. Version vierge : la valeur d'exemple n'est pas écrite, sauf libellé de structure (keep)."""
    c = ws[ref]
    if BLANK and not keep:
        v = None
    if v is not None:
        c.value = v
    return st(c, color="0000FF", fill=INPUT, fmt=fmt, align=align, wrap=wrap)


def calc(ws, ref, f, fmt=None, bold=False, fill=None, color=BLACK, align=None):
    c = ws[ref]
    c.value = f
    return st(c, bold=bold, fmt=fmt, fill=fill, color=color, align=align)


def link(ws, ref, f, fmt=None, bold=False):
    return calc(ws, ref, f, fmt=fmt, bold=bold, color="008000")


def label(ws, ref, v, bold=False, fill=None, color=BLACK, border=True, wrap=False, italic=False, size=10):
    c = ws[ref]
    c.value = v
    return st(c, bold=bold, fill=fill, color=color, border=border, wrap=wrap, italic=italic, size=size)


def header(ws, row, headers, col=1, fill=NAVY, height=30):
    for i, h in enumerate(headers):
        c = ws.cell(row=row, column=col + i, value=h)
        st(c, bold=True, color=WHITE, fill=fill, align="center", wrap=True)
        c.font = Font(name=FH, size=10, color=WHITE)
    if height:
        ws.row_dimensions[row].height = height


def section(ws, ref, text, color=NAVY):
    c = ws[ref]
    c.value = text
    c.font = Font(name=FH, size=12, color=color)


def note(ws, ref, text, color=G5, ex=False):
    if BLANK and ex:  # calcul d'exemple de la formation : absent de la version vierge
        return
    c = ws[ref]
    c.value = text
    c.font = Font(name=F, size=9, italic=True, color=color)


def dv_list(ws, items, rng):
    dv = DataValidation(type="list", formula1='"' + ",".join(items) + '"', allow_blank=True)
    dv.error, dv.errorTitle = "Choisis une valeur dans la liste.", "Valeur non prévue"
    ws.add_data_validation(dv)
    dv.add(rng)


def red_if(ws, rng, formula):
    ws.conditional_formatting.add(rng, FormulaRule(formula=[formula], font=Font(color=RED, bold=True), fill=PatternFill("solid", fgColor=REDT)))


def input_rows(ws, r1, r2, cols, fmts):
    """Cellules vides à saisir (style « entrée »)."""
    for r in range(r1, r2 + 1):
        for c, fm in zip(cols, fmts):
            ref = f"{c}{r}"
            if ws[ref].value is None:
                inp(ws, ref, fmt=fm)


# ------------------------------------------------------------------ Mode d'emploi
ws = sheet("Mode d'emploi", "Les outils de gestion de Billy",
           "Classeur d'accompagnement de la formation « Prends le contrôle de ton argent ! » — un onglet par outil.",
           [5, 34, 62, 18, 16])
ws["A1"] = CellRichText(TextBlock(InlineFont(rFont=F, sz=9, b=True, color="C9CFD6"), "FORMATION PERSONNALISÉE · GESTION FINANCIÈRE & DÉVELOPPEMENT COMMERCIAL\n"),
                        TextBlock(InlineFont(rFont=FH, sz=22, b=True, color=WHITE), "PRENDS LE CONTRÔLE DE TON ARGENT !"))
ws["A1"].alignment = Alignment(vertical="center", wrap_text=True)
ws.merge_cells("A1:E1")
ws.row_dimensions[1].height = 70
ws["A2"] = "Les outils de gestion de Billy" + (" — modèle vierge à remplir" if BLANK else "") + " : un onglet par outil, dans l'ordre de ta routine."
ws["A2"].font = Font(name=F, size=11, color=WHITE)
ws.row_dimensions[2].height = 26
for r in (1, 2):
    for c in "ABCDE":
        ws[f"{c}{r}"].fill = PatternFill("solid", fgColor=NAVY)
ws["A3"].value = None
section(ws, "A4", "Comment lire ce classeur")
leg = [("Saisie", "Cellule à remplir avec tes chiffres (texte bleu sur fond jaune pâle).", "0000FF", INPUT),
       ("Calcul", "Formule : ne pas écraser, elle se met à jour toute seule (texte noir).", BLACK, None),
       ("Lien", "Valeur reprise d'un autre onglet (texte vert).", "008000", None),
       ("Alerte", "S'affiche en rouge quand un seuil est dépassé.", RED, REDT)]
for i, (a, b, col, fill) in enumerate(leg):
    r = 5 + i
    c = label(ws, f"B{r}", a, bold=True)
    c.font = Font(name=F, size=10, bold=True, color=col)
    if fill:
        c.fill = PatternFill("solid", fgColor=fill)
    label(ws, f"C{r}", b)
if BLANK:
    note(ws, "B10", "Tous les montants sont en USD. Commence par l'onglet Paramètres (taux de change, charges fixes, rémunération, seuils d'alerte) : les autres onglets s'en servent.")
    note(ws, "B11", "Les cellules jaunes sont vides : remplis-les avec tes chiffres. Les colonnes de calcul restent vides tant qu'une ligne n'est pas saisie.")
else:
    note(ws, "B10", "Tous les montants sont en USD. Les chiffres déjà saisis sont les exemples de la formation (hypothèses pédagogiques) : remplace-les par les tiens.")
    note(ws, "B11", "Les lignes vides sous chaque exemple sont prêtes à être remplies ; les formules des colonnes de calcul s'appliquent dès que tu saisis une ligne.")

section(ws, "A13", "Les onglets, dans l'ordre de ta routine")
header(ws, 14, ["N°", "Onglet", "À quoi il sert", "Quand", "Diapositive"])
TABS = [
    ("", "Paramètres", "Taux de change, seuils d'alerte, charges fixes et rémunération prévue, utilisés par les autres onglets.", "Au départ, puis si ça change", "—"),
    ("1", "01 Journal de caisse", "Chaque entrée et sortie d'argent, le jour même, avec le solde qui se recalcule.", "Chaque jour", "9"),
    ("", "Clôture du soir", "Fiche de contrôle quotidien : espèces + mobile money comparés aux ventes enregistrées.", "Chaque soir (15 min)", "25"),
    ("+", "Créances clientes", "Ajout : la liste « à encaisser » des ventes à crédit et des acomptes, que le journal renvoie à une liste séparée.", "Chaque jour", "9, 24"),
    ("9", "09 Commandes et livraisons", "Une ligne par commande, du paiement au reversement du livreur.", "Chaque jour", "32"),
    ("10", "10 Retours et pertes", "Chaque retour ou perte et son vrai coût ; calculateur de perte.", "À chaque retour", "33"),
    ("8", "08 Fiche de stock", "Stock par référence, taille et couleur ; valeur, point de commande, articles qui ne tournent pas.", "Chaque semaine", "28, 29"),
    ("7", "07 Trésorerie 4 semaines", "Prévision de l'argent disponible semaine par semaine, avec seuil d'alerte.", "Chaque semaine", "24"),
    ("", "Petites fuites", "Estimer et relever les petites sorties non contrôlées.", "Une semaine test, puis chaque mois", "34"),
    ("2", "02 Suivi des ventes", "Ventes du mois par catégorie : chiffre d'affaires, coût d'achat, marge, taux de marque.", "Chaque mois", "43"),
    ("5", "05 Suivi des charges", "Chaque charge classée : indispensable, optimisable, non prioritaire.", "Chaque mois", "22"),
    ("6", "06 Budget mensuel", "Prévu, réel et écarts ; les écarts de plus de 10 % sont signalés.", "Fin et début de mois", "23"),
    ("11", "11 Répartition bénéfices", "Répartir l'excédent du mois entre rémunération, obligations, réserve, croissance.", "Chaque mois", "19"),
    ("", "Fonds d'urgence", "Paliers de réserve et suivi des versements et utilisations.", "Chaque mois", "36"),
    ("12", "12 Tableau de bord", "Les 12 indicateurs mois par mois et les alertes du mois choisi.", "Chaque mois", "37, 38"),
    ("3", "03 Coût de revient", "Le vrai coût d'un article : achat + transport + emballage + frais + livraison.", "À chaque nouvel article ou lot", "11"),
    ("4", "04 Fixation des prix", "Marge, taux de marque, taux de marge, prix plancher et prix visé.", "À chaque nouvel article", "12"),
    ("", "Seuil de rentabilité", "Combien d'articles vendre dans le mois pour couvrir les charges fixes.", "Quand prix ou charges changent", "14"),
    ("", "Fournisseurs", "Grille de comparaison pondérée des fournisseurs.", "Avant un nouveau fournisseur", "30"),
    ("", "Matrice des risques", "Les 10 risques, leur priorité et la conduite à tenir.", "Chaque trimestre", "35"),
]
for i, row in enumerate(TABS):
    r = 15 + i
    for j, v in enumerate(row):
        c = label(ws, f"{L(j + 1)}{r}", v, wrap=True)
        if j == 1:
            c.hyperlink = f"#{q(v)}!A1"
            c.font = Font(name=F, size=10, color="0563C1", underline="single")
    ws.row_dimensions[r].height = 28
rr = 15 + len(TABS) + 1
note(ws, f"B{rr}", "N° = numéro de l'outil dans la présentation (Outil 1 à 12). Sans numéro : outil présenté dans une diapositive sans numéro. « + » : ajouté dans ce classeur, car nécessaire au suivi des ventes à crédit.")
note(ws, f"B{rr + 1}", "Fiscalité : aucun taux d'impôt n'est donné. Les montants « obligations » sont des provisions illustratives, à confirmer auprès de la DGI ou d'un professionnel.")

# ------------------------------------------------------------------ Paramètres
P = "Paramètres"
ws = sheet(P, "Paramètres", "Valeurs communes à plusieurs onglets. Modifie-les ici : les onglets qui les utilisent se mettent à jour.",
           [46, 14, 70])
header(ws, 4, ["Paramètre", "Valeur", "Origine / remarque"])
PARAMS = [
    ("Taux de change (CDF pour 1 USD)", 2800, "#,##0", "Taux illustratif de la formation. Remplace-le par le taux du jour (Banque Centrale du Congo) ou celui obtenu."),
    ("Charges fixes mensuelles (USD)", 120, USD, "Cas pédagogique des diapositives 14 et 36. Utilisé par « Seuil de rentabilité » et « Fonds d'urgence »."),
    ("Rémunération mensuelle prévue de Billy (USD)", 150, USD, "Diapositives 19, 20 et 36. Sert aussi à l'alerte « retraits personnels » du tableau de bord."),
    ("Taux de marque visé", 0.40, PCT, "Diapositive 12 : garder 40 % du prix de vente."),
    ("Seuil d'alerte de trésorerie — prévision hebdomadaire (USD)", 150, USD, "Diapositive 24 : environ une semaine de dépenses courantes et un petit réassort d'urgence."),
    ("Seuil d'alerte de trésorerie — fin de mois (USD)", 250, USD, "Diapositive 38 (hypothèse)."),
    ("Écart de budget à expliquer (au-delà de)", 0.10, PCT, "Diapositive 23 : chaque écart de plus de 10 % s'explique en une phrase."),
    ("Taux d'écoulement minimum d'un article", 0.25, PCT, "Hypothèse : sous 25 % du stock disponible vendu sur la période, l'article est signalé « peu de ventes »."),
]
PR = {}
REM_VIERGE = ["Taux réellement obtenu (par exemple le taux du jour de la Banque Centrale du Congo). Sert aux conversions CDF ↔ USD.",
              "Total des charges fixes d'un mois. Utilisé par « Seuil de rentabilité » et « Fonds d'urgence ».",
              "Montant fixe que tu te verses chaque mois. Sert aussi à l'alerte « retraits personnels » du tableau de bord.",
              "Part du prix de vente à garder comme marge (onglet 04 Fixation des prix).",
              "Environ une semaine de dépenses courantes et un petit réassort d'urgence (onglet 07).",
              "Trésorerie minimale souhaitée en fin de mois (alerte du tableau de bord).",
              "Au-delà de cet écart, un poste du budget est signalé « à expliquer » (onglet 06).",
              "Sous cette part du stock vendue sur la période, l'article est signalé « peu de ventes » (onglet 08)."]
for i, (a, v, fm, rem) in enumerate(PARAMS):
    rem = REM_VIERGE[i] if BLANK else rem
    r = 5 + i
    label(ws, f"A{r}", a)
    inp(ws, f"B{r}", v, fm)
    label(ws, f"C{r}", rem, wrap=True)
    ws.row_dimensions[r].height = 28
    PR[i] = f"{q(P)}!$B${r}"
TAUX, CFIX, REMU, TMV, SEUIL_H, SEUIL_M, ECART, ECOUL = (PR[i] for i in range(8))

# ------------------------------------------------------------------ 01 Journal de caisse
N = "01 Journal de caisse"
ws = sheet(N, "Outil 1 — Journal de caisse quotidien",
           "Une opération = une ligne, le jour même. Solde = solde précédent + entrée − sortie. Les ventes à crédit vont dans « Créances clientes ».",
           [12, 44, 12, 13, 13, 13, 18])
label(ws, "A4", "Solde d'ouverture (espèces + mobile money)", bold=True)
ws.merge_cells("A4:C4")
inp(ws, "D4", 120, USD)
R0, R1 = 12, 80
label(ws, "A5", "Total des entrées"); ws.merge_cells("A5:C5"); calc(ws, "D5", f"=SUM(D{R0}:D{R1})", USD)
label(ws, "A6", "Total des sorties"); ws.merge_cells("A6:C6"); calc(ws, "D6", f"=SUM(E{R0}:E{R1})", USD)
label(ws, "A7", "Solde théorique (ce que tu devrais avoir)", bold=True); ws.merge_cells("A7:C7"); calc(ws, "D7", "=D4+D5-D6", USD, bold=True)
label(ws, "A8", "Solde compté (caisse + historique mobile money)"); ws.merge_cells("A8:C8"); inp(ws, "D8", 189, USD)
label(ws, "A9", "Écart (compté − théorique) : 0 attendu", bold=True); ws.merge_cells("A9:C9"); calc(ws, "D9", '=IF(D8="","",D8-D7)', USD, bold=True)
red_if(ws, "D9", 'AND($D$9<>"",ROUND($D$9,2)<>0)')
header(ws, R0 - 1, ["Date", "Libellé", "Référence", "Entrée (USD)", "Sortie (USD)", "Solde (USD)", "Mode de paiement"])
J = [("Vente robe wax M — Mme K.", "V-0141", 35, None, "Mobile money"), ("Vente 2 sacs cabas noirs", "V-0142", 50, None, "Espèces"),
     ("Paiement livreur (2 courses)", "L-031", None, 6, "Espèces"), ("Forfait internet / data", "C-012", None, 5, "Mobile money"),
     ("Achat de 10 emballages", "A-077", None, 4, "Espèces"), ("Retrait personnel Billy (noté !)", "P-009", None, 10, "Espèces"),
     ("Acompte commande sandales — M. B.", "V-0143", 9, None, "Mobile money")]
for i, (lib, ref, e, s, m) in enumerate(J):
    r = R0 + i
    inp(ws, f"A{r}", D(2026, 3, 3), DATE); inp(ws, f"B{r}", lib); inp(ws, f"C{r}", ref)
    inp(ws, f"D{r}", e, USD); inp(ws, f"E{r}", s, USD); inp(ws, f"G{r}", m)
input_rows(ws, R0, R1, "ABCDEG", [DATE, None, None, USD, USD, None])
for r in range(R0, R1 + 1):
    calc(ws, f"F{r}", f'=IF(AND(D{r}="",E{r}=""),"",$D$4+SUM($D${R0}:D{r})-SUM($E${R0}:E{r}))', USD)
dv_list(ws, ["Espèces", "Mobile money", "Banque"], f"G{R0}:G{R1}")
ws.freeze_panes = f"A{R0}"
note(ws, "F4", "Exemple : journée du 03/03 (diapositive 9) : 120 + 94 − 25 = 189.", ex=True)
note(ws, "F5", "Références : V = vente, A = achat, L = livraison, C = charge, P = retrait personnel.")

# ------------------------------------------------------------------ Clôture du soir
N = "Clôture du soir"
ws = sheet(N, "Clôture de caisse — fiche de contrôle quotidien",
           "Chaque soir, 15 minutes : 1 compter les espèces · 2 vérifier le mobile money · 3 comparer aux ventes · 4 noter les dépenses · 5 relever les impayés · 6 noter les anomalies · 7 calculer le solde · 8 ranger les justificatifs.",
           [12, 13, 13, 14, 13, 13, 12, 12, 12, 26, 32, 12])
R0, R1 = 6, 45
header(ws, R0 - 1, ["Date", "Ventes enregistrées du jour", "Espèces encaissées (comptées)", "Mobile money (vu sur le compte)", "À reverser par le livreur",
                    "Écart inexpliqué", "Dépenses du jour", "Solde de début", "Solde de fin", "Commandes non payées", "Anomalies et actions", "Justificatifs rangés"], height=42)
inp(ws, f"A{R0}", D(2026, 3, 5), DATE)
for col, v in zip("BCDEG", [245, 142, 96, 7, 18]):
    inp(ws, f"{col}{R0}", v, USD)
inp(ws, f"H{R0}", 180, USD)
inp(ws, f"J{R0}", "CMD-223 (9 USD restants)", wrap=True)
inp(ws, f"K{R0}", "Jules reverse 7 USD avant demain midi.", wrap=True)
inp(ws, f"L{R0}", "Oui", align="center")
input_rows(ws, R0, R1, "ABCDEGJKL", [DATE, USD, USD, USD, USD, USD, None, None, None])
for r in range(R0, R1 + 1):
    calc(ws, f"F{r}", f'=IF(A{r}="","",B{r}-C{r}-D{r}-E{r})', USD, bold=True)
    if r > R0:
        calc(ws, f"H{r}", f'=IF(A{r}="","",I{r - 1})', USD)
    calc(ws, f"I{r}", f'=IF(A{r}="","",H{r}+C{r}+D{r}-G{r})', USD, bold=True)
red_if(ws, f"F{R0}:F{R1}", f'AND($F{R0}<>"",ROUND($F{R0},2)<>0)')
dv_list(ws, ["Oui", "Non"], f"L{R0}:L{R1}")
note(ws, "A3", "Écart inexpliqué = ventes enregistrées − espèces − mobile money − montant à reverser par le livreur (0 attendu). Solde de fin = début + espèces + mobile money − dépenses. Le solde de début reprend celui de la veille.")
note(ws, "A4", "Exemple : 05/03 (diapositive 25) : 245 − 142 − 96 − 7 = 0 ; 180 + 142 + 96 − 18 = 400.", ex=True)
ws.freeze_panes = f"B{R0}"

# ------------------------------------------------------------------ Créances clientes (ajout)
N = "Créances clientes"
ws = sheet(N, "Créances clientes — la liste « à encaisser »",
           "Ajout au classeur : le journal de caisse n'enregistre l'argent que le jour où il arrive. Cette liste garde la trace de ce que les clientes doivent encore.",
           [12, 12, 26, 12, 12, 12, 13, 26, 14])
R0, R1 = 7, 60
label(ws, "A4", "Total restant à encaisser", bold=True); ws.merge_cells("A4:C4"); calc(ws, "D4", f"=SUM(F{R0}:F{R1})", USD, bold=True)
label(ws, "A5", "Dont en retard (date promise dépassée)"); ws.merge_cells("A5:C5"); calc(ws, "D5", f'=SUMIF(I{R0}:I{R1},"En retard",F{R0}:F{R1})', USD)
red_if(ws, "D5", "$D$5>0")
header(ws, R0 - 1, ["Date de la vente", "Commande", "Cliente (commune)", "Montant dû", "Déjà encaissé", "Reste à encaisser", "Date promise", "Relance / commentaire", "Statut"])
for col, v, fm in [("A", D(2026, 3, 5), DATE), ("B", "CMD-223", None), ("C", "M. B. (Ngaliema)", None), ("D", 18, USD), ("E", 9, USD), ("G", D(2026, 3, 6), DATE), ("H", "Absente à la livraison ; 2e course à facturer selon la règle annoncée", None)]:
    inp(ws, f"{col}{R0}", v, fm, wrap=(col == "H"))
input_rows(ws, R0, R1, "ABCDEGH", [DATE, None, None, USD, USD, DATE, None])
for r in range(R0, R1 + 1):
    calc(ws, f"F{r}", f'=IF(D{r}="","",D{r}-E{r})', USD, bold=True)
    calc(ws, f"I{r}", f'=IF(D{r}="","",IF(F{r}<=0,"Soldée",IF(AND(G{r}<>"",TODAY()>G{r}),"En retard","En cours")))', align="center")
red_if(ws, f"I{R0}:I{R1}", f'$I{R0}="En retard"')
note(ws, "F4", "Quand la cliente paie : note l'argent dans le journal de caisse ET mets à jour « Déjà encaissé » ici.")
ws.freeze_panes = f"A{R0}"

# ------------------------------------------------------------------ 02 Suivi des ventes
N = "02 Suivi des ventes"
V2 = N
ws = sheet(N, "Outil 2 — Tableau de suivi des ventes du mois",
           "Une ligne par catégorie (ou par article). Coût d'achat unitaire = achat + transport + emballage, hors livraison et frais de paiement.",
           [22, 14, 13, 15, 15, 15, 15, 13])
label(ws, "A4", "Mois", bold=True); inp(ws, "B4", "Avril 2026")
R0, R1 = 13, 32
header(ws, 6, ["", "Quantité vendue (nette)", "", "Chiffre d'affaires", "", "Coût d'achat total", "Marge", "Taux de marque"])
label(ws, "A7", "Total du mois", bold=True, fill=NAVYT)
calc(ws, "B7", f"=SUM(B{R0}:B{R1})", INT, bold=True, fill=NAVYT)
calc(ws, "D7", f"=SUM(D{R0}:D{R1})", USD, bold=True, fill=NAVYT)
calc(ws, "F7", f"=SUM(F{R0}:F{R1})", USD, bold=True, fill=NAVYT)
calc(ws, "G7", "=D7-F7", USD, bold=True, fill=NAVYT)
calc(ws, "H7", '=IF(D7=0,"",G7/D7)', PCT, bold=True, fill=NAVYT)
for c in "CE":
    st(ws[f"{c}6"], fill=NAVY); st(ws[f"{c}7"], fill=NAVYT)
header(ws, R0 - 1, ["Catégorie / article", "Quantité vendue (nette)", "Prix unitaire", "Chiffre d'affaires", "Coût d'achat unitaire", "Coût d'achat total", "Marge", "Taux de marque"])
V = [("Robes", 22, 35, 21), ("Sacs", 18, 25, 14.5), ("Sandales", 15, 18, 9.8), ("Bijoux", 30, 8, 2.5)]
for i, (a, qn, p, cu) in enumerate(V):
    r = R0 + i
    inp(ws, f"A{r}", a); inp(ws, f"B{r}", qn, INT); inp(ws, f"C{r}", p, USD); inp(ws, f"E{r}", cu, USD)
input_rows(ws, R0, R1, "ABCE", [None, INT, USD, USD])
for r in range(R0, R1 + 1):
    calc(ws, f"D{r}", f'=IF(B{r}="","",B{r}*C{r})', USD)
    calc(ws, f"F{r}", f'=IF(B{r}="","",B{r}*E{r})', USD)
    calc(ws, f"G{r}", f'=IF(B{r}="","",D{r}-F{r})', USD)
    calc(ws, f"H{r}", f'=IF(OR(B{r}="",N(D{r})=0),"",G{r}/D{r})', PCT)
note(ws, "A9", "Exemple : avril de l'étude de cas (diapositives 43-44), ventes nettes des 2 robes retournées : 1 730 USD de ventes, 945 USD de coût d'achat.", ex=True)
note(ws, "A10", "La « marge » ici ne retire que le coût d'achat : livraisons, frais mobile money et charges fixes se retirent ensuite (voir le tableau de bord).")
ws.freeze_panes = f"A{R0}"

# ------------------------------------------------------------------ 03 Coût de revient
N = "03 Coût de revient"
CR = N
ws = sheet(N, "Outil 3 — Fiche de calcul du coût de revient",
           "Tout ce que coûte un article jusqu'à la cliente. Divise chaque frais d'un lot par le nombre d'articles qu'il concerne.",
           [36, 15, 15, 15, 4, 30, 15])


def cost_block(r0, article, lines):
    label(ws, f"A{r0}", "Article", bold=True); inp(ws, f"B{r0}", article); ws.merge_cells(f"B{r0}:D{r0}")
    header(ws, r0 + 1, ["Élément", "Montant payé (USD)", "Nombre d'articles concernés", "Par article (USD)"], height=42)
    for i, (el, m, n) in enumerate(lines):
        r = r0 + 2 + i
        inp(ws, f"A{r}", el, keep=True); inp(ws, f"B{r}", m, USD); inp(ws, f"C{r}", n, INT)
        calc(ws, f"D{r}", f'=IF(OR(B{r}="",N(C{r})=0),"",B{r}/C{r})', USD)
    rt = r0 + 2 + len(lines)
    label(ws, f"A{rt}", "Coût de revient unitaire", bold=True, fill=NAVYT)
    for c in "BC":
        st(ws[f"{c}{rt}"], fill=NAVYT)
    calc(ws, f"D{rt}", f"=SUM(D{r0 + 2}:D{rt - 1})", USD, bold=True, fill=NAVYT)
    return rt


SAC_ROW = cost_block(4, "Sac cabas (lot de 20)", [("Achat fournisseur", 240, 20), ("Transport et acheminement", 40, 20), ("Emballages", 10, 20),
                                                  ("Frais de paiement mobile money", 10, 20), ("Livraison cliente (à chaque vente)", 1, 1), ("Autre frais", None, None)])
note(ws, f"A{SAC_ROW + 1}", "Diapositive 11 : 12 + 2 + 0,50 + 0,50 + 1 = 16 USD. Si tu oublies ces frais, un sac vendu 15 USD te fait perdre 1 USD.", ex=True)
ROBE_ROW = cost_block(SAC_ROW + 3, "Robe wax", [("Achat fournisseur", 18, 1), ("Transport et acheminement", 2.5, 1), ("Emballages", 0.5, 1),
                                                ("Frais de paiement mobile money", 0.6, 1), ("Livraison cliente (à chaque vente)", 1.4, 1), ("Autre frais", None, None)])
note(ws, f"A{ROBE_ROW + 1}", "Exercice de la diapositive 11 : 18 + 2,50 + 0,50 + 0,60 + 1,40 = 23 USD.", ex=True)
B3 = ROBE_ROW + 3
cost_block(B3, "", [("Achat fournisseur", None, None), ("Transport et acheminement", None, None), ("Emballages", None, None),
                    ("Frais de paiement mobile money", None, None), ("Livraison cliente (à chaque vente)", None, None), ("Autre frais", None, None)])
note(ws, f"A{B3 + 9}", "Lot mélangé (sacs + robes) : répartis le transport au prorata du nombre d'articles ou de leur valeur d'achat, et garde la même règle. Un frais compté ici ne se recompte pas dans les charges du mois.")
section(ws, "F4", "Convertir un montant payé en CDF")
label(ws, "F5", "Montant payé (CDF)"); inp(ws, "G5", 112000, "#,##0")
label(ws, "F6", "Taux du jour (CDF pour 1 USD)"); link(ws, "G6", f"={TAUX}", '#,##0;-#,##0;"-"')
label(ws, "F7", "Montant en USD", bold=True); calc(ws, "G7", '=IF(N(G6)=0,"",G5/G6)', USD, bold=True)
note(ws, "F8", "Utilise le taux réellement obtenu le jour du paiement.")

# ------------------------------------------------------------------ 04 Fixation des prix
N = "04 Fixation des prix"
ws = sheet(N, "Outil 4 — Tableau de fixation des prix",
           "Prix = coût de revient + marge. Taux de marque = marge ÷ prix de vente. Taux de marge = marge ÷ coût. Ne jamais vendre sous le prix plancher.",
           [22, 14, 13, 12, 13, 13, 13, 15, 13, 15, 18])
label(ws, "A4", "Taux de marque visé", bold=True); link(ws, "B4", f"={TMV}", PCT)
note(ws, "C4", "À modifier dans l'onglet Paramètres.")
R0, R1 = 7, 30
header(ws, R0 - 1, ["Article", "Coût de revient", "Prix de vente", "Marge", "Taux de marque", "Taux de marge", "Prix plancher", "Prix pour le taux visé",
                    "Prix visé arrondi", "Prix de vente en CDF", "Contrôle"], height=42)
(link(ws, f"A{R0}", f'=IF({q(CR)}!B4="","",{q(CR)}!B4)') if BLANK else inp(ws, f"A{R0}", "Sac cabas")); link(ws, f"B{R0}", f'=IF(COUNT({q(CR)}!B6:B{SAC_ROW - 1})=0,"",{q(CR)}!D{SAC_ROW})', USD); inp(ws, f"C{R0}", 25, USD)
(link(ws, f"A{R0 + 1}", f'=IF({q(CR)}!B{SAC_ROW + 3}="","",{q(CR)}!B{SAC_ROW + 3})') if BLANK else inp(ws, f"A{R0 + 1}", "Robe wax")); link(ws, f"B{R0 + 1}", f'=IF(COUNT({q(CR)}!B{SAC_ROW + 5}:B{ROBE_ROW - 1})=0,"",{q(CR)}!D{ROBE_ROW})', USD); inp(ws, f"C{R0 + 1}", 35, USD)
inp(ws, f"A{R0 + 2}", "Sandales tressées"); inp(ws, f"B{R0 + 2}", 11, USD); inp(ws, f"C{R0 + 2}", 18, USD)
input_rows(ws, R0, R1, "ABC", [None, USD, USD])
for r in range(R0, R1 + 1):
    calc(ws, f"D{r}", f'=IF(OR(B{r}="",C{r}=""),"",C{r}-B{r})', USD)
    calc(ws, f"E{r}", f'=IF(OR(B{r}="",N(C{r})=0),"",D{r}/C{r})', PCT)
    calc(ws, f"F{r}", f'=IF(OR(N(B{r})=0,C{r}=""),"",D{r}/B{r})', PCT)
    calc(ws, f"G{r}", f'=IF(B{r}="","",B{r})', USD)
    calc(ws, f"H{r}", f'=IF(OR(B{r}="",$B$4>=1),"",B{r}/(1-$B$4))', USD)
    calc(ws, f"I{r}", f'=IF(H{r}="","",ROUNDUP(H{r},0))', USD, bold=True)
    calc(ws, f"J{r}", f'=IF(C{r}="","",C{r}*{TAUX})', "#,##0")
    calc(ws, f"K{r}", f'=IF(OR(B{r}="",C{r}=""),"",IF(C{r}<B{r},"Sous le coût !",IF(E{r}<$B$4,"Sous le taux visé","OK")))', align="center")
red_if(ws, f"K{R0}:K{R1}", f'$K{R0}="Sous le coût !"')
note(ws, "A3", "Exemple (diapositive 12) : sac 16 → 25 USD : marge 9, taux de marque 36 %, taux de marge 56,25 %. Pour garder 40 % : 16 ÷ 0,60 = 26,67 → 27 USD.", ex=True)
note(ws, f"A{R1 + 2}", "Avant de fixer un prix : compare 3 vendeuses comparables (prix du marché), tiens compte de ton positionnement (qualité, service, livraison) et préfère un prix rond (27 plutôt que 26,67).")
ws.freeze_panes = f"A{R0}"

# ------------------------------------------------------------------ Seuil de rentabilité
N = "Seuil de rentabilité"
ws = sheet(N, "Seuil de rentabilité — combien vendre pour ne pas perdre ?",
           "Seuil = charges fixes du mois ÷ marge par article. Seuil simplifié : prix et coût stables, hors rémunération et réserves.",
           [40, 14, 4, 12, 16, 4, 4, 4, 12, 16, 16, 16])
section(ws, "A4", "Un seul produit")
rows = [("Prix de vente (USD)", 25, USD, True), ("Coût de revient unitaire (USD)", 16, USD, True)]
label(ws, "A5", rows[0][0]); inp(ws, "B5", 25, USD)
label(ws, "A6", rows[1][0]); inp(ws, "B6", 16, USD)
label(ws, "A7", "Charges fixes du mois (USD)"); link(ws, "B7", f"={CFIX}", USD)
label(ws, "A8", "Marge par article"); calc(ws, "B8", '=IF(OR(B5="",B6=""),"",B5-B6)', USD)
label(ws, "A9", "Taux de marque"); calc(ws, "B9", '=IF(OR(B8="",N(B5)=0),"",B8/B5)', PCT)
label(ws, "A10", "Seuil exact (articles)"); calc(ws, "B10", '=IF(B8="","",IF(B8<=0,"Prix trop bas",B7/B8))', NUM2)
label(ws, "A11", "Seuil à atteindre (articles, arrondi au-dessus)", bold=True); calc(ws, "B11", '=IF(N(B8)<=0,"",ROUNDUP(B10,0))', INT, bold=True, fill=REDT, color=RED)
label(ws, "A12", "Seuil en chiffre d'affaires (USD)"); calc(ws, "B12", '=IF(N(B8)<=0,"",B7/B9)', USD)
note(ws, "A13", "Diapositive 14 : 120 ÷ 9 = 13,33 → 14 sacs ; 13 sacs = −3 USD, 14 sacs = +6 USD ; en CA : 120 ÷ 36 % = 333,33 USD.", ex=True)
section(ws, "A15", "Plusieurs produits (marge moyenne pondérée)")
header(ws, 16, ["Produit", "Part des ventes (en articles)", "", "Marge unitaire", "Marge pondérée"])
mix = [("Sacs", 0.5, 9), ("Robes", 0.3, 12), ("Sandales", 0.2, 7), (None, None, None)]
for i, (a, p, m) in enumerate(mix):
    r = 17 + i
    inp(ws, f"A{r}", a); inp(ws, f"B{r}", p, PCT); inp(ws, f"D{r}", m, USD)
    st(ws[f"C{r}"])
    calc(ws, f"E{r}", f'=IF(OR(B{r}="",D{r}=""),"",B{r}*D{r})', USD)
label(ws, "A21", "Total des parts (doit faire 100 %)"); calc(ws, "B21", "=SUM(B17:B20)", PCT)
red_if(ws, "B21", "AND(COUNT($B$17:$B$20)>0,ROUND($B$21,4)<>1)")
label(ws, "A22", "Marge moyenne par article"); calc(ws, "E22", "=SUM(E17:E20)", USD)
label(ws, "A23", "Seuil (articles, arrondi au-dessus)", bold=True); calc(ws, "E23", '=IF(N(E22)<=0,"",ROUNDUP(B7/E22,0))', INT, bold=True, fill=REDT, color=RED)
note(ws, "A24", "Diapositive 14 : 50 % × 9 + 30 % × 12 + 20 % × 7 = 9,50 USD ; seuil 120 ÷ 9,50 = 12,6 → 13 articles.", ex=True)
header(ws, 4, ["Articles vendus", "Chiffre d'affaires", "Coûts totaux", "Résultat"], col=9)
for i in range(31):
    r = 5 + i
    calc(ws, f"I{r}", i, INT)
    calc(ws, f"J{r}", f'=IF($B$8="","",I{r}*$B$5)', USD)
    calc(ws, f"K{r}", f'=IF($B$8="","",$B$7+I{r}*$B$6)', USD)
    calc(ws, f"L{r}", f'=IF($B$8="","",J{r}-K{r})', USD)
red_if(ws, "L5:L35", 'AND($L5<>"",$L5<0)')
ch = LineChart()
ch.title = "Chiffre d'affaires et coûts totaux selon les articles vendus"
ch.y_axis.title, ch.x_axis.title = "USD", "Articles vendus dans le mois"
ch.add_data(Reference(ws, min_col=10, max_col=11, min_row=4, max_row=35), titles_from_data=True)
ch.set_categories(Reference(ws, min_col=9, min_row=5, max_row=35))
ch.series[0].graphicalProperties.line.solidFill = NAVY
ch.series[1].graphicalProperties.line.solidFill = RED
for s in ch.series:
    s.smooth = False
ch.height, ch.width = 8, 16
ch.legend.position = "b"
ch.roundedCorners = False
ch.legend.overlay = False
ch.title.overlay = False
ch.x_axis.delete = False
ch.y_axis.delete = False
ws.add_chart(ch, "N4")

# ------------------------------------------------------------------ 05 Suivi des charges
N = "05 Suivi des charges"
ws = sheet(N, "Outil 5 — Tableau de suivi des charges",
           "Chaque charge est classée et justifiée. Indispensable : sans elle, tu ne vends pas. Optimisable : à négocier ou mesurer. Non prioritaire : à supprimer ou reporter.",
           [30, 18, 13, 22, 34])
label(ws, "A4", "Mois", bold=True); inp(ws, "B4", "Mars 2026")
R0, R1 = 13, 50
header(ws, 6, ["Catégorie", "Montant", "Part du total"], col=1)
ws.column_dimensions["B"].width = 18
for i, cat in enumerate(["Indispensable", "Optimisable", "Non prioritaire"]):
    r = 7 + i
    label(ws, f"A{r}", cat)
    calc(ws, f"B{r}", f'=SUMIF($B${R0}:$B${R1},A{r},$C${R0}:$C${R1})', USD)
    calc(ws, f"C{r}", f'=IF($B$10=0,"",B{r}/$B$10)', PCT)
label(ws, "A10", "Total du mois", bold=True, fill=NAVYT)
calc(ws, "B10", f"=SUM(C{R0}:C{R1})", USD, bold=True, fill=NAVYT)
calc(ws, "C10", '=IF(B10=0,"",SUM(C7:C9))', PCT, bold=True, fill=NAVYT)
header(ws, R0 - 1, ["Charge", "Catégorie", "Montant (USD)", "Justificatif", "Action"])
CH = [("Forfait internet et data", "Indispensable", 30, "Reçu mobile money", "Comparer 2 offres"), ("Publicité sponsorisée", "Optimisable", 55, "Facture plateforme", "Mesurer les ventes générées"),
      ("Courses de livraison", "Indispensable", 78, "Carnet du livreur", "Regrouper par zone"), ("Emballages premium", "Optimisable", 22, "Ticket", "Réserver aux grosses commandes"),
      ("Appli de retouche photo", "Non prioritaire", 12, "Relevé", "Résilier"), ("Taxi de prospection", "Non prioritaire", 8, "—", "Combiner avec les achats")]
for i, row in enumerate(CH):
    r = R0 + i
    for c, v, fm in zip("ABCDE", row, [None, None, USD, None, None]):
        inp(ws, f"{c}{r}", v, fm)
input_rows(ws, R0, R1, "ABCDE", [None, None, USD, None, None])
dv_list(ws, ["Indispensable", "Optimisable", "Non prioritaire"], f"B{R0}:B{R1}")
red_if(ws, f"D{R0}:D{R1}", f'AND($C{R0}<>"",OR($D{R0}="",$D{R0}="—"))')
note(ws, "D6", "Exemple : mars (diapositive 22), 205 USD.", ex=True)
note(ws, "D7", "Un justificatif manquant s'affiche en rouge.")
note(ws, "D8", "Pièges : achats impulsifs « pour la boutique », abonnements oubliés,")
note(ws, "D9", "livraisons non regroupées, petites dépenses répétées, paiements sans justificatif.")
ws.freeze_panes = f"A{R0}"

# ------------------------------------------------------------------ 06 Budget mensuel
N = "06 Budget mensuel"
ws = sheet(N, "Outil 6 — Budget mensuel (prévu, réel, écart)",
           "Prévu : rempli le dernier jour du mois précédent. Réel : rempli à la clôture avec le journal de caisse. Écart = réel − prévu.",
           [36, 13, 13, 13, 12, 12, 36])
label(ws, "A4", "Mois", bold=True); inp(ws, "B4", "Mars 2026")
label(ws, "D4", "Écart à expliquer au-delà de"); link(ws, "F4", f"={ECART}", PCT)
header(ws, 6, ["Poste", "Prévu", "Réel", "Écart (réel − prévu)", "Écart en %", "À expliquer", "Commentaire"])
BUD = [("Ventes encaissées (entrées)", 1500, 1380, "Semaine 3 très calme"), ("Achats de marchandises", 850, 870, "Réassort de robes"), ("Frais de transport", 90, 105, "Hausse du carburant"),
       ("Frais de livraison", 60, 78, "2 courses ratées"), ("Publicité", 40, 55, "Campagne prolongée"), ("Communication", 30, 30, None),
       ("Autres charges", 50, 42, "Abonnement résilié"), ("Rémunération de Billy", 150, 150, "Conforme"), ("Réserves (sécurité + obligations)", 110, 80, "Réduites faute de trésorerie"),
       ("Investissements (croissance)", 100, 0, "Reporté au mois suivant"), (None, None, None, None), (None, None, None, None)]
for i, (a, p, re_, com) in enumerate(BUD):
    r = 7 + i
    if i == 0:
        label(ws, f"A{r}", a, bold=True)
    else:
        inp(ws, f"A{r}", a, keep=True)
    inp(ws, f"B{r}", p, USD); inp(ws, f"C{r}", re_, USD); inp(ws, f"G{r}", com)
    calc(ws, f"D{r}", f'=IF(AND(B{r}="",C{r}=""),"",N(C{r})-N(B{r}))', USD)
    calc(ws, f"E{r}", f'=IF(N(B{r})=0,"",D{r}/B{r})', PCT)
    calc(ws, f"F{r}", f'=IF(E{r}="","",IF(ABS(E{r})>$F$4,"Oui",""))', align="center")
label(ws, "A6", "Poste", bold=True, fill=NAVY, color=WHITE)
note(ws, "A5", "Ligne 7 = entrées d'argent ; lignes 8 à 18 = sorties d'argent (ajoute tes postes sur les lignes vides).")
label(ws, "A19", "Total des sorties", bold=True, fill=NAVYT)
for c in "BC":
    calc(ws, f"{c}19", f"=SUM({c}8:{c}18)", USD, bold=True, fill=NAVYT)
calc(ws, "D19", "=C19-B19", USD, bold=True, fill=NAVYT); calc(ws, "E19", '=IF(B19=0,"",D19/B19)', PCT, fill=NAVYT); st(ws["F19"], fill=NAVYT); st(ws["G19"], fill=NAVYT)
label(ws, "A20", "Solde (entrées − sorties)", bold=True, fill=NAVYT)
calc(ws, "B20", "=B7-B19", USD, bold=True, fill=NAVYT); calc(ws, "C20", "=C7-C19", USD, bold=True, fill=NAVYT); calc(ws, "D20", "=C20-B20", USD, bold=True, fill=NAVYT)
st(ws["E20"], fill=NAVYT); st(ws["F20"], fill=NAVYT); st(ws["G20"], fill=NAVYT)
red_if(ws, "F7:F18", '$F7="Oui"')
red_if(ws, "B20:D20", "B$20<0")
note(ws, "A22", "Lecture : sur une sortie, un écart positif est un dépassement ; sur les ventes, un écart négatif est un manque à gagner.")
note(ws, "A23", "Exemple (diapositive 23) : sorties prévues 1 480, réelles 1 410 ; solde prévu +20, réel −30 (comblé par la trésorerie de départ).", ex=True)
note(ws, "A24", "Les « achats de marchandises » sont des sorties d'argent : ils ne sont pas égaux au coût des articles vendus du mois.")

# ------------------------------------------------------------------ 07 Trésorerie 4 semaines
N = "07 Trésorerie 4 semaines"
ws = sheet(N, "Outil 7 — Prévision de trésorerie sur 4 semaines",
           "Part de l'argent disponible aujourd'hui, ajoute les encaissements attendus, retire les décaissements prévus, semaine par semaine.",
           [38, 13, 13, 13, 13, 15])
header(ws, 4, ["", "Semaine 1", "Semaine 2", "Semaine 3", "Semaine 4", "Total 4 semaines"])
label(ws, "A5", "Solde de début", bold=True)
inp(ws, "B5", 300, USD)
for c, p in zip("CDE", "BCD"):
    calc(ws, f"{c}5", f"={p}18", USD, bold=True)
st(ws["F5"])
TR = [("+ Ventes encaissées (espèces, mobile money)", [340, 320, 300, 400]), ("+ Créances clientes encaissées", [0, 40, 0, 60]), ("+ Autre encaissement", [None] * 4),
      ("− Achats de marchandises", [0, 620, 0, 150]), ("− Transport et livraison", [40, 70, 45, 50]), ("− Publicité et communication", [25, 20, 25, 20]),
      ("− Rémunération de Billy", [0, 0, 0, 150]), ("− Autres charges", [15, 15, 15, 25]), ("− Autre décaissement", [None] * 4)]
for i, (a, vals) in enumerate(TR):
    r = 6 + i
    label(ws, f"A{r}", a)
    for c, v in zip("BCDE", vals):
        inp(ws, f"{c}{r}", v, USD)
    calc(ws, f"F{r}", f"=SUM(B{r}:E{r})", USD)
for r, lab_, f in [(16, "Total des encaissements", "=SUM({c}6:{c}8)"), (17, "Total des décaissements", "=SUM({c}9:{c}14)"), (18, "Solde de fin", "={c}5+{c}16-{c}17")]:
    label(ws, f"A{r}", lab_, bold=True, fill=NAVYT)
    for c in "BCDE":
        calc(ws, f"{c}{r}", f.format(c=c), USD, bold=True, fill=NAVYT)
    calc(ws, f"F{r}", f.format(c="F") if r < 18 else "=E18", USD, bold=True, fill=NAVYT)
calc(ws, "F5", "=B5", USD)
label(ws, "A15", "")
label(ws, "A19", "Seuil d'alerte")
for c in "BCDE":
    link(ws, f"{c}19", f"={SEUIL_H}", USD)
label(ws, "A20", "Alerte", bold=True)
for c in "BCDE":
    calc(ws, f"{c}20", f'=IF($B$5="","",IF({c}18<0,"Caisse négative !",IF({c}18<{c}19,"Sous le seuil","OK")))', align="center")
red_if(ws, "B18:E18", 'AND($B$5<>"",B$18<B$19)')
red_if(ws, "B20:E20", 'AND(B$20<>"",B$20<>"OK")')
note(ws, "A22", "Exemple (diapositive 24) : 560, 195, 410, 475 USD ; la semaine 2 est la plus risquée car le réassort de 620 USD tombe en même temps.", ex=True)
note(ws, "A23", "Si le solde passe sous le seuil : déplace ce qui peut l'être (rémunération en fin de mois, réassort fractionné, acompte demandé).")
lc = LineChart()
lc.title = "Solde de fin de semaine et seuil d'alerte"
lc.add_data(Reference(ws, min_col=1, max_col=5, min_row=18, max_row=19), from_rows=True, titles_from_data=True)
lc.set_categories(Reference(ws, min_col=2, max_col=5, min_row=4))
lc.series[0].graphicalProperties.line.solidFill = NAVY
lc.series[1].graphicalProperties.line.solidFill = RED
for s_ in lc.series:
    s_.smooth = False
lc.height, lc.width = 7.5, 14
lc.legend.position = "b"
lc.roundedCorners = False
lc.legend.overlay = False
lc.title.overlay = False
lc.x_axis.delete = False
lc.y_axis.delete = False
ws.add_chart(lc, "H4")

# ------------------------------------------------------------------ 08 Fiche de stock
N = "08 Fiche de stock"
ws = sheet(N, "Outil 8 — Fiche de suivi des stocks",
           "Une référence par modèle × taille × couleur. Stock = initial + entrées − sorties. Valeur = stock × coût de revient (pas le prix de vente).",
           [9, 22, 12, 8, 11, 9, 9, 9, 9, 11, 11, 12, 12, 11, 11, 12, 16])
label(ws, "A4", "Période", bold=True); ws.merge_cells("A4:B4"); inp(ws, "C4", "Mars 2026")
label(ws, "A5", "Nombre de jours de la période", bold=True); ws.merge_cells("A5:B5"); inp(ws, "C5", 30, INT)
label(ws, "A6", "Taux d'écoulement minimum"); ws.merge_cells("A6:B6"); link(ws, "C6", f"={ECOUL}", PCT)
R0, R1 = 12, 60
label(ws, "E4", "Articles en stock", bold=True); ws.merge_cells("E4:G4"); calc(ws, "H4", f"=SUM(I{R0}:I{R1})", INT, bold=True)
label(ws, "E5", "Valeur du stock (USD)", bold=True); ws.merge_cells("E5:G5"); calc(ws, "H5", f"=SUM(L{R0}:L{R1})", USD, bold=True)
label(ws, "E6", "Références à commander"); ws.merge_cells("E6:G6"); calc(ws, "H6", f'=COUNTIF(Q{R0}:Q{R1},"Commander")', INT)
label(ws, "E7", "Références qui tournent peu"); ws.merge_cells("E7:G7"); calc(ws, "H7", f'=COUNTIF(Q{R0}:Q{R1},"Peu de ventes")', INT)
header(ws, R0 - 1, ["Réf.", "Désignation", "Catégorie", "Taille", "Couleur", "Qté initiale", "Entrées", "Sorties", "Stock restant", "Coût unitaire", "Prix de vente",
                    "Valeur du stock", "Taux d'écoulement", "Délai fournisseur (jours)", "Stock de sécurité", "Point de commande", "Alerte"], height=42)
STK = [("R-101", "Robe wax cintrée", "Robe", "M", "Bleu", 6, 4, 7, 23, 35, 1), ("R-102", "Robe wax cintrée", "Robe", "L", "Bleu", 5, 0, 1, 23, 35, 1),
       ("S-210", "Sac cabas", "Sac", "U", "Noir", 8, 10, 12, 16, 25, 2), ("S-211", "Sac cabas", "Sac", "U", "Bordeaux", 6, 0, 1, 16, 25, 1),
       ("C-305", "Sandales tressées", "Chaussure", "38", "Camel", 4, 6, 8, 11, 18, 1), ("C-306", "Sandales tressées", "Chaussure", "41", "Camel", 4, 0, 0, 11, 18, 1),
       ("B-401", "Boucles d'oreilles", "Bijou", "U", "Doré", 20, 0, 9, 3, 8, 1)]
for i, (ref, des, cat, t, col, q0, e, s, cu, pv, sec) in enumerate(STK):
    r = R0 + i
    for c, v, fm in zip("ABCDEFGHJKNO", [ref, des, cat, t, col, q0, e, s, cu, pv, 10, sec], [None] * 5 + [INT, INT, INT, USD, USD, INT, INT]):
        inp(ws, f"{c}{r}", v, fm)
input_rows(ws, R0, R1, "ABCDEFGHJKNO", [None] * 5 + [INT, INT, INT, USD, USD, INT, INT])
for r in range(R0, R1 + 1):
    calc(ws, f"I{r}", f'=IF(A{r}="","",N(F{r})+N(G{r})-N(H{r}))', INT, bold=True)
    calc(ws, f"L{r}", f'=IF(A{r}="","",I{r}*J{r})', USD)
    calc(ws, f"M{r}", f'=IF(OR(A{r}="",N(F{r})+N(G{r})=0),"",N(H{r})/(N(F{r})+N(G{r})))', PCT)
    calc(ws, f"P{r}", f'=IF(OR(A{r}="",N($C$5)=0,N{r}=""),"",ROUNDUP(N(H{r})/$C$5*N{r},0)+N(O{r}))', INT)
    calc(ws, f"Q{r}", f'=IF(A{r}="","",IF(AND(P{r}<>"",I{r}<=P{r}),"Commander",IF(AND(M{r}<>"",M{r}<$C$6),"Peu de ventes","")))', align="center")
red_if(ws, f"Q{R0}:Q{R1}", f'$Q{R0}="Commander"')
ws.conditional_formatting.add(f"Q{R0}:Q{R1}", FormulaRule(formula=[f'$Q{R0}="Peu de ventes"'], font=Font(color=NAVY, bold=True), fill=PatternFill("solid", fgColor=NAVYT)))
note(ws, "J4", "Point de commande = ventes par jour × délai fournisseur + stock de sécurité, arrondi au-dessus.")
note(ws, "J5", "Ex. sac noir : 12 ventes en 30 jours = 0,4/jour × 10 jours = 4, + 2 de sécurité → recommander quand il en reste 6 (diapositive 29).", ex=True)
note(ws, "J6", "Délais de 10 jours et stocks de sécurité de 1 : hypothèses à remplacer (seul le sac noir est donné dans la formation).", ex=True)
note(ws, "J7", "« Peu de ventes » : à écouler au-dessus du coût de revient, ou à commander à l'unité. Exemple : fiche au 31/03 (diapositive 28), 35 articles, 436 USD." if not BLANK else "« Peu de ventes » : à écouler au-dessus du coût de revient, ou à commander à l'unité.")
ws.freeze_panes = f"C{R0}"

# ------------------------------------------------------------------ Fournisseurs
N = "Fournisseurs"
ws = sheet(N, "Grille de comparaison des fournisseurs",
           "Note chaque critère de 1 (mauvais) à 5 (excellent). Les poids sont à adapter : si la trésorerie est tendue, les conditions de paiement pèsent plus.",
           [34, 11, 22, 22, 22, 22])
header(ws, 4, ["Critère", "Poids"])
for c in "CDEF":
    st(ws[f"{c}4"], fill=NAVY)
if BLANK:
    for c, n_ in zip("CDEF", ["Fournisseur 1", "Fournisseur 2", "Fournisseur 3", "Fournisseur 4"]):
        inp(ws, f"{c}4", n_, keep=True)
else:
    inp(ws, "C4", "A · Grossiste local"); inp(ws, "D4", "B · Importateur via intermédiaire"); inp(ws, "E4", "C · Atelier local"); inp(ws, "F4", None)
for c in "CDEF":
    ws[f"{c}4"].alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
ws.row_dimensions[4].height = 30
CRIT = [("Prix", 0.25, [3, 5, 3]), ("Qualité", 0.25, [4, 3, 5]), ("Délai de livraison", 0.15, [5, 2, 4]), ("Fiabilité des quantités", 0.15, [4, 3, 5]),
        ("Conditions de paiement", 0.10, [3, 2, 4]), ("Retours et SAV", 0.10, [4, 2, 5])]
for i, (a, w, notes) in enumerate(CRIT):
    r = 5 + i
    inp(ws, f"A{r}", a, keep=True); inp(ws, f"B{r}", w, PCT)
    for c, v in zip("CDEF", notes + [None]):
        inp(ws, f"{c}{r}", v, INT, align="center")
dv = DataValidation(type="whole", operator="between", formula1="1", formula2="5", allow_blank=True)
dv.error = "Note de 1 à 5."
ws.add_data_validation(dv)
dv.add("C5:F10")
label(ws, "A11", "Total des poids (doit faire 100 %)", bold=True); calc(ws, "B11", "=SUM(B5:B10)", PCT, bold=True)
red_if(ws, "B11", "AND(COUNT($B$5:$B$10)>0,ROUND($B$11,4)<>1)")
label(ws, "A12", "Note pondérée (sur 5)", bold=True, fill=NAVYT); st(ws["B12"], fill=NAVYT)
for c in "CDEF":
    calc(ws, f"{c}12", f'=IF(COUNT({c}5:{c}10)=0,"",SUMPRODUCT($B$5:$B$10,{c}5:{c}10))', NUM2, bold=True, fill=NAVYT, align="center")
label(ws, "A13", "Meilleur fournisseur selon la grille", bold=True)
calc(ws, "C13", '=IF(COUNT(C12:F12)=0,"",INDEX(C4:F4,MATCH(MAX(C12:F12),C12:F12,0)))', bold=True, color=RED)
ws.merge_cells("C13:F13")
note(ws, "A15", "Exemple (diapositive 30) : A = 3,80 ; B = 3,15 ; C = 4,25. Le moins cher (B) n'est pas le meilleur : délais, qualité et retours coûtent aussi de l'argent.", ex=True)
note(ws, "A16", "Bonnes pratiques : comparer au moins 3 fournisseurs, négocier (volume, paiement, retours), tester un échantillon, compter à la réception, garder les factures, 2 fournisseurs par catégorie clé.")

# ------------------------------------------------------------------ 09 Commandes et livraisons
N = "09 Commandes et livraisons"
ws = sheet(N, "Outil 9 — Suivi des commandes et livraisons",
           "Une ligne par commande, mise à jour à chaque étape. Le livreur reverse le jour même ; tout écart se règle avant la course suivante.",
           [11, 12, 24, 22, 11, 16, 13, 13, 12, 11, 20, 30])
R0, R1 = 13, 80
label(ws, "A4", "Commandes", bold=True); ws.merge_cells("A4:B4"); calc(ws, "C4", f'=COUNTA(A{R0}:A{R1})', INT)
label(ws, "A5", "Montant total des commandes"); ws.merge_cells("A5:B5"); calc(ws, "C5", f"=SUM(E{R0}:E{R1})", USD)
label(ws, "A6", "Encaissé ou reversé"); ws.merge_cells("A6:B6"); calc(ws, "C6", f"=SUM(G{R0}:G{R1})", USD)
label(ws, "A7", "Reste à encaisser", bold=True); ws.merge_cells("A7:B7"); calc(ws, "C7", f"=SUM(H{R0}:H{R1})", USD, bold=True)
label(ws, "A8", "Frais de livraison payés"); ws.merge_cells("A8:B8"); calc(ws, "C8", f"=SUM(J{R0}:J{R1})", USD)
label(ws, "A9", "Livraisons réussies ÷ courses"); ws.merge_cells("A9:B9")
calc(ws, "C9", f'=IF(COUNTA(K{R0}:K{R1})=0,"",(COUNTIF(K{R0}:K{R1},"Livrée")+COUNTIF(K{R0}:K{R1},"Soldée"))/(COUNTIF(K{R0}:K{R1},"Livrée")+COUNTIF(K{R0}:K{R1},"Soldée")+COUNTIF(K{R0}:K{R1},"Échec de livraison")))', PCT)
section(ws, "E4", "Par livreur")
header(ws, 5, ["Livreur", "Courses", "Frais", "Reste à encaisser"], col=5)
for i, nm in enumerate(["Patrick", "Jules", None]):
    r = 6 + i
    inp(ws, f"E{r}", nm)
    calc(ws, f"F{r}", f'=IF(E{r}="","",COUNTIF($I${R0}:$I${R1},E{r}))', INT)
    calc(ws, f"G{r}", f'=IF(E{r}="","",SUMIF($I${R0}:$I${R1},E{r},$J${R0}:$J${R1}))', USD)
    calc(ws, f"H{r}", f'=IF(E{r}="","",SUMIF($I${R0}:$I${R1},E{r},$H${R0}:$H${R1}))', USD)
red_if(ws, "H6:H8", "N($H6)>0")
header(ws, R0 - 1, ["N°", "Date", "Cliente (commune)", "Article(s)", "Montant", "Mode de paiement", "Encaissé ou reversé", "Reste à encaisser", "Livreur",
                    "Frais de livraison", "Statut", "Commentaire"], height=36)
CMD = [("CMD-221", "Mme K. (Gombe)", "Robe R-101", 35, "Payé mobile money", 35, "Patrick", 3, "Soldée", None),
       ("CMD-222", "Mme N. (Lemba)", "2 sacs S-210", 50, "À la livraison", 50, "Patrick", 4, "Soldée", "50 reversés le jour même"),
       ("CMD-223", "M. B. (Ngaliema)", "Sandales C-305", 18, "Acompte", 9, "Jules", 4, "Échec de livraison", "Client absent : 9 dus, 2e course à facturer"),
       ("CMD-224", "Mme T. (Limete)", "2 boucles B-401", 16, "À la livraison", 13, "Jules", 3, "Livrée", "13 reversés : écart de 3 à régler avec Jules")]
for i, (n_, cl, art, m, mp, enc, liv, fr, sta, com) in enumerate(CMD):
    r = R0 + i
    for c, v, fm in zip("ABCDEFGIJKL", [n_, D(2026, 3, 10), cl, art, m, mp, enc, liv, fr, sta, com], [None, DATE, None, None, USD, None, USD, None, USD, None, None]):
        inp(ws, f"{c}{r}", v, fm)
input_rows(ws, R0, R1, "ABCDEFGIJKL", [None, DATE, None, None, USD, None, USD, None, USD, None, None])
for r in range(R0, R1 + 1):
    calc(ws, f"H{r}", f'=IF(OR(E{r}="",K{r}="Annulée"),"",E{r}-N(G{r}))', USD, bold=True)
red_if(ws, f"H{R0}:H{R1}", f"N($H{R0})>0")
dv_list(ws, ["Reçue", "Confirmée", "Payée / acompte", "Préparée", "En livraison", "Livrée", "Soldée", "Échec de livraison", "Annulée", "Retour"], f"K{R0}:K{R1}")
dv_list(ws, ["Payé mobile money", "Payé espèces", "Acompte", "À la livraison", "Crédit"], f"F{R0}:F{R1}")
note(ws, "J4", "6 règles : confirmer chaque commande ; acompte pour les nouvelles clientes et les grosses commandes ;")
note(ws, "J5", "tarif de livraison clair par zone ; preuve de livraison ; reversement du livreur le jour même ;")
note(ws, "J6", "procédure de retour écrite." + ("" if BLANK else " Exemple : diapositive 32 (date du 10/03 ajoutée pour l'exemple)."))
note(ws, "J7", "Un reste à encaisser durable va aussi dans l'onglet « Créances clientes ».")
ws.freeze_panes = f"B{R0}"

# ------------------------------------------------------------------ 10 Retours et pertes
N = "10 Retours et pertes"
ws = sheet(N, "Outil 10 — Fiche de suivi des retours et pertes",
           "Une ligne par retour ou perte. Coût pour Billy = frais non récupérables (livraisons, frais de paiement) + valeur du stock perdu si l'article n'est pas revendable.",
           [11, 11, 24, 22, 15, 32, 14, 13, 13, 13])
R0, R1 = 22, 70
label(ws, "A4", "Retours et pertes enregistrés", bold=True); ws.merge_cells("A4:C4"); calc(ws, "D4", f"=COUNTA(A{R0}:A{R1})", INT)
label(ws, "A5", "Remboursements et avoirs"); ws.merge_cells("A5:C5"); calc(ws, "D5", f"=SUM(G{R0}:G{R1})", USD)
label(ws, "A6", "Coût total pour Billy", bold=True); ws.merge_cells("A6:C6"); calc(ws, "D6", f"=SUM(J{R0}:J{R1})", USD, bold=True)
section(ws, "F4", "Calculateur : que me coûte un retour ?")
calc_rows = [("Livraison aller (USD)", 1), ("Livraison retour (USD)", 1), ("Frais de paiement non récupérables (USD)", 0.5), ("Valeur de l'article en stock (USD)", 14.5), ("Marge de l'article (USD)", 9)]
for i, (a, v) in enumerate(calc_rows):
    r = 5 + i
    label(ws, f"F{r}", a); inp(ws, f"G{r}", v, USD)
label(ws, "F10", "Perte si l'article est revendable", bold=True); calc(ws, "G10", "=G5+G6+G7", USD, bold=True)
label(ws, "F11", "Perte si l'article est perdu ou abîmé", bold=True); calc(ws, "G11", "=G10+G8", USD, bold=True, color=RED)
label(ws, "F12", "Ventes nécessaires pour compenser cette perte"); calc(ws, "G12", '=IF(N(G9)=0,"",G11/G9)', NUM2)
note(ws, "F13", "Diapositive 33 (sac) : 1 + 1 + 0,50 = 2,50 USD ; perdu : 2,50 + 14,50 = 17 USD, soit près de 2 ventes de sac.", ex=True)
note(ws, "A15", "Traitement : défaut de qualité → réclamer au fournisseur (facture + photos) ; erreur de taille → échange ; erreur de Billy → échange à ses frais ;")
note(ws, "A16", "changement d'avis → politique annoncée avant l'achat (ex. avoir sous 48 h, article non porté) ; échange → contrôler l'état de l'article.")
header(ws, R0 - 1, ["Date", "Commande", "Article", "Motif", "État", "Décision", "Remboursé ou avoir", "Frais perdus", "Valeur du stock perdu", "Coût pour Billy"], height=36)
RET = [(D(2026, 3, 7), "CMD-219", "Robe wax L (R-102)", "Erreur de taille", "Revendable", "Échange contre la taille M", 0, 4, 0),
       (D(2026, 3, 8), "CMD-215", "Sac cabas noir (S-210)", "Défaut de qualité", "Non revendable", "Remboursé 25 · réclamation fournisseur (coût si refus)", 25, 2.5, 14.5),
       (D(2026, 3, 9), "CMD-226", "Sandales 38 (C-305)", "Changement d'avis", "Revendable", "Avoir de 18 USD", 18, 2, 0)]
for i, row in enumerate(RET):
    r = R0 + i
    for c, v, fm in zip("ABCDEFGHI", row, [DATE, None, None, None, None, None, USD, USD, USD]):
        inp(ws, f"{c}{r}", v, fm, wrap=(c == "F"))
input_rows(ws, R0, R1, "ABCDEFGHI", [DATE, None, None, None, None, None, USD, USD, USD])
for r in range(R0, R1 + 1):
    calc(ws, f"J{r}", f'=IF(A{r}="","",N(H{r})+N(I{r}))', USD, bold=True)
dv_list(ws, ["Défaut de qualité", "Erreur de taille", "Erreur de commande", "Changement d'avis", "Échange", "Article perdu", "Article abîmé"], f"D{R0}:D{R1}")
dv_list(ws, ["Revendable", "Non revendable"], f"E{R0}:E{R1}")
red_if(ws, f"E{R0}:E{R1}", f'$E{R0}="Non revendable"')
ws.freeze_panes = f"A{R0}"

# ------------------------------------------------------------------ Petites fuites
N = "Petites fuites"
ws = sheet(N, "Les petites fuites qui vident la caisse",
           "Estimation d'un mois de fuites (à gauche), puis relevé réel sur 7 jours (à droite) : note chaque petite sortie non prévue et chaque écart de caisse, même de 1 USD.",
           [40, 11, 14, 13, 4, 12, 40, 12])
header(ws, 4, ["Fuite", "Nombre", "Montant unitaire", "Total du mois"])
FU = [("Retraits personnels non notés (2 USD × 26 jours)", 26, 2), ("Conversion USD/CDF au mauvais taux (10 ventes)", 10, "=20-50000/2800"),
      ("Frais oubliés dans les prix (20 articles × 1 USD)", 20, 1), ("Faux paiement mobile money non vérifié", 1, 18),
      ("Réductions accordées sans calcul (3 × 5 USD)", 3, 5), ("Article endommagé ou manquant", 1, 15), ("Écarts non reversés par le livreur (4 × 3 USD)", 4, 3),
      (None, None, None), (None, None, None)]
FU_VIERGE = ["Retraits personnels non notés", "Conversion USD/CDF au mauvais taux", "Frais oubliés dans les prix", "Faux paiement mobile money non vérifié",
             "Réductions accordées sans calcul", "Article endommagé ou manquant", "Écarts non reversés par le livreur", None, None]
for i, (a, n_, u) in enumerate(FU):
    r = 5 + i
    inp(ws, f"A{r}", FU_VIERGE[i] if BLANK else a, keep=True); inp(ws, f"B{r}", n_, INT); inp(ws, f"C{r}", u, USD)
    calc(ws, f"D{r}", f'=IF(OR(B{r}="",C{r}=""),"",ROUND(B{r}*C{r},0))', USD)
label(ws, "A14", "Total des fuites du mois", bold=True, fill=NAVYT); st(ws["B14"], fill=NAVYT); st(ws["C14"], fill=NAVYT)
calc(ws, "D14", "=SUM(D5:D13)", USD, bold=True, fill=NAVYT, color=RED)
label(ws, "A15", "Excédent du mois (pour comparer)"); inp(ws, "D15", 420, USD)
label(ws, "A16", "Part de l'excédent perdue"); calc(ws, "D16", '=IF(N(D15)=0,"",D14/D15)', PCT, bold=True)
label(ws, "A17", "Sur un an (× 12)", bold=True); calc(ws, "D17", "=D14*12", USD, bold=True, color=RED)
note(ws, "A18", "Diapositive 34 : 153 USD par mois, soit 36 % de l'excédent de 420 USD, ≈ 1 836 USD par an. Montants arrondis au dollar.", ex=True)
note(ws, "A19", "Conversion : article de 20 USD encaissé 50 000 CDF (calculé à 2 500 CDF/USD) alors que le taux est de 2 800 → 17,86 USD reçus, 2,14 perdus.", ex=True)
header(ws, 4, ["Date", "Petite sortie ou écart (description)", "Montant"], col=6)
for r in range(5, 40):
    inp(ws, f"F{r}", fmt=DATE); inp(ws, f"G{r}"); inp(ws, f"H{r}", fmt=USD)
label(ws, "G40", "Total des 7 jours", bold=True, fill=NAVYT); calc(ws, "H40", "=SUM(H5:H39)", USD, bold=True, fill=NAVYT)
label(ws, "G41", "Estimation pour le mois (× 4)"); calc(ws, "H41", "=H40*4", USD)
label(ws, "G42", "Estimation pour l'année (× 52)", bold=True); calc(ws, "H42", "=H40*52", USD, bold=True, color=RED)

# ------------------------------------------------------------------ Matrice des risques
N = "Matrice des risques"
ws = sheet(N, "Matrice des risques",
           "Probabilité et impact : Faible = 1, Moyen(ne) = 2, Élevé(e) = 3. Priorité = probabilité × impact. Niveaux estimés pour un petit commerce de mode à Kinshasa : à réévaluer.",
           [20, 30, 30, 12, 11, 10, 12, 32, 32])
header(ws, 4, ["Risque", "Cause", "Conséquence", "Probabilité", "Impact", "Score", "Priorité", "Mesure préventive", "Si le risque se réalise"])
RK = [("Financier", "Retraits imprévus, achats excessifs", "Impossible de réassortir", "Moyenne", "Élevé", "Enveloppes, budget, seuil d'alerte", "Geler les dépenses, écouler le stock"),
      ("Vol", "Stock non compté, caisse ouverte", "Perte d'argent ou d'articles", "Moyenne", "Moyen", "Inventaire hebdo, caisse fermée", "Inventaire immédiat, revoir les accès"),
      ("Fraude", "Faux SMS, fausses captures", "Article livré non payé", "Élevée", "Moyen", "Vérifier le paiement sur le compte", "Bloquer le numéro, signaler"),
      ("Fournisseur", "Un seul fournisseur", "Rupture, hausse de prix", "Moyenne", "Élevé", "2 fournisseurs par catégorie clé", "Activer le fournisseur de secours"),
      ("Qualité", "Lot non vérifié", "Retours, réputation abîmée", "Moyenne", "Moyen", "Échantillon, contrôle à réception", "Réclamer, échanger vite"),
      ("Change", "Achats en USD, ventes en CDF", "Marge qui fond", "Élevée", "Moyen", "Prix en USD, taux du jour", "Réviser les prix en CDF"),
      ("Livraison", "Absence, livreur peu fiable", "Frais perdus, argent non reversé", "Élevée", "Moyen", "Confirmation, acompte, bon signé", "Facturer la 2e course, régulariser"),
      ("Destruction du stock", "Humidité, inondation, feu", "Valeur du stock perdue", "Faible", "Élevé", "Rangement surélevé, bâches", "Trier, puiser dans la réserve"),
      ("Numérique", "Compte piraté, téléphone perdu", "Clientes et données perdues", "Moyenne", "Élevé", "Double authentification, sauvegardes", "Récupérer le compte, prévenir"),
      ("Interruption", "Maladie, coupures, troubles", "Plus de ventes, charges qui restent", "Faible", "Élevé", "Fonds d'urgence, relais formé", "Utiliser la réserve, réduire les charges"),
      (None,) * 7, (None,) * 7]
SC = '(IF(OR({0}="Faible"),1,IF(OR({0}="Moyen",{0}="Moyenne"),2,IF(OR({0}="Élevé",{0}="Élevée"),3,0))))'
for i, (a, cause, cons, p, im, prev, act) in enumerate(RK):
    r = 5 + i
    for c, v in zip("ABCDEHI", [a, cause, cons, p, im, prev, act]):
        inp(ws, f"{c}{r}", v, wrap=True, align="center" if c in "DE" else None, keep=c not in "DE")
    calc(ws, f"F{r}", f'=IF(OR(D{r}="",E{r}=""),"",{SC.format(f"D{r}")}*{SC.format(f"E{r}")})', INT, align="center")
    calc(ws, f"G{r}", f'=IF(F{r}="","",IF(F{r}>=6,"Haute",IF(F{r}>=4,"Moyenne","Basse")))', align="center")
    ws.row_dimensions[r].height = 28
dv_list(ws, ["Faible", "Moyenne", "Élevée"], "D5:D16")
dv_list(ws, ["Faible", "Moyen", "Élevé"], "E5:E16")
red_if(ws, "G5:G16", '$G5="Haute"')
ws.conditional_formatting.add("G5:G16", FormulaRule(formula=['$G5="Moyenne"'], font=Font(color=NAVY, bold=True), fill=PatternFill("solid", fgColor=NAVYT)))
note(ws, "A18", "Exercice (diapositive 35) : choisis les 3 risques les plus probables pour toi et décide d'une mesure préventive pour chacun cette semaine.")
note(ws, "A19", "Fraude : ne livre qu'après avoir vu le crédit dans l'historique officiel du compte mobile money, jamais sur un SMS ou une capture.")

# ------------------------------------------------------------------ 11 Répartition bénéfices
N = "11 Répartition bénéfices"
ws = sheet(N, "Outil 11 — Tableau de répartition des bénéfices",
           "On ne distribue jamais le chiffre d'affaires : on répartit l'excédent. Les montants sont pédagogiques : ni taux fiscal, ni règle universelle.",
           [38, 14, 14, 30])
label(ws, "A4", "Mois", bold=True); inp(ws, "B4", "Cas pédagogique")
label(ws, "A5", "Chiffre d'affaires"); inp(ws, "B5", 1500, USD)
label(ws, "A6", "− Coûts variables (coût de revient des articles vendus)"); inp(ws, "B6", 960, USD)
label(ws, "A7", "− Charges fixes"); inp(ws, "B7", 120, USD)
label(ws, "A8", "Excédent à répartir", bold=True, fill=REDT); calc(ws, "B8", "=B5-B6-B7", USD, bold=True, fill=REDT, color=RED)
note(ws, "C5", "Exemple (diapositive 19) : 60 sacs × 25 USD ;", ex=True)
note(ws, "C6", "60 × 16 USD de coûts variables.", ex=True)
note(ws, "C8", "Avant rémunération, provisions et réserves.")
header(ws, 10, ["Destination", "Montant", "% de l'excédent", "Où va l'argent ?"])
RP = [("Rémunération de Billy", 150, "Portefeuille personnel"), ("Provision pour obligations", 50, "Enveloppe obligations"), ("Réserve de sécurité", 60, "Enveloppe sécurité"),
      ("Fonds de croissance", 100, "Enveloppe croissance"), ("Conservé dans l'activité", 60, "Fonds de roulement"), (None, None, None)]
for i, (a, m, ou) in enumerate(RP):
    r = 11 + i
    inp(ws, f"A{r}", a, keep=True); inp(ws, f"B{r}", m, USD); inp(ws, f"D{r}", ou, keep=True)
    calc(ws, f"C{r}", f'=IF(OR(B{r}="",N($B$8)=0),"",B{r}/$B$8)', PCT)
label(ws, "A17", "Total réparti", bold=True, fill=NAVYT); calc(ws, "B17", "=SUM(B11:B16)", USD, bold=True, fill=NAVYT)
calc(ws, "C17", '=IF(N(B8)=0,"",B17/B8)', PCT, bold=True, fill=NAVYT); st(ws["D17"], fill=NAVYT)
label(ws, "A18", "Reste à affecter (0 attendu)", bold=True); calc(ws, "B18", "=B8-B17", USD, bold=True)
red_if(ws, "B18", "ROUND($B$18,2)<>0")
label(ws, "A19", "Contrôle : rémunération prévue (Paramètres)"); link(ws, "B19", f"={REMU}", USD)
note(ws, "A21", "Provision pour obligations : impôts, taxes, patente, cotisations ou dettes applicables. Montant illustratif : le montant réel dépend de ton statut,")
note(ws, "A22", "à confirmer auprès de la Direction Générale des Impôts (DGI), de l'administration provinciale ou d'un professionnel.")
note(ws, "A23", "Si l'excédent est faible ou négatif : la rémunération se réduit d'abord, le stock et la réserve passent avant la croissance.")

# ------------------------------------------------------------------ Fonds d'urgence
N = "Fonds d'urgence"
ws = sheet(N, "Fonds d'urgence — constituer la réserve palier par palier",
           "Un montant fixe chaque mois, sur un support séparé. Usage : baisse des ventes, retard d'appro, incident, dépense imprévue. Jamais pour un achat impulsif ou personnel.",
           [44, 14, 14, 4, 10, 13, 13, 14, 22])
label(ws, "A4", "Versement mensuel prévu"); inp(ws, "B4", 60, USD)
label(ws, "A5", "Charges fixes mensuelles"); link(ws, "B5", f"={CFIX}", USD)
label(ws, "A6", "Rémunération mensuelle de Billy"); link(ws, "B6", f"={REMU}", USD)
header(ws, 8, ["Palier", "Montant visé", "Mois pour l'atteindre"], height=None)
PAL = [("Palier 1 · 1 mois de charges fixes", "=B5"), ("Palier 2 · 1 mois de charges fixes + rémunération", "=B5+B6"), ("Palier 3 · 3 mois de charges fixes + rémunération", "=3*(B5+B6)")]
for i, (a, f) in enumerate(PAL):
    r = 9 + i
    label(ws, f"A{r}", a, bold=True)
    calc(ws, f"B{r}", f, USD, bold=True)
    calc(ws, f"C{r}", f'=IF(N($B$4)=0,"",ROUNDUP(B{r}/$B$4,0))', INT, bold=True)
note(ws, "A13", "Diapositive 36 : 60 USD par mois → 120 USD au mois 2, 270 USD au mois 5, 810 USD au mois 14.", ex=True)
note(ws, "A14", "Plus l'activité est irrégulière (saisonnalité, fêtes, rentrée), plus la réserve doit être élevée. Après une utilisation, la reconstitution passe avant la croissance.")
header(ws, 4, ["Mois", "Versement", "Utilisation", "Solde de la réserve", "Motif de l'utilisation"], col=5)
for i in range(24):
    r = 5 + i
    calc(ws, f"E{r}", f"M{i + 1}", align="center")
    inp(ws, f"F{r}", 60 if i < 14 else None, USD); inp(ws, f"G{r}", fmt=USD); inp(ws, f"I{r}")
    prev = "0" if i == 0 else f"N(H{r - 1})"
    calc(ws, f"H{r}", f'=IF(AND(F{r}="",G{r}=""),"",{prev}+N(F{r})-N(G{r}))', USD, bold=True)
ws.conditional_formatting.add("H5:H28", FormulaRule(formula=['AND($H5<>"",$H5>=$B$11)'], font=Font(color=WHITE, bold=True), fill=PatternFill("solid", fgColor=RED)))
ws.conditional_formatting.add("H5:H28", FormulaRule(formula=['AND($H5<>"",$H5>=$B$10)'], font=Font(color=WHITE, bold=True), fill=PatternFill("solid", fgColor="3E5873")))
ws.conditional_formatting.add("H5:H28", FormulaRule(formula=['AND($H5<>"",$H5>=$B$9)'], font=Font(color=NAVY, bold=True), fill=PatternFill("solid", fgColor=NAVYT)))
note(ws, "E30", "Couleurs du solde : bleu pâle = palier 1 atteint, bleu = palier 2, rouge bordeaux = palier 3.")
bc = BarChart()
bc.type = "col"
bc.title = "Solde de la réserve (USD)"
bc.add_data(Reference(ws, min_col=8, min_row=4, max_row=28), titles_from_data=True)
bc.set_categories(Reference(ws, min_col=5, min_row=5, max_row=28))
bc.series[0].graphicalProperties.solidFill = NAVY
bc.legend = None
bc.height, bc.width = 7, 14
bc.roundedCorners = False
bc.title.overlay = False
bc.x_axis.delete = False
bc.y_axis.delete = False
ws.add_chart(bc, "A16")

# ------------------------------------------------------------------ 12 Tableau de bord
N = "12 Tableau de bord"
ws = sheet(N, "Outil 12 — Tableau de bord mensuel et 12 indicateurs",
           "Saisis les données de chaque mois à la clôture (partie basse) ; choisis le mois à analyser : l'écran du haut et les alertes se mettent à jour.",
           [44] + [12] * 12 + [40])
MONTHS = ["Janv.", "Févr.", "Mars", "Avril", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."]
MC = [L(2 + i) for i in range(12)]  # B..M
label(ws, "A4", "Mois analysé", bold=True); inp(ws, "B4", "Janv." if BLANK else "Avril", align="center", keep=True)
dv_list(ws, MONTHS + ["Avril"][:0], "B4")
label(ws, "C4", "Année", bold=True, border=False); inp(ws, "D4", 2026, "0", align="center")
IN0 = 30  # première ligne des données saisies
INPUTS = [
    ("Ventes brutes (USD)", [1320, 1410, 1380, 1800], USD),
    ("Retours remboursés (USD)", [None, None, None, 70], USD),
    ("Coût d'achat des articles vendus, nets des retours (USD)", [None, None, None, 945], USD),
    ("Frais de livraison des commandes (USD)", [None, None, None, 96], USD),
    ("Frais mobile money (USD)", [None, None, None, 18], USD),
    ("Charges fixes (USD)", [None, None, None, 165], USD),
    ("Pertes : articles perdus ou abîmés, frais de retour (USD)", [None, None, None, 40], USD),
    ("Trésorerie disponible en fin de mois (USD)", [None, None, None, 366.5], USD),
    ("Valeur du stock en début de mois (USD)", [None, None, None, 520], USD),
    ("Valeur du stock en fin de mois (USD)", [None, None, None, 659.5], USD),
    ("Commandes reçues", [None, None, None, 50], INT),
    ("Commandes annulées", [None, None, None, 4], INT),
    ("Commandes livrées", [None, None, None, 46], INT),
    ("Courses de livraison effectuées", [None, None, None, 48], INT),
    ("Articles vendus (bruts)", [None, None, None, 87], INT),
    ("Articles retournés", [None, None, None, 2], INT),
    ("Créances clientes à encaisser (USD)", [None, None, None, 80], USD),
    ("Stock dormant : articles sans vente depuis 60 jours (USD)", [None, None, None, 142.8], USD),
    ("Retraits personnels de Billy (USD)", [None, None, None, 200], USD),
]
section(ws, f"A{IN0 - 2}", "Données du mois (à saisir à la clôture)")
header(ws, IN0 - 1, ["Donnée"] + MONTHS + ["Où la trouver"])
SRC = ["Outil 2 + liste des créances", "Outil 10", "Outil 2 (coût d'achat total)", "Outil 9", "Journal de caisse", "Outil 5", "Outil 10 + Petites fuites", "Clôture du dernier soir",
       "Outil 8 du mois précédent", "Outil 8", "Outil 9", "Outil 9", "Outil 9", "Outil 9", "Outil 2", "Outil 10", "Créances clientes", "Outil 8", "Journal de caisse (réf. P-)"]
IR = {}
for i, (a, vals, fm) in enumerate(INPUTS):
    r = IN0 + i
    IR[i] = r
    label(ws, f"A{r}", a)
    for j, c in enumerate(MC):
        inp(ws, f"{c}{r}", vals[j] if j < len(vals) else None, fm)
    label(ws, f"N{r}", SRC[i], italic=True, color=G5)
note(ws, f"A{IN0 + len(INPUTS)}", "Exemple : avril = étude de cas (diapositives 43-44) ; pour janvier à mars, seules les ventes sont connues (diapositive 38).", ex=True)

K0 = 52
section(ws, f"A{K0 - 2}", "Les 12 indicateurs, mois par mois")
header(ws, K0 - 1, ["Indicateur"] + MONTHS + ["Formule"])
r_ = lambda k: IR[k]


def kpi(row, name, tmpl, fmt, formula_txt, bold=False):
    label(ws, f"A{row}", name, bold=bold)
    for j, c in enumerate(MC):
        prev = MC[j - 1] if j else None
        f = tmpl(c, prev)
        calc(ws, f"{c}{row}", f, fmt, bold=bold)
    label(ws, f"N{row}", formula_txt, italic=True, color=G5)


def blank(c, *ks):
    return "OR(" + ",".join(f'{c}{r_(k)}=""' for k in ks) + ")"


KR = {}
rows_def = [
    ("ca", "1. Chiffre d'affaires (ventes nettes)", lambda c, p: f'=IF({c}{r_(0)}="","",{c}{r_(0)}-N({c}{r_(1)}))', USD, "Ventes brutes − retours", True),
    ("var", "   Évolution vs mois précédent", None, PCT, "CA du mois ÷ CA du mois précédent − 1", False),
    ("mcv", "2. Marge sur coûts variables", lambda c, p: f'=IF(OR({c}{{ca}}="",{blank(c, 2, 3, 4)[3:-1]}),"",{c}{{ca}}-{c}{r_(2)}-{c}{r_(3)}-{c}{r_(4)})', USD, "CA − coût d'achat − livraisons − frais MM", True),
    ("tmcv", "   Taux de marge sur coûts variables", lambda c, p: f'=IF(OR({c}{{mcv}}="",N({c}{{ca}})=0),"",{c}{{mcv}}/{c}{{ca}})', PCT, "Marge ÷ CA", False),
    ("res", "3. Résultat opérationnel (bénéfice estimé)", lambda c, p: f'=IF(OR({c}{{mcv}}="",{c}{r_(5)}=""),"",{c}{{mcv}}-{c}{r_(5)}-N({c}{r_(6)}))', USD, "Marge − charges fixes − pertes (avant rémunération et obligations)", True),
    ("tre", "4. Trésorerie disponible", lambda c, p: f'=IF({c}{r_(7)}="","",{c}{r_(7)})', USD, "Caisse + mobile money + compte", True),
    ("cf", "5. Charges fixes du mois", lambda c, p: f'=IF({c}{r_(5)}="","",{c}{r_(5)})', USD, "Total des charges fixes", False),
    ("cfp", "   Charges fixes en % du CA", lambda c, p: f'=IF(OR({c}{{cf}}="",N({c}{{ca}})=0),"",{c}{{cf}}/{c}{{ca}})', PCT, "Charges fixes ÷ CA", False),
    ("stk", "6. Valeur du stock", lambda c, p: f'=IF({c}{r_(9)}="","",{c}{r_(9)})', USD, "Σ quantités × coût unitaire (outil 8)", True),
    ("rot", "7. Rotation du stock (fois par mois)", lambda c, p: f'=IF(OR({blank(c, 2, 8, 9)[3:-1]},N({c}{r_(8)})+N({c}{r_(9)})=0),"",{c}{r_(2)}/(({c}{r_(8)}+{c}{r_(9)})/2))', NUM2, "Coût d'achat des ventes ÷ stock moyen", False),
    ("jst", "   Jours de stock", lambda c, p: f'=IF(OR({c}{{rot}}="",N({c}{{rot}})=0),"",30/{c}{{rot}})', '0;-0;"-"', "30 ÷ rotation", False),
    ("pan", "8. Panier moyen", lambda c, p: f'=IF(OR({c}{{ca}}="",N({c}{r_(12)})=0),"",{c}{{ca}}/{c}{r_(12)})', USD, "CA ÷ commandes livrées", False),
    ("ret", "9. Taux de retour", lambda c, p: f'=IF(OR({c}{r_(15)}="",N({c}{r_(14)})=0),"",{c}{r_(15)}/{c}{r_(14)})', PCT, "Articles retournés ÷ articles vendus", False),
    ("liv", "10. Livraisons réussies", lambda c, p: f'=IF(N({c}{r_(13)})=0,"",{c}{r_(12)}/{c}{r_(13)})', PCT, "Commandes livrées ÷ courses effectuées", False),
    ("ann", "11. Commandes annulées", lambda c, p: f'=IF(N({c}{r_(10)})=0,"",N({c}{r_(11)})/{c}{r_(10)})', PCT, "Annulées ÷ commandes reçues", False),
]
for i, (k, *_ ) in enumerate(rows_def):
    KR[k] = K0 + i
for i, (k, name, tmpl, fmt, txt, b) in enumerate(rows_def):
    row = KR[k]
    if k == "var":
        label(ws, f"A{row}", name)
        for j, c in enumerate(MC):
            if j == 0:
                calc(ws, f"{c}{row}", '=""', PCT)
            else:
                p = MC[j - 1]
                calc(ws, f"{c}{row}", f'=IF(OR({c}{KR["ca"]}="",{p}{KR["ca"]}="",N({p}{KR["ca"]})=0),"",{c}{KR["ca"]}/{p}{KR["ca"]}-1)', PCT)
        label(ws, f"N{row}", txt, italic=True, color=G5)
        continue
    def t2(c, p, tmpl=tmpl):
        return tmpl(c, p).format(**{kk: vv for kk, vv in KR.items()})
    kpi(row, name, t2, fmt, txt, bold=b)
last = K0 + len(rows_def)
label(ws, f"A{last}", "12. Rentabilité par catégorie", bold=True)
label(ws, f"B{last}", "Voir le bloc « Rentabilité par catégorie » en haut (onglet 02 Suivi des ventes, mois en cours).", italic=True, color=G5, border=False)

# --- écran du mois choisi
COLS = f"$B${K0 - 1}:$M${K0 - 1}"
def pick(k):
    return f'=IFERROR(INDEX($B${KR[k]}:$M${KR[k]},MATCH($B$4,{COLS},0)),"")'
def pick_in(i):
    return f'IFERROR(INDEX($B${IR[i]}:$M${IR[i]},MATCH($B$4,{COLS},0)),"")'
section(ws, "A6", "Le mois choisi en un coup d'œil")
tiles = [("Ventes du mois", "ca", USD), ("Évolution vs mois précédent", "var", PCT), ("Charges fixes", "cf", USD), ("Bénéfice estimé (avant rémunération)", "res", USD),
         ("Trésorerie disponible", "tre", USD), ("Valeur du stock", "stk", USD)]
for i, (t, k, fm) in enumerate(tiles):
    r = 7 + i
    label(ws, f"A{r}", t, bold=True, fill=NAVYT)
    calc(ws, f"B{r}", pick(k), fm, bold=True, fill=NAVYT)
    ws.merge_cells(f"B{r}:C{r}")
section(ws, "E6", "Risques et alertes")
ALERTS = [
    (f'=IF(B11="","",IF(B11<{SEUIL_M},"ROUGE : trésorerie sous le seuil d\'alerte ("&TEXT({SEUIL_M},"0")&" USD)","OK : trésorerie au-dessus du seuil d\'alerte"))'),
    (f'=IF({pick_in(18)}="","",IF({pick_in(18)}>{REMU},"ROUGE : retraits personnels "&TEXT({pick_in(18)},"0")&" USD pour "&TEXT({REMU},"0")&" prévus","OK : retraits conformes à la rémunération prévue"))'),
    (f'=IF({pick_in(17)}="","",IF({pick_in(17)}>0,"ROUGE : stock dormant de "&TEXT({pick_in(17)},"0.00")&" USD à écouler","OK : pas de stock dormant"))'),
    (f'=IF({pick_in(16)}="","",IF({pick_in(16)}>0,"À SURVEILLER : "&TEXT({pick_in(16)},"0.00")&" USD de créances clientes à encaisser","OK : aucune créance"))'),
    (f'=IF(OR({pick_in(8)}="",{pick_in(9)}=""),"",IF({pick_in(9)}>{pick_in(8)},"À SURVEILLER : achats supérieurs au coût des ventes, stock +"&TEXT({pick_in(9)}-{pick_in(8)},"0.00")&" USD","OK : le stock n\'a pas augmenté"))'),
    (f'=IF(B10="","",IF(B10<0,"ROUGE : le mois est en perte","OK : le mois est bénéficiaire"))'),
]
for i, f in enumerate(ALERTS):
    r = 7 + i
    c = calc(ws, f"E{r}", f)
    ws.merge_cells(f"E{r}:M{r}")
red_if(ws, "E7:M12", 'LEFT($E7,5)="ROUGE"')
ws.conditional_formatting.add("E7:M12", FormulaRule(formula=['LEFT($E7,3)="À S"'], font=Font(color=NAVY, bold=True), fill=PatternFill("solid", fgColor=NAVYT)))
note(ws, "E13", "Seuils et rémunération prévue : onglet Paramètres. ROUGE = action immédiate ; À SURVEILLER = à suivre ; OK = situation saine.")

section(ws, "A15", "Rentabilité par catégorie (depuis l'onglet 02 Suivi des ventes)")
header(ws, 16, ["Catégorie", "Ventes", "Marge", "Taux de marque"])
for i in range(8):
    r = 17 + i
    sr = 13 + i
    link(ws, f"A{r}", f'=IF({q(V2)}!A{sr}="","",{q(V2)}!A{sr})')
    link(ws, f"B{r}", f'=IF({q(V2)}!D{sr}="","",{q(V2)}!D{sr})', USD)
    link(ws, f"C{r}", f'=IF({q(V2)}!G{sr}="","",{q(V2)}!G{sr})', USD)
    link(ws, f"D{r}", f'=IF({q(V2)}!H{sr}="","",{q(V2)}!H{sr})', PCT)
note(ws, "A25", "Avril : bijoux 68,8 %, sandales 45,6 %, sacs 42 %, robes 40 % : mets en avant ce qui rapporte le plus.", ex=True)
bc = BarChart()
bc.type = "col"
bc.title = "Chiffre d'affaires mensuel (USD)"
bc.add_data(Reference(ws, min_col=1, max_col=13, min_row=KR["ca"]), from_rows=True, titles_from_data=True)
bc.set_categories(Reference(ws, min_col=2, max_col=13, min_row=K0 - 1))
bc.series[0].graphicalProperties.solidFill = NAVY
bc.legend = None
bc.height, bc.width = 6.5, 15
bc.roundedCorners = False
bc.title.overlay = False
bc.x_axis.delete = False
bc.y_axis.delete = False
ws.add_chart(bc, "F15")
ws.freeze_panes = "B5"

wb.save(OUT)
print("OK", OUT, [s.title for s in wb.worksheets])
