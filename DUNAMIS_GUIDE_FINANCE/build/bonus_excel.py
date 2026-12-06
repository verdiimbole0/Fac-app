"""Bonus 3, 5 et 7 : classeurs Excel avec formules réelles (données fictives)."""
import os, sys, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.chart import LineChart, BarChart, Reference

NAVY, GOLD, GREY, INPUT = '1B1B1B', 'C4161C', 'F4F1EC', 'FFF4D6'
thin = Side(style='thin', color='C9D1DD')
B = Border(left=thin, right=thin, top=thin, bottom=thin)
NUM = '#,##0;[Red]-#,##0'
NUM2 = '#,##0.00;[Red]-#,##0.00'
PCT = '0.0%'


def title(ws, t, sub='Données fictives à remplacer par les tiennes. Cellules jaunes : saisie ; cellules blanches : calculs.'):
    ws['A1'] = t; ws['A1'].font = Font(name='Calibri', size=15, bold=True, color=NAVY)
    ws['A2'] = sub; ws['A2'].font = Font(italic=True, size=9, color='3A3A3A')
    ws['A3'] = 'Collection DUNAMIS · Kit du candidat'; ws['A3'].font = Font(size=8, color=GOLD, bold=True)
    ws.sheet_view.showGridLines = False


def header(ws, row, labels, col=1):
    for i, l in enumerate(labels):
        c = ws.cell(row=row, column=col + i, value=l)
        c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=NAVY)
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = B


def cell(ws, ref, v, fmt=None, inp=False, bold=False):
    c = ws[ref]; c.value = v; c.border = B
    if fmt: c.number_format = fmt
    if inp: c.fill = PatternFill('solid', fgColor=INPUT)
    if bold: c.font = Font(bold=True, color=NAVY)
    return c


def widths(ws, ws_w):
    for k, v in ws_w.items(): ws.column_dimensions[k].width = v


def lisezmoi(wb, lignes):
    ws = wb.create_sheet('Lisez-moi', 0)
    title(ws, 'Mode d\'emploi')
    for i, l in enumerate(lignes, 5):
        ws.cell(row=i, column=1, value=l).alignment = Alignment(wrap_text=True, vertical='top')
    ws.column_dimensions['A'].width = 110


def amortissement(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Emprunt'
    title(ws, "Tableau d'amortissement d'un emprunt à mensualités constantes")
    for r, (l, v, f) in enumerate([('Capital emprunté', 150000, NUM), ('Taux annuel', 0.13, PCT), ('Durée (mois)', 36, '0'), ('Date de la première échéance', dt.date(2027, 1, 31), 'dd/mm/yyyy')], 5):
        cell(ws, f'A{r}', l, bold=True); cell(ws, f'B{r}', v, f, inp=True)
    cell(ws, 'A9', 'Taux mensuel', bold=True); cell(ws, 'B9', '=B6/12', '0.0000%')
    cell(ws, 'A10', 'Mensualité', bold=True); cell(ws, 'B10', '=ROUND(PMT(B9,B7,-B5),2)', NUM2)
    cell(ws, 'A11', 'Coût total du crédit', bold=True); cell(ws, 'B11', '=SUM(D15:D374)', NUM2)
    cell(ws, 'A12', 'Contrôle (capital remboursé = capital)', bold=True); cell(ws, 'B12', '=IF(ABS(SUM(E15:E374)-B5)<1,"OK","À vérifier")')
    header(ws, 14, ['N°', 'Échéance', 'Capital début', 'Intérêts', 'Amortissement', 'Mensualité', 'Capital restant dû'])
    for i in range(1, 361):
        r = 14 + i
        ws[f'A{r}'] = f'=IF({i}<=$B$7,{i},"")'
        ws[f'B{r}'] = f'=IF(A{r}="","",EDATE($B$8,{i - 1}))'; ws[f'B{r}'].number_format = 'dd/mm/yyyy'
        ws[f'C{r}'] = '=IF(A%d="","",$B$5)' % r if i == 1 else f'=IF(A{r}="","",G{r - 1})'
        ws[f'D{r}'] = f'=IF(A{r}="","",ROUND(C{r}*$B$9,2))'
        ws[f'E{r}'] = f'=IF(A{r}="","",IF(A{r}=$B$7,C{r},F{r}-D{r}))'
        ws[f'F{r}'] = f'=IF(A{r}="","",IF(A{r}=$B$7,C{r}+D{r},$B$10))'
        ws[f'G{r}'] = f'=IF(A{r}="","",C{r}-E{r})'
        for c in 'CDEFG': ws[f'{c}{r}'].number_format = NUM2
    widths(ws, {'A': 36, 'B': 16, 'C': 16, 'D': 14, 'E': 16, 'F': 14, 'G': 18})
    ws2 = wb.create_sheet('Immobilisation'); title(ws2, "Plan d'amortissement linéaire d'une immobilisation")
    for r, (l, v, f) in enumerate([('Coût d\'acquisition', 60000, NUM), ('Date de mise en service', dt.date(2027, 4, 1), 'dd/mm/yyyy'), ('Durée d\'utilisation (années)', 5, '0'), ('Valeur résiduelle', 0, NUM)], 5):
        cell(ws2, f'A{r}', l, bold=True); cell(ws2, f'B{r}', v, f, inp=True)
    cell(ws2, 'A9', 'Dotation annuelle pleine', bold=True); cell(ws2, 'B9', '=(B5-B8)/B7', NUM2)
    header(ws2, 11, ['Exercice', 'Mois d\'utilisation', 'Dotation', 'Cumul', 'Valeur nette comptable'])
    for i in range(1, 12):
        r = 11 + i
        ws2[f'A{r}'] = f'=YEAR($B$6)+{i - 1}'
        ws2[f'B{r}'] = f'=IF(A{r}=YEAR($B$6),13-MONTH($B$6),12)'
        prev = 0 if i == 1 else f'D{r - 1}'
        ws2[f'C{r}'] = f'=MIN($B$9*B{r}/12,$B$5-$B$8-{prev})'
        ws2[f'D{r}'] = f'={prev}+C{r}'
        ws2[f'E{r}'] = f'=$B$5-D{r}'
        for c in 'CDE': ws2[f'{c}{r}'].number_format = NUM2
    widths(ws2, {'A': 32, 'B': 18, 'C': 14, 'D': 14, 'E': 22})
    lisezmoi(wb, ["Onglet Emprunt : saisis le capital, le taux annuel, la durée en mois et la date de première échéance. Le tableau se construit automatiquement jusqu'à 360 mois.",
                  "La mensualité utilise la fonction VPM (PMT). La dernière échéance absorbe l'arrondi : le contrôle en B12 doit afficher OK.",
                  "Onglet Immobilisation : amortissement linéaire au prorata temporis à partir de la date de mise en service (chapitre 3 du tome 2).",
                  "Exemple fourni : 150 000 USD à 13 % sur 36 mois (mensualité d'environ 5 054 USD), camion de 60 000 USD sur 5 ans."])
    wb.save(path)


def ratios(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Données'
    title(ws, 'Analyse financière : Kivu Distribution SARL (exemple fictif)')
    data = [('Immobilisations nettes', 180000), ('Stocks', 95000), ('Clients', 70000), ('Autres créances', 10000), ('Banque (trésorerie actif)', 15000),
            ('Capitaux propres', 150000), ('Emprunts à long terme', 90000), ('Fournisseurs', 85000), ('Dettes fiscales et sociales', 20000), ('Découvert bancaire', 25000),
            ("Chiffre d'affaires", 600000), ('Achats de marchandises', 430000), ('Variation de stocks (hausse = positif)', 10000), ('Marge commerciale', 180000),
            ("Résultat d'exploitation", 50000), ('Frais financiers', 9000), ('Résultat net', 28700), ('Dotations aux amortissements', 15000), ("Taux d'impôt", 0.30)]
    header(ws, 5, ['Rubrique', 'Exercice N'])
    for i, (l, v) in enumerate(data, 6):
        cell(ws, f'A{i}', l); cell(ws, f'B{i}', v, PCT if isinstance(v, float) else NUM, inp=True)
    cell(ws, 'A26', 'Contrôle bilan (actif − passif)', bold=True); cell(ws, 'B26', '=SUM(B6:B10)-SUM(B11:B15)', NUM)
    widths(ws, {'A': 42, 'B': 16})
    w = wb.create_sheet('Ratios'); title(w, 'Les 12 ratios essentiels et l\'équilibre fonctionnel')
    header(w, 5, ['Famille', 'Ratio', 'Valeur', 'Formule'])
    R = [('Équilibre', 'Fonds de roulement', "=Données!B11+Données!B12-Données!B6", NUM, 'Ressources stables − emplois stables'),
         ('Équilibre', 'BFR', "=Données!B7+Données!B8+Données!B9-Données!B13-Données!B14", NUM, 'Stocks + créances − dettes d\'exploitation'),
         ('Équilibre', 'Trésorerie nette', "=Données!B10-Données!B15", NUM, 'Trésorerie actif − trésorerie passif'),
         ('Équilibre', 'Contrôle TN = FR − BFR', '=IF(ABS(C6-C7-C8)<1,"OK","Erreur")', None, ''),
         ('Activité', 'Marge commerciale', "=Données!B19/Données!B16", PCT, 'Marge commerciale ÷ CA'),
         ('Rentabilité', 'Marge nette', "=Données!B22/Données!B16", PCT, 'Résultat net ÷ CA'),
         ('Rentabilité', 'ROE', "=Données!B22/Données!B11", PCT, 'Résultat net ÷ capitaux propres'),
         ('Rentabilité', 'Rentabilité économique', "=Données!B20*(1-Données!B24)/(Données!B6+C7)", PCT, 'REX après impôt ÷ (immobilisations + BFR)'),
         ('Liquidité', 'Liquidité générale', "=SUM(Données!B7:B10)/SUM(Données!B13:B15)", '0.00', 'Actif circulant ÷ dettes à court terme'),
         ('Liquidité', 'Liquidité réduite', "=SUM(Données!B8:B10)/SUM(Données!B13:B15)", '0.00', '(Actif circulant − stocks) ÷ dettes CT'),
         ('Solvabilité', 'Endettement net', "=(Données!B12+Données!B15-Données!B10)/Données!B11", '0.00', '(Dettes financières − trésorerie) ÷ CP'),
         ('Solvabilité', 'Capacité de remboursement (années)', "=Données!B12/(Données!B22+Données!B23)", '0.0', 'Dettes LT ÷ CAF simplifiée'),
         ('Solvabilité', 'Couverture des intérêts', "=Données!B20/Données!B21", '0.0', 'REX ÷ frais financiers'),
         ('Gestion', 'Délai clients (jours)', "=Données!B8/Données!B16*360", '0', 'Clients ÷ CA × 360'),
         ('Gestion', 'Délai fournisseurs (jours)', "=Données!B13/Données!B17*360", '0', 'Fournisseurs ÷ achats × 360'),
         ('Gestion', 'Rotation des stocks (jours)', "=Données!B7/(Données!B17-Données!B18)*360", '0', 'Stocks ÷ coût d\'achat des ventes × 360')]
    for i, (fam, n, f, fmt, d) in enumerate(R, 6):
        cell(w, f'A{i}', fam); cell(w, f'B{i}', n, bold=True); cell(w, f'C{i}', f, fmt); cell(w, f'D{i}', d)
    widths(w, {'A': 14, 'B': 36, 'C': 14, 'D': 46})
    lisezmoi(wb, ["Saisis les postes du bilan et du compte de résultat dans l'onglet Données (cellules jaunes). Le contrôle B26 doit être égal à 0.",
                  "L'onglet Ratios calcule FR, BFR, TN et les 12 ratios du chapitre 5 du tome 1. Les résultats de l'exemple correspondent à ceux du livre.",
                  "Interprète toujours un ratio dans le temps, par rapport au secteur et aux exigences des banques."])
    wb.save(path)


def bilan(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Bilan'
    title(ws, 'Modèle de bilan simplifié (présentation SYSCOHADA simplifiée)')
    header(ws, 5, ['Actif', 'Brut', 'Amort./Dépr.', 'Net N', '', 'Passif', 'Net N'])
    act = [('Immobilisations incorporelles', 5000, 1000), ('Immobilisations corporelles', 255000, 79000), ('Immobilisations financières', 0, 0),
           ('Stocks', 97000, 2000), ('Clients', 72000, 2000), ('Autres créances', 10000, 0), ('Trésorerie actif', 15000, 0)]
    for i, (l, b, a) in enumerate(act, 6):
        cell(ws, f'A{i}', l); cell(ws, f'B{i}', b, NUM, True); cell(ws, f'C{i}', a, NUM, True); cell(ws, f'D{i}', f'=B{i}-C{i}', NUM)
    cell(ws, 'A13', 'TOTAL ACTIF', bold=True)
    for c in 'BCD': cell(ws, f'{c}13', f'=SUM({c}6:{c}12)', NUM, bold=True)
    pas = [('Capital', 100000), ('Réserves', 21300), ("Résultat de l'exercice", 28700), ('Emprunts et dettes financières', 90000), ('Fournisseurs', 85000), ('Dettes fiscales et sociales', 20000), ('Trésorerie passif', 25000)]
    for i, (l, v) in enumerate(pas, 6):
        cell(ws, f'F{i}', l); cell(ws, f'G{i}', v, NUM, True)
    cell(ws, 'F13', 'TOTAL PASSIF', bold=True); cell(ws, 'G13', '=SUM(G6:G12)', NUM, bold=True)
    cell(ws, 'F15', 'Capitaux propres', bold=True); cell(ws, 'G15', '=SUM(G6:G8)', NUM)
    cell(ws, 'F16', 'Contrôle actif = passif', bold=True); cell(ws, 'G16', '=IF(D13=G13,"OK","Écart : "&TEXT(D13-G13,"# ##0"))')
    widths(ws, {'A': 32, 'B': 12, 'C': 14, 'D': 12, 'E': 3, 'F': 32, 'G': 14})
    lisezmoi(wb, ["Saisis les montants bruts, les amortissements et dépréciations, et le passif. Le contrôle G16 doit afficher OK.",
                  "La présentation est simplifiée à des fins pédagogiques ; pour des comptes officiels, utilise les modèles d'états financiers du SYSCOHADA révisé."])
    wb.save(path)


def resultat(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Compte de résultat'
    title(ws, 'Compte de résultat et soldes intermédiaires de gestion')
    header(ws, 5, ['Rubrique', 'Montant', 'En % du CA'])
    rows = [("Chiffre d'affaires", 600000, True), ('Achats de marchandises', -430000, True), ('Variation de stocks', 10000, True),
            ('MARGE COMMERCIALE', '=B6+B7+B8', False), ('Services extérieurs', -40000, True), ('Impôts et taxes', -5000, True),
            ('VALEUR AJOUTÉE', '=B9+B10+B11', False), ('Charges de personnel', -70000, True), ('EXCÉDENT BRUT D\'EXPLOITATION', '=B12+B13', False),
            ('Dotations aux amortissements et provisions', -15000, True), ("RÉSULTAT D'EXPLOITATION", '=B14+B15', False), ('Frais financiers', -9000, True),
            ('Produits financiers', 0, True), ('RÉSULTAT AVANT IMPÔT', '=B16+B17+B18', False), ("Taux d'impôt (fictif)", 0.30, True),
            ('Impôt sur le résultat', '=-ROUND(MAX(0,B19)*B20,0)', False), ('RÉSULTAT NET', '=B19+B21', False), ('CAF simplifiée (résultat + dotations)', '=B22-B15', False)]
    for i, (l, v, inp) in enumerate(rows, 6):
        cell(ws, f'A{i}', l, bold=not inp); cell(ws, f'B{i}', v, PCT if i == 20 else NUM, inp=inp, bold=not inp)
        if i != 20: cell(ws, f'C{i}', f'=IF($B$6=0,"",B{i}/$B$6)', PCT)
    widths(ws, {'A': 44, 'B': 14, 'C': 12})
    lisezmoi(wb, ["Saisis les charges en négatif et les produits en positif. Les soldes intermédiaires se calculent automatiquement.",
                  "L'exemple reproduit le compte de résultat de Kivu Distribution SARL (tome 1, chapitre 5) : résultat net 28 700."])
    wb.save(path)


def rapprochement(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Rapprochement'
    title(ws, 'État de rapprochement bancaire')
    cell(ws, 'A5', 'Solde du compte 521 en comptabilité', bold=True); cell(ws, 'B5', 12400, NUM, True)
    cell(ws, 'D5', 'Solde du relevé bancaire', bold=True); cell(ws, 'E5', 14150, NUM, True)
    header(ws, 7, ['Côté entreprise : opérations à enregistrer', 'Montant (+/−)', '', 'Côté banque : opérations en suspens', 'Montant (+/−)'])
    ent = [('Virement client non encore enregistré', 1400), ('Frais bancaires du mois', -150), ('Agios', 0), ('', None), ('', None)]
    bk = [('Chèque n° 1201 émis non encaissé', -2300), ('Remise de chèques non créditée', 1800), ('', None), ('', None), ('', None)]
    for i, ((l, v), (l2, v2)) in enumerate(zip(ent, bk), 8):
        cell(ws, f'A{i}', l, inp=True); cell(ws, f'B{i}', v, NUM, True); cell(ws, f'D{i}', l2, inp=True); cell(ws, f'E{i}', v2, NUM, True)
    cell(ws, 'A14', 'Solde comptable rectifié', bold=True); cell(ws, 'B14', '=B5+SUM(B8:B12)', NUM, bold=True)
    cell(ws, 'D14', 'Solde bancaire rectifié', bold=True); cell(ws, 'E14', '=E5+SUM(E8:E12)', NUM, bold=True)
    cell(ws, 'A16', 'Contrôle', bold=True); cell(ws, 'B16', '=IF(B14=E14,"Rapprochement équilibré","Écart à expliquer : "&TEXT(B14-E14,"# ##0"))')
    widths(ws, {'A': 44, 'B': 16, 'C': 3, 'D': 40, 'E': 16})
    lisezmoi(wb, ["Saisis les deux soldes, puis les opérations connues d'un seul côté avec leur signe. Les soldes rectifiés doivent être égaux.",
                  "Seules les opérations du côté entreprise donnent lieu à des écritures comptables de régularisation.",
                  "Exemple conforme au rapprochement du chapitre 3 du tome 2 : soldes rectifiés de 13 650."])
    wb.save(path)


def budget(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Suivi budgétaire'
    title(ws, 'Suivi budgétaire mensuel par poste')
    cell(ws, 'A5', "Seuil d'alerte (écart en %)", bold=True); cell(ws, 'B5', 0.10, PCT, True)
    header(ws, 7, ['Poste', 'Budget annuel', 'Budget cumulé à date', 'Réalisé à date', 'Écart', 'Écart %', 'Statut', 'Commentaire'])
    cell(ws, 'A6', 'Mois écoulés', bold=True); cell(ws, 'B6', 6, '0', True)
    postes = [('Salaires', 840000, 418000), ('Carburant', 120000, 74000), ('Loyers', 96000, 48000), ('Télécommunications', 24000, 11500), ('Fournitures', 18000, 10800), ('Formation', 30000, 6000), ('Entretien véhicules', 36000, 21500), ('Frais de mission', 48000, 25200)]
    for i, (p, b, r) in enumerate(postes, 8):
        cell(ws, f'A{i}', p, inp=True); cell(ws, f'B{i}', b, NUM, True); cell(ws, f'C{i}', f'=B{i}/12*$B$6', NUM)
        cell(ws, f'D{i}', r, NUM, True); cell(ws, f'E{i}', f'=D{i}-C{i}', NUM); cell(ws, f'F{i}', f'=IF(C{i}=0,"",E{i}/C{i})', PCT)
        cell(ws, f'G{i}', f'=IF(C{i}=0,"À vérifier",IF(F{i}>$B$5,"Alerte",IF(F{i}<-$B$5,"Sous-consommation","Conforme")))'); cell(ws, f'H{i}', '', inp=True)
    n = 8 + len(postes)
    cell(ws, f'A{n}', 'TOTAL', bold=True)
    for c in 'BCDE': cell(ws, f'{c}{n}', f'=SUM({c}8:{c}{n - 1})', NUM, bold=True)
    cell(ws, f'F{n}', f'=E{n}/C{n}', PCT, bold=True)
    red = PatternFill('solid', fgColor='F8D7D7'); grn = PatternFill('solid', fgColor='DCEFE3')
    ws.conditional_formatting.add(f'G8:G{n - 1}', CellIsRule(operator='equal', formula=['"Alerte"'], fill=red))
    ws.conditional_formatting.add(f'G8:G{n - 1}', CellIsRule(operator='equal', formula=['"Conforme"'], fill=grn))
    widths(ws, {'A': 24, 'B': 14, 'C': 18, 'D': 15, 'E': 12, 'F': 10, 'G': 18, 'H': 30})
    ch = BarChart(); ch.title = 'Budget à date et réalisé'; ch.y_axis.title = 'USD'
    ch.add_data(Reference(ws, min_col=3, max_col=4, min_row=7, max_row=n - 1), titles_from_data=True)
    ch.set_categories(Reference(ws, min_col=1, min_row=8, max_row=n - 1)); ch.width = 22; ch.height = 9
    ws.add_chart(ch, f'A{n + 3}')
    lisezmoi(wb, ["Saisis le budget annuel et le réalisé cumulé de chaque poste, ainsi que le nombre de mois écoulés.",
                  "Le budget à date est calculé au prorata (répartition linéaire). Si ton budget est saisonnier, remplace la colonne C par tes montants mensualisés.",
                  "Le statut passe en Alerte au-delà du seuil fixé en B5 ; commente chaque alerte avant de présenter le suivi (tome 1, chapitre 8 ; tome 2, chapitre 7)."])
    wb.save(path)


def ecarts(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Écarts'
    title(ws, 'Analyse des écarts sur charges : quantité et prix')
    header(ws, 5, ['Élément', 'Quantité prévue', 'Prix prévu', 'Quantité réelle', 'Prix réel', 'Coût prévu', 'Coût réel', 'Écart total', 'Écart quantité', 'Écart prix', 'Contrôle', 'Sens'])
    items = [('Carburant (litres)', 10000, 1.20, 12000, 1.30), ('Matière A (kg)', 5000, 4.00, 4800, 4.25), ('Main-d\'œuvre (heures)', 2000, 6.50, 2100, 6.40), ('Électricité (kWh)', 30000, 0.15, 28000, 0.16)]
    for i, (l, qp, pp, qr, pr) in enumerate(items, 6):
        cell(ws, f'A{i}', l, inp=True)
        for c, v, f in (('B', qp, NUM), ('C', pp, NUM2), ('D', qr, NUM), ('E', pr, NUM2)): cell(ws, f'{c}{i}', v, f, True)
        cell(ws, f'F{i}', f'=B{i}*C{i}', NUM2); cell(ws, f'G{i}', f'=D{i}*E{i}', NUM2); cell(ws, f'H{i}', f'=G{i}-F{i}', NUM2)
        cell(ws, f'I{i}', f'=(D{i}-B{i})*C{i}', NUM2); cell(ws, f'J{i}', f'=(E{i}-C{i})*D{i}', NUM2)
        cell(ws, f'K{i}', f'=IF(ABS(I{i}+J{i}-H{i})<0.01,"OK","Erreur")'); cell(ws, f'L{i}', f'=IF(H{i}>0,"Défavorable",IF(H{i}<0,"Favorable","Nul"))')
    cell(ws, 'A10', 'TOTAL', bold=True)
    for c in 'FGHIJ': cell(ws, f'{c}10', f'=SUM({c}6:{c}9)', NUM2, bold=True)
    widths(ws, {'A': 24, **{c: 13 for c in 'BCDEFGHIJ'}, 'K': 9, 'L': 13})
    lisezmoi(wb, ["Écart quantité = (quantité réelle − quantité prévue) × prix prévu. Écart prix = (prix réel − prix prévu) × quantité réelle.",
                  "Sur des charges, un écart positif est défavorable. La somme des deux écarts doit égaler l'écart total (colonne Contrôle).",
                  "Exemple carburant : écart total 3 600 défavorable, dont 2 400 sur quantité et 1 200 sur prix."])
    wb.save(path)


def tableau_bord(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Tableau de bord'
    title(ws, 'Tableau de bord mensuel : indicateurs clés')
    header(ws, 5, ['Indicateur', 'Unité', 'Sens souhaité', 'Cible', 'Réel M-1', 'Réel M', 'Écart à la cible', 'Tendance', 'Statut'])
    k = [("Chiffre d'affaires", 'USD', 'Hausse', 50000, 46000, 51500), ('Marge commerciale', '%', 'Hausse', 0.30, 0.29, 0.31),
         ('Délai clients', 'jours', 'Baisse', 40, 45, 42), ('Rotation des stocks', 'jours', 'Baisse', 60, 81, 75),
         ('Trésorerie nette', 'USD', 'Hausse', 5000, -10000, -2000), ('Taux de réclamations clients', '%', 'Baisse', 0.02, 0.03, 0.018),
         ('Charges de personnel / CA', '%', 'Baisse', 0.12, 0.125, 0.118), ('Impayés > 90 jours', 'USD', 'Baisse', 5000, 9000, 7000)]
    dv = DataValidation(type='list', formula1='"Hausse,Baisse"'); ws.add_data_validation(dv)
    for i, (n, u, s, c, m1, m) in enumerate(k, 6):
        f = PCT if u == '%' else NUM
        cell(ws, f'A{i}', n, bold=True); cell(ws, f'B{i}', u); cell(ws, f'C{i}', s, inp=True); dv.add(f'C{i}')
        cell(ws, f'D{i}', c, f, True); cell(ws, f'E{i}', m1, f, True); cell(ws, f'F{i}', m, f, True)
        cell(ws, f'G{i}', f'=F{i}-D{i}', f)
        cell(ws, f'H{i}', f'=IF(F{i}=E{i},"Stable",IF((F{i}>E{i})=(C{i}="Hausse"),"En amélioration","En dégradation"))')
        cell(ws, f'I{i}', f'=IF(IF(C{i}="Hausse",F{i}>=D{i},F{i}<=D{i}),"Atteint","Non atteint")')
    ws.conditional_formatting.add('I6:I13', CellIsRule(operator='equal', formula=['"Atteint"'], fill=PatternFill('solid', fgColor='DCEFE3')))
    ws.conditional_formatting.add('I6:I13', CellIsRule(operator='equal', formula=['"Non atteint"'], fill=PatternFill('solid', fgColor='F8D7D7')))
    ws.conditional_formatting.add('H6:H13', CellIsRule(operator='equal', formula=['"En dégradation"'], font=Font(color='9B2C2C', bold=True)))
    cell(ws, 'A15', 'Indicateurs atteints', bold=True); cell(ws, 'B15', '=COUNTIF(I6:I13,"Atteint")&" / "&COUNTA(I6:I13)')
    widths(ws, {'A': 30, 'B': 8, 'C': 13, 'D': 12, 'E': 12, 'F': 12, 'G': 14, 'H': 17, 'I': 13})
    lisezmoi(wb, ["Un bon tableau de bord compte peu d'indicateurs (huit à douze), chacun relié à un objectif, avec une cible et un sens souhaité.",
                  "Les colonnes Tendance et Statut se calculent automatiquement ; la mise en forme conditionnelle signale les dégradations.",
                  "Ajoute toujours un commentaire d'analyse et une action pour chaque indicateur non atteint."])
    wb.save(path)


def tresorerie(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Plan de trésorerie'
    title(ws, 'Prévision de trésorerie sur 12 mois')
    mois = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
    header(ws, 5, ['Rubrique'] + mois + ['Total'])
    cell(ws, 'A6', 'Trésorerie début de mois', bold=True)
    cell(ws, 'B6', -10000, NUM, True)
    enc = [('Encaissements clients', [48000, 47000, 52000, 50000, 51000, 55000, 49000, 47000, 53000, 56000, 58000, 62000]),
           ('Apports et emprunts', [0, 0, 30000, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ('Autres encaissements', [0] * 12)]
    dec = [('Fournisseurs', [-34000, -33000, -36000, -35000, -36000, -38000, -35000, -33000, -37000, -39000, -40000, -43000]),
           ('Salaires et charges sociales', [-6000] * 11 + [-12000]), ('Loyers et services', [-3400] * 12), ('Impôts et taxes', [0, 0, -4000, 0, 0, -4300, 0, 0, -4000, 0, 0, 0]),
           ('Remboursement d\'emprunt', [-1800] * 12), ('Investissements', [0, 0, -30000, 0, 0, 0, 0, 0, 0, 0, 0, 0])]
    r = 7
    cell(ws, f'A{r}', 'ENCAISSEMENTS', bold=True); r += 1
    e0 = r
    for l, v in enc:
        cell(ws, f'A{r}', l, inp=True)
        for j, x in enumerate(v): cell(ws, f'{chr(66 + j)}{r}', x, NUM, True)
        cell(ws, f'N{r}', f'=SUM(B{r}:M{r})', NUM); r += 1
    cell(ws, f'A{r}', 'Total encaissements', bold=True); te = r
    for j in range(13): c = chr(66 + j); cell(ws, f'{c}{r}', f'=SUM({c}{e0}:{c}{r - 1})', NUM, bold=True)
    r += 1; cell(ws, f'A{r}', 'DÉCAISSEMENTS (en négatif)', bold=True); r += 1; d0 = r
    for l, v in dec:
        cell(ws, f'A{r}', l, inp=True)
        for j, x in enumerate(v): cell(ws, f'{chr(66 + j)}{r}', x, NUM, True)
        cell(ws, f'N{r}', f'=SUM(B{r}:M{r})', NUM); r += 1
    cell(ws, f'A{r}', 'Total décaissements', bold=True); td = r
    for j in range(13): c = chr(66 + j); cell(ws, f'{c}{r}', f'=SUM({c}{d0}:{c}{r - 1})', NUM, bold=True)
    r += 1; cell(ws, f'A{r}', 'Flux net du mois', bold=True); fn = r
    for j in range(13): c = chr(66 + j); cell(ws, f'{c}{r}', f'={c}{te}+{c}{td}', NUM, bold=True)
    r += 1; cell(ws, f'A{r}', 'Trésorerie fin de mois', bold=True); tf = r
    for j in range(12): c = chr(66 + j); cell(ws, f'{c}{r}', f'={c}6+{c}{fn}', NUM, bold=True)
    for j in range(1, 12): c = chr(66 + j); p = chr(65 + j); cell(ws, f'{c}6', f'={p}{tf}', NUM)
    r += 1; cell(ws, f'A{r}', 'Alerte', bold=True)
    for j in range(12): c = chr(66 + j); cell(ws, f'{c}{r}', f'=IF({c}{tf}<0,"Besoin","")')
    ws.conditional_formatting.add(f'B{tf}:M{tf}', CellIsRule(operator='lessThan', formula=['0'], fill=PatternFill('solid', fgColor='F8D7D7')))
    cell(ws, f'A{r + 2}', 'Trésorerie minimale de l\'année', bold=True); cell(ws, f'B{r + 2}', f'=MIN(B{tf}:M{tf})', NUM, bold=True)
    widths(ws, {'A': 32, **{chr(66 + j): 10 for j in range(13)}})
    ch = LineChart(); ch.title = 'Trésorerie fin de mois'; ch.add_data(Reference(ws, min_col=2, max_col=13, min_row=tf), from_rows=True)
    ch.set_categories(Reference(ws, min_col=2, max_col=13, min_row=5)); ch.legend = None; ch.width = 24; ch.height = 8
    ws.add_chart(ch, f'A{r + 5}')
    lisezmoi(wb, ["Saisis la trésorerie de départ, puis les encaissements (positifs) et décaissements (négatifs) prévus, mois par mois, TTC.",
                  "La trésorerie de fin de mois devient la trésorerie de début du mois suivant. Les mois négatifs sont signalés : ils indiquent un besoin de financement à anticiper.",
                  "Un plan de trésorerie raisonne en encaissements et décaissements, pas en produits et charges : les amortissements n'y figurent pas."])
    wb.save(path)


def investissement(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Projet'
    title(ws, "Rentabilité d'un investissement : VAN, TRI, délai de récupération")
    cell(ws, 'A5', "Taux d'actualisation", bold=True); cell(ws, 'B5', 0.10, PCT, True)
    header(ws, 7, ['Année', 'Investissement', 'Flux d\'exploitation', 'Variation du BFR', 'Valeur résiduelle', 'Flux net', 'Coefficient d\'actualisation', 'Flux actualisé', 'Cumul actualisé', 'Cumul simple'])
    for i in range(6):
        r = 8 + i
        cell(ws, f'A{r}', i, '0')
        cell(ws, f'B{r}', -100000 if i == 0 else 0, NUM, True); cell(ws, f'C{r}', 0 if i == 0 else 30000, NUM, True)
        cell(ws, f'D{r}', 0, NUM, True); cell(ws, f'E{r}', 0, NUM, True)
        cell(ws, f'F{r}', f'=SUM(B{r}:E{r})', NUM); cell(ws, f'G{r}', f'=1/(1+$B$5)^A{r}', '0.0000')
        cell(ws, f'H{r}', f'=F{r}*G{r}', NUM2); cell(ws, f'I{r}', f'=H{r}' if i == 0 else f'=I{r - 1}+H{r}', NUM2)
        cell(ws, f'J{r}', f'=F{r}' if i == 0 else f'=J{r - 1}+F{r}', NUM)
    res = [('VAN (somme des flux actualisés)', '=SUM(H8:H13)', NUM2), ('VAN (fonction VAN, contrôle)', '=NPV(B5,F9:F13)+F8', NUM2),
           ('TRI', '=IRR(F8:F13)', '0.00%'), ('Indice de profitabilité', '=SUM(H9:H13)/-F8', '0.00'),
           ('Délai de récupération simple (années)', '=IFERROR(MATCH(TRUE,INDEX(J8:J13>=0,0),0)-2+(-INDEX(J8:J13,MATCH(TRUE,INDEX(J8:J13>=0,0),0)-1)/INDEX(F8:F13,MATCH(TRUE,INDEX(J8:J13>=0,0),0))),"Non récupéré")', '0.00'),
           ('Décision', '=IF(B16>0,"Projet créateur de valeur au taux retenu","Projet à rejeter au taux retenu")', None)]
    for i, (l, f, fmt) in enumerate(res, 16):
        cell(ws, f'A{i}', l, bold=True); cell(ws, f'B{i}', f, fmt, bold=True)
    widths(ws, {'A': 38, 'B': 16, 'C': 18, 'D': 16, 'E': 16, 'F': 12, 'G': 22, 'H': 14, 'I': 16, 'J': 13})
    s = wb.create_sheet('Sensibilité'); title(s, 'VAN selon le taux d\'actualisation')
    header(s, 5, ['Taux', 'VAN'])
    for i, t in enumerate([0, .02, .04, .06, .08, .10, .12, .14, .16, .18, .20, .25, .30], 6):
        cell(s, f'A{i}', t, PCT); cell(s, f'B{i}', f'=NPV(A{i},Projet!F9:F13)+Projet!F8', NUM)
    ch = LineChart(); ch.title = 'VAN en fonction du taux'; ch.add_data(Reference(s, min_col=2, min_row=5, max_row=18), titles_from_data=True)
    ch.set_categories(Reference(s, min_col=1, min_row=6, max_row=18)); ch.legend = None; s.add_chart(ch, 'D5'); widths(s, {'A': 10, 'B': 14})
    lisezmoi(wb, ["Saisis l'investissement en négatif en année 0, puis les flux de trésorerie d'exploitation, la variation du BFR (négative si le BFR augmente) et la valeur résiduelle.",
                  "La fonction VAN d'Excel actualise le premier flux de sa plage : l'investissement de l'année 0 est donc ajouté à part (ligne de contrôle).",
                  "Exemple du chapitre 8 du tome 1 : 100 000 investis, 30 000 par an pendant 5 ans à 10 % : VAN ≈ 13 724, TRI ≈ 15,24 %."])
    wb.save(path)


def grand_livre(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Journal'
    title(ws, 'Journal, grand livre et balance (plan de comptes SYSCOHADA simplifié)')
    header(ws, 5, ['Date', 'Pièce', 'Compte', 'Libellé', 'Débit', 'Crédit'])
    E = [(dt.date(2027, 1, 2), 'AC001', '601', 'Achat marchandises fournisseur A', 5000, 0), (dt.date(2027, 1, 2), 'AC001', '401', 'Achat marchandises fournisseur A', 0, 5000),
         (dt.date(2027, 1, 5), 'VT001', '411', 'Vente client B', 8000, 0), (dt.date(2027, 1, 5), 'VT001', '701', 'Vente client B', 0, 8000),
         (dt.date(2027, 1, 10), 'BQ001', '401', 'Règlement fournisseur A', 5000, 0), (dt.date(2027, 1, 10), 'BQ001', '521', 'Règlement fournisseur A', 0, 5000),
         (dt.date(2027, 1, 15), 'BQ002', '521', 'Encaissement client B', 6000, 0), (dt.date(2027, 1, 15), 'BQ002', '411', 'Encaissement client B', 0, 6000),
         (dt.date(2027, 1, 31), 'OD001', '661', 'Salaires de janvier', 2500, 0), (dt.date(2027, 1, 31), 'OD001', '422', 'Salaires de janvier', 0, 2500),
         (dt.date(2027, 1, 31), 'BQ003', '631', 'Frais bancaires', 50, 0), (dt.date(2027, 1, 31), 'BQ003', '521', 'Frais bancaires', 0, 50)]
    for i, e in enumerate(E, 6):
        for j, v in enumerate(e):
            c = ws.cell(row=i, column=j + 1, value=v); c.border = B; c.fill = PatternFill('solid', fgColor=INPUT)
            if j == 0: c.number_format = 'dd/mm/yyyy'
            if j >= 4: c.number_format = NUM2
    last = 300
    ws['G5'] = 'Rang (calcul)'; ws['G5'].font = Font(italic=True, size=8, color='3A3A3A')
    for r in range(6, last + 1):
        ws[f'G{r}'] = f"=IF(AND(C{r}<>\"\",C{r}&\"\"='Grand livre'!$B$5&\"\"),COUNTIF($C$6:C{r},'Grand livre'!$B$5),\"\")"
        ws[f'G{r}'].font = Font(size=8, color='8A94A6')
    cell(ws, 'H5', 'Total débit', bold=True); cell(ws, 'I5', f'=SUM(E6:E{last})', NUM2)
    cell(ws, 'H6', 'Total crédit', bold=True); cell(ws, 'I6', f'=SUM(F6:F{last})', NUM2)
    cell(ws, 'H7', 'Équilibre', bold=True); cell(ws, 'I7', '=IF(ROUND(I5-I6,2)=0,"OK","Journal déséquilibré")')
    cell(ws, 'H8', 'Pièces déséquilibrées', bold=True)
    cell(ws, 'I8', f'=SUMPRODUCT((B6:B{last}<>"")*(ROUND(SUMIF(B6:B{last},B6:B{last},E6:E{last})-SUMIF(B6:B{last},B6:B{last},F6:F{last}),2)<>0))')
    widths(ws, {'A': 12, 'B': 9, 'C': 9, 'D': 36, 'E': 12, 'F': 12, 'G': 10, 'H': 22, 'I': 18})
    p = wb.create_sheet('Plan de comptes'); title(p, 'Plan de comptes utilisé')
    header(p, 5, ['Compte', 'Intitulé', 'Nature'])
    plan = [('401', 'Fournisseurs', 'Passif'), ('411', 'Clients', 'Actif'), ('422', 'Personnel, rémunérations dues', 'Passif'), ('521', 'Banques', 'Trésorerie'),
            ('571', 'Caisse', 'Trésorerie'), ('601', 'Achats de marchandises', 'Charge'), ('631', 'Frais bancaires', 'Charge'), ('661', 'Rémunérations du personnel', 'Charge'), ('701', 'Ventes de marchandises', 'Produit')]
    for i, (a, b, c) in enumerate(plan, 6):
        cell(p, f'A{i}', a, inp=True); cell(p, f'B{i}', b, inp=True); cell(p, f'C{i}', c, inp=True)
    widths(p, {'A': 10, 'B': 36, 'C': 14})
    g = wb.create_sheet('Balance'); title(g, 'Balance générale (calculée depuis le journal)')
    header(g, 5, ['Compte', 'Intitulé', 'Total débit', 'Total crédit', 'Solde débiteur', 'Solde créditeur'])
    for i in range(len(plan)):
        r = 6 + i
        g[f'A{r}'] = f"='Plan de comptes'!A{r}"; g[f'B{r}'] = f"='Plan de comptes'!B{r}"
        g[f'C{r}'] = f'=SUMIF(Journal!$C$6:$C${last},A{r},Journal!$E$6:$E${last})'
        g[f'D{r}'] = f'=SUMIF(Journal!$C$6:$C${last},A{r},Journal!$F$6:$F${last})'
        g[f'E{r}'] = f'=MAX(C{r}-D{r},0)'; g[f'F{r}'] = f'=MAX(D{r}-C{r},0)'
        for c in 'ABCDEF': g[f'{c}{r}'].border = B
        for c in 'CDEF': g[f'{c}{r}'].number_format = NUM2
    t = 6 + len(plan)
    cell(g, f'A{t}', 'TOTAUX', bold=True)
    for c in 'CDEF': cell(g, f'{c}{t}', f'=SUM({c}6:{c}{t - 1})', NUM2, bold=True)
    cell(g, f'A{t + 1}', 'Contrôle', bold=True); cell(g, f'C{t + 1}', f'=IF(AND(ROUND(C{t}-D{t},2)=0,ROUND(E{t}-F{t},2)=0),"Balance équilibrée","Erreur")')
    widths(g, {'A': 10, 'B': 34, 'C': 14, 'D': 14, 'E': 15, 'F': 15})
    gl = wb.create_sheet('Grand livre'); title(gl, 'Extrait du grand livre d\'un compte')
    cell(gl, 'A5', 'Compte à consulter', bold=True); cell(gl, 'B5', '521', None, True)
    header(gl, 7, ['Date', 'Pièce', 'Libellé', 'Débit', 'Crédit', 'Solde cumulé'])
    for k in range(1, 41):
        r = 7 + k
        m = f'MATCH({k},Journal!$G$6:$G${last},0)'
        gl[f'A{r}'] = f'=IFERROR(INDEX(Journal!$A$6:$A${last},{m}),"")'
        for col, src in (('B', 'B'), ('C', 'D'), ('D', 'E'), ('E', 'F')):
            gl[f'{col}{r}'] = f'=IF(A{r}="","",INDEX(Journal!${src}$6:${src}${last},{m}))'
        gl[f'F{r}'] = f'=IF(A{r}="","",D{r}-E{r}' + (f'+F{r - 1})' if k > 1 else ')')
        gl[f'A{r}'].number_format = 'dd/mm/yyyy'
        for c in 'DEF': gl[f'{c}{r}'].number_format = NUM2
    widths(gl, {'A': 12, 'B': 9, 'C': 36, 'D': 12, 'E': 12, 'F': 14})
    lisezmoi(wb, ["Saisis les écritures dans l'onglet Journal : une ligne par compte mouvementé, avec le même numéro de pièce pour le débit et le crédit d'une même opération.",
                  "Les contrôles vérifient l'équilibre total et le nombre de pièces déséquilibrées. La balance se calcule automatiquement par SOMME.SI à partir du plan de comptes.",
                  "L'onglet Grand livre affiche les mouvements du compte saisi en B5 et son solde cumulé (colonne de calcul G de l'onglet Journal, à ne pas effacer).",
                  "Ajoute tes comptes dans l'onglet Plan de comptes (en conservant la même ligne dans la balance) en t'appuyant sur le plan de comptes SYSCOHADA révisé officiel."])
    wb.save(path)


def benchmarking(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Profils'
    title(ws, 'Benchmarking : comparer mon profil à dix professionnels du métier visé', 'Saisis 1 si le profil possède l\'atout, 0 sinon. Ne saisis pas de données personnelles inutiles.')
    atouts = ['Master ou équivalent', 'Stage en cabinet ou banque', 'Certification professionnelle', 'Anglais courant', 'Excel avancé', 'Outil de visualisation (Power BI…)', 'Expérience internationale', 'Titre LinkedIn précis', 'Recommandations LinkedIn', 'Engagement associatif']
    header(ws, 5, ['Profil', 'Intitulé du poste', 'Années d\'expérience'] + atouts)
    import random; random.seed(7)
    for i in range(10):
        r = 6 + i
        cell(ws, f'A{r}', f'Profil {i + 1}', inp=True); cell(ws, f'B{r}', 'Auditeur senior' if i % 2 else 'Analyste crédit', inp=True); cell(ws, f'C{r}', 2 + i % 4, '0', True)
        for j in range(len(atouts)):
            cell(ws, f'{chr(68 + j)}{r}', random.choice([0, 1, 1]), '0', True)
    cell(ws, 'A17', 'Mon profil', bold=True); cell(ws, 'B17', 'Candidat', inp=True); cell(ws, 'C17', 0, '0', True)
    for j, v in enumerate([1, 0, 0, 0, 1, 0, 0, 0, 0, 1]): cell(ws, f'{chr(68 + j)}17', v, '0', True)
    widths(ws, {'A': 12, 'B': 22, 'C': 12, **{chr(68 + j): 14 for j in range(10)}})
    ws.row_dimensions[5].height = 45
    s = wb.create_sheet('Synthèse'); title(s, 'Synthèse et priorités d\'action')
    header(s, 5, ['Atout', '% des profils qui l\'ont', 'Je l\'ai ?', 'Priorité', 'Action prévue', 'Échéance'])
    for j, a in enumerate(atouts):
        r = 6 + j; col = chr(68 + j)
        cell(s, f'A{r}', a, bold=True); cell(s, f'B{r}', f'=AVERAGE(Profils!{col}6:{col}15)', PCT)
        cell(s, f'C{r}', f'=IF(Profils!{col}17=1,"Oui","Non")')
        cell(s, f'D{r}', f'=IF(C{r}="Oui","Acquis",IF(B{r}>=0.7,"Haute",IF(B{r}>=0.4,"Moyenne","Faible")))')
        cell(s, f'E{r}', '', inp=True); cell(s, f'F{r}', '', 'dd/mm/yyyy', True)
    s.conditional_formatting.add('D6:D15', CellIsRule(operator='equal', formula=['"Haute"'], fill=PatternFill('solid', fgColor='F8D7D7')))
    widths(s, {'A': 34, 'B': 20, 'C': 10, 'D': 11, 'E': 40, 'F': 12})
    lisezmoi(wb, ["Repère dix professionnels ayant deux à cinq ans d'expérience dans le métier visé (LinkedIn, rencontres professionnelles).",
                  "Coche leurs atouts (1 ou 0) et les tiens. La synthèse classe les atouts en priorité haute quand au moins 70 % des profils les possèdent et pas toi.",
                  "Les données de l'exemple sont fictives. Respecte la vie privée des personnes observées : ne conserve que des informations professionnelles publiques."])
    wb.save(path)


def suivi_candidatures(path):
    wb = Workbook(); ws = wb.active; ws.title = 'Candidatures'
    title(ws, 'Suivi des candidatures')
    cell(ws, 'A4', 'Date du jour', bold=True); cell(ws, 'B4', '=TODAY()', 'dd/mm/yyyy')
    header(ws, 6, ['N°', 'Employeur', 'Poste', 'Source', 'Date d\'envoi', 'Contact', 'Statut', 'Date de relance prévue', 'Relance', 'Date d\'entretien', 'Prochaine action', 'Notes'])
    dv = DataValidation(type='list', formula1='"Envoyée,Relancée,Test,Entretien,Offre,Refus,Sans réponse"'); ws.add_data_validation(dv)
    ex = [('Banque Alpha (fictive)', 'Analyste crédit junior', 'Site carrière', dt.date(2027, 2, 1), 'RH', 'Entretien'),
          ('Cabinet Beta Audit (fictif)', 'Auditeur junior', 'LinkedIn', dt.date(2027, 2, 3), 'Associé', 'Envoyée'),
          ('Assurances Gamma (fictive)', 'Gestionnaire sinistres', 'Recommandation', dt.date(2027, 2, 10), 'RH', 'Test')]
    for i in range(60):
        r = 7 + i
        cell(ws, f'A{r}', f'=IF(B{r}="","",ROW()-6)')
        e = ex[i] if i < len(ex) else ('', '', '', None, '', '')
        cell(ws, f'B{r}', e[0], inp=True); cell(ws, f'C{r}', e[1], inp=True); cell(ws, f'D{r}', e[2], inp=True)
        cell(ws, f'E{r}', e[3], 'dd/mm/yyyy', True); cell(ws, f'F{r}', e[4], inp=True); cell(ws, f'G{r}', e[5], inp=True); dv.add(f'G{r}')
        cell(ws, f'H{r}', f'=IF(E{r}="","",E{r}+10)', 'dd/mm/yyyy')
        cell(ws, f'I{r}', f'=IF(OR(E{r}="",G{r}<>"Envoyée"),"",IF($B$4>=H{r},"À relancer","En attente"))')
        cell(ws, f'J{r}', None, 'dd/mm/yyyy', True); cell(ws, f'K{r}', '', inp=True); cell(ws, f'L{r}', '', inp=True)
    ws.conditional_formatting.add('I7:I66', CellIsRule(operator='equal', formula=['"À relancer"'], fill=PatternFill('solid', fgColor='F8D7D7')))
    widths(ws, {'A': 5, 'B': 28, 'C': 26, 'D': 15, 'E': 13, 'F': 14, 'G': 13, 'H': 14, 'I': 12, 'J': 14, 'K': 26, 'L': 30})
    t = wb.create_sheet('Tableau de bord'); title(t, 'Indicateurs de ta recherche')
    header(t, 5, ['Indicateur', 'Valeur'])
    rows = [('Candidatures envoyées', '=COUNTA(Candidatures!B7:B66)', '0'), ('Tests', '=COUNTIF(Candidatures!G7:G66,"Test")', '0'),
            ('Entretiens', '=COUNTIF(Candidatures!G7:G66,"Entretien")+COUNTIF(Candidatures!G7:G66,"Offre")', '0'),
            ('Offres', '=COUNTIF(Candidatures!G7:G66,"Offre")', '0'), ('Refus', '=COUNTIF(Candidatures!G7:G66,"Refus")', '0'),
            ('Relances à faire', '=COUNTIF(Candidatures!I7:I66,"À relancer")', '0'),
            ('Taux de réponse', '=IF(B6=0,0,(B7+B8+B10)/B6)', PCT), ("Taux d'entretien", '=IF(B6=0,0,B8/B6)', PCT)]
    for i, (l, f, fmt) in enumerate(rows, 6): cell(t, f'A{i}', l, bold=True); cell(t, f'B{i}', f, fmt)
    widths(t, {'A': 28, 'B': 14})
    lisezmoi(wb, ["Une ligne par candidature. Le statut se choisit dans une liste. La date de relance est fixée à dix jours après l'envoi.",
                  "La colonne Relance affiche « À relancer » quand la date est dépassée et que la candidature est toujours au statut Envoyée.",
                  "Les trois lignes d'exemple concernent des employeurs fictifs : supprime-les avant usage."])
    wb.save(path)


def suivi_preparation(path, semaines):
    wb = Workbook(); ws = wb.active; ws.title = 'Suivi hebdomadaire'
    title(ws, 'Programme de 90 jours : suivi de la préparation')
    cell(ws, 'A4', 'Date de début du programme', bold=True); cell(ws, 'C4', dt.date(2027, 1, 4), 'dd/mm/yyyy', True)
    header(ws, 6, ['Semaine', 'Thème', 'Début', 'Heures prévues', 'Heures réalisées', 'Taux de réalisation', 'Score tests (%)', 'Questions d\'entretien préparées', 'Candidatures envoyées', 'Livrable terminé (Oui/Non)', 'Point fort', 'Point à améliorer', 'Statut'])
    dv = DataValidation(type='list', formula1='"Oui,Non"'); ws.add_data_validation(dv)
    for i, (n, th) in enumerate(semaines):
        r = 7 + i
        cell(ws, f'A{r}', n, '0'); cell(ws, f'B{r}', th); cell(ws, f'C{r}', f'=$C$4+7*(A{r}-1)', 'dd/mm/yyyy')
        cell(ws, f'D{r}', 8, '0', True); cell(ws, f'E{r}', None, '0.0', True)
        cell(ws, f'F{r}', f'=IF(E{r}="","",E{r}/D{r})', PCT)
        for c in 'GHI': cell(ws, f'{c}{r}', None, '0', True)
        cell(ws, f'J{r}', None, inp=True); dv.add(f'J{r}')
        cell(ws, f'K{r}', None, inp=True); cell(ws, f'L{r}', None, inp=True)
        cell(ws, f'M{r}', f'=IF(TODAY()<C{r},"À venir",IF(E{r}="","À renseigner",IF(AND(F{r}>=0.8,J{r}="Oui"),"Validée","En retard")))')
    t = 7 + len(semaines)
    cell(ws, f'A{t}', 'TOTAL', bold=True); cell(ws, f'D{t}', f'=SUM(D7:D{t - 1})', '0', bold=True); cell(ws, f'E{t}', f'=SUM(E7:E{t - 1})', '0.0', bold=True)
    cell(ws, f'F{t}', f'=IF(D{t}=0,"",E{t}/D{t})', PCT, bold=True); cell(ws, f'H{t}', f'=SUM(H7:H{t - 1})', '0', bold=True); cell(ws, f'I{t}', f'=SUM(I7:I{t - 1})', '0', bold=True)
    cell(ws, f'J{t}', f'=COUNTIF(J7:J{t - 1},"Oui")&" / {len(semaines)}"', bold=True)
    ws.conditional_formatting.add(f'M7:M{t - 1}', CellIsRule(operator='equal', formula=['"En retard"'], fill=PatternFill('solid', fgColor='F8D7D7')))
    ws.conditional_formatting.add(f'M7:M{t - 1}', CellIsRule(operator='equal', formula=['"Validée"'], fill=PatternFill('solid', fgColor='DCEFE3')))
    widths(ws, {'A': 9, 'B': 34, 'C': 12, 'D': 10, 'E': 11, 'F': 12, 'G': 10, 'H': 14, 'I': 13, 'J': 13, 'K': 24, 'L': 24, 'M': 13})
    ws.row_dimensions[6].height = 45
    d = wb.create_sheet('Auto-diagnostic'); title(d, 'Auto-diagnostic : début et fin de programme')
    header(d, 5, ['N°', 'Affirmation', 'Note début (0 à 2)', 'Note fin (0 à 2)', 'Progrès'])
    aff = ["Je sais quel métier je vise et pourquoi", "Je lis un bilan et j'explique FR, BFR, TN", "Je calcule une mensualité, une VAN et un seuil de rentabilité",
           "Je me suis entraîné aux tests chronométrés", "Je traite une étude de cas en 90 minutes", "J'ai cinq histoires STAR prêtes",
           "Je me présente en anglais pendant deux minutes", "Mon CV met en avant des réalisations chiffrées", "Mon profil LinkedIn est complet et cohérent", "Mes documents administratifs sont à jour"]
    dv2 = DataValidation(type='whole', operator='between', formula1='0', formula2='2'); d.add_data_validation(dv2)
    for i, a in enumerate(aff, 6):
        cell(d, f'A{i}', i - 5, '0'); cell(d, f'B{i}', a); cell(d, f'C{i}', None, '0', True); cell(d, f'D{i}', None, '0', True); dv2.add(f'C{i}'); dv2.add(f'D{i}')
        cell(d, f'E{i}', f'=IF(OR(C{i}="",D{i}=""),"",D{i}-C{i})', '+0;-0;0')
    cell(d, 'B16', 'TOTAL (sur 20)', bold=True); cell(d, 'C16', '=SUM(C6:C15)', '0', bold=True); cell(d, 'D16', '=SUM(D6:D15)', '0', bold=True)
    cell(d, 'B17', 'Lecture', bold=True); cell(d, 'C17', '=IF(C16<=7,"Début du chemin",IF(C16<=14,"Bases acquises","Bien avancé"))')
    widths(d, {'A': 5, 'B': 52, 'C': 16, 'D': 16, 'E': 10})
    lisezmoi(wb, ["Chaque dimanche, renseigne les heures réalisées, ton score aux tests, le nombre de questions préparées et de candidatures envoyées.",
                  "Une semaine est « Validée » si au moins 80 % des heures prévues sont réalisées et si le livrable est terminé.",
                  "Remplis l'auto-diagnostic au début et à la fin du programme pour mesurer ta progression (introduction du tome 1)."])
    wb.save(path)


if __name__ == '__main__':
    out = sys.argv[1]
    d3 = os.path.join(out, '04_EXCEL_FINANCE'); os.makedirs(d3, exist_ok=True)
    amortissement(os.path.join(d3, 'Tableau_Amortissement.xlsx'))
    ratios(os.path.join(d3, 'Analyse_Financiere_Ratios.xlsx'))
    bilan(os.path.join(d3, 'Bilan.xlsx'))
    resultat(os.path.join(d3, 'Compte_de_Resultat.xlsx'))
    rapprochement(os.path.join(d3, 'Rapprochement_Bancaire.xlsx'))
    budget(os.path.join(d3, 'Suivi_Budgetaire.xlsx'))
    ecarts(os.path.join(d3, 'Analyse_des_Ecarts.xlsx'))
    tableau_bord(os.path.join(d3, 'Tableau_De_Bord.xlsx'))
    tresorerie(os.path.join(d3, 'Prevision_Tresorerie.xlsx'))
    investissement(os.path.join(d3, 'Rentabilite_Investissement.xlsx'))
    grand_livre(os.path.join(d3, 'Grand_Livre.xlsx'))
    d5 = os.path.join(out, '06_PERSONAL_BRANDING'); os.makedirs(d5, exist_ok=True)
    benchmarking(os.path.join(d5, 'Benchmarking_Profils.xlsx'))
    suivi_candidatures(os.path.join(d5, 'Suivi_Candidatures.xlsx'))
    SEM = [(1, 'Projet et diagnostic'), (2, 'Comptabilité et analyse financière'), (3, 'Métier cible 1'), (4, 'Métier cible 2 et CV'), (5, 'Logique des tests'),
           (6, 'Tests numériques'), (7, 'Tests verbaux et études de cas'), (8, 'Entretien FIT'), (9, 'Entretien technique'), (10, 'Anglais et glossaire'),
           (11, 'Simulations complètes'), (12, 'Candidatures'), (13, 'Consolidation')]
    d7 = os.path.join(out, '08_PROGRAMME_90_JOURS'); os.makedirs(d7, exist_ok=True)
    suivi_preparation(os.path.join(d7, 'Suivi_Preparation.xlsx'), SEM)
    print('excel ok')
