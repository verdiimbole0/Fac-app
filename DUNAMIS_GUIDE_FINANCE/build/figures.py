"""Génère les illustrations SVG du livre DUNAMIS (cadres et formes arrondis, palette de la collection)."""
import math, os, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else 'figures'
os.makedirs(OUT, exist_ok=True)
NAVY, GOLD, GREY, DARK, WHITE = '#0A1E3F', '#C7A34F', '#F3F5F8', '#293548', '#FFFFFF'
LNAVY, LGOLD = '#DCE3EE', '#F4EBD6'
W = 680
HF = "Montserrat, sans-serif"
BF = "'Source Sans 3', sans-serif"


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def wrap(s, n):
    out, cur = [], ''
    for w in s.split():
        if len(cur) + len(w) + (1 if cur else 0) > n and cur:
            out.append(cur); cur = w
        else:
            cur = (cur + ' ' + w) if cur else w
    if cur: out.append(cur)
    return out


class Fig:
    def __init__(self, h):
        self.h = h; self.e = []
        self.e.append(f'<rect x="1.5" y="1.5" width="{W-3}" height="{h-3}" rx="16" fill="{GREY}" stroke="{NAVY}" stroke-width="1.5"/>')

    def text(self, x, y, s, size=12, color=DARK, anchor='middle', bold=False, font=BF, width=None, lh=1.2, italic=False):
        lines = wrap(s, width) if width else s.split('\n')
        y0 = y - (len(lines) - 1) * size * lh / 2
        st = ' font-style="italic"' if italic else ''
        for i, l in enumerate(lines):
            self.e.append(f'<text x="{x:.1f}" y="{y0 + i*size*lh + size*0.35:.1f}" font-family="{font}" font-size="{size}" fill="{color}" text-anchor="{anchor}" font-weight="{700 if bold else 400}"{st}>{esc(l)}</text>')

    def box(self, x, y, w, h, s='', fill=NAVY, color=WHITE, size=12, rx=10, bold=False, stroke=None, width=None, font=BF, sw=1.2):
        st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
        self.e.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{st}/>')
        if s:
            self.text(x + w/2, y + h/2, s, size, color, bold=bold, width=width or max(6, int(w / (size*0.52))), font=font)

    def arrow(self, x1, y1, x2, y2, color=GOLD, w=2.2, head=8):
        a = math.atan2(y2-y1, x2-x1)
        bx, by = x2 - head*math.cos(a), y2 - head*math.sin(a)
        self.e.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{bx:.1f}" y2="{by:.1f}" stroke="{color}" stroke-width="{w}" stroke-linecap="round"/>')
        p1 = (x2, y2)
        p2 = (bx + head*0.55*math.sin(a), by - head*0.55*math.cos(a))
        p3 = (bx - head*0.55*math.sin(a), by + head*0.55*math.cos(a))
        self.e.append(f'<polygon points="{p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f} {p3[0]:.1f},{p3[1]:.1f}" fill="{color}"/>')

    def line(self, x1, y1, x2, y2, color=DARK, w=1, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.e.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{w}"{d}/>')

    def path(self, d, color=NAVY, w=2.5, fill='none', dash=None):
        ds = f' stroke-dasharray="{dash}"' if dash else ''
        self.e.append(f'<path d="{d}" stroke="{color}" stroke-width="{w}" fill="{fill}" stroke-linecap="round" stroke-linejoin="round"{ds}/>')

    def circle(self, x, y, r, fill=GOLD, stroke=None, s='', color=WHITE, size=12, bold=True):
        st = f' stroke="{stroke}" stroke-width="1.5"' if stroke else ''
        self.e.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}"{st}/>')
        if s: self.text(x, y, s, size, color, bold=bold, width=max(4, int(2*r/(size*0.5))))

    def title(self, s):
        self.text(W/2, 26, s, 14, NAVY, bold=True, font=HF)

    def save(self, name):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{self.h}" viewBox="0 0 {W} {self.h}">' + ''.join(self.e) + '</svg>'
        open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(svg)


def flow_h(f, items, y, h=58, x0=24, x1=W-24, fill=NAVY, size=11, gap=18):
    n = len(items); w = (x1 - x0 - gap*(n-1)) / n
    for i, s in enumerate(items):
        x = x0 + i*(w+gap)
        f.box(x, y, w, h, s, fill=fill if i % 2 == 0 else DARK, size=size)
        if i < n-1: f.arrow(x+w+2, y+h/2, x+w+gap-2, y+h/2)
    return w

# ---------- Figure 1 : pyramide
f = Fig(300); f.title("Trois dimensions évaluées par les recruteurs")
tiers = [("SAVOIR-ÊTRE", "Fiabilité, intégrité, communication, esprit d'équipe", GOLD, NAVY),
         ("SAVOIR-FAIRE", "Analyser un bilan, rapprocher, calculer, rédiger", DARK, WHITE),
         ("SAVOIR", "Comptabilité, finance, réglementation, normes", NAVY, WHITE)]
for i, (t, d, c, tc) in enumerate(tiers):
    w = 300 + i*130; x = (W - w)/2; y = 52 + i*78
    f.box(x, y, w, 66, '', fill=c, rx=14)
    f.text(W/2, y+22, t, 13, tc, bold=True, font=HF)
    f.text(W/2, y+45, d, 11.5, tc)
f.save('fig01')

# ---------- Figure 2 : calendrier d'anticipation
f = Fig(250); f.title("Anticiper avant la convocation")
months = ["Mois 1", "Mois 2", "Mois 3", "Mois 4", "Mois 5", "Mois 6"]
cx0, cw = 150, 85
for i, m in enumerate(months):
    f.text(cx0 + i*cw + cw/2, 56, m, 11, NAVY, bold=True)
    f.line(cx0 + i*cw, 66, cx0 + i*cw, 230, '#C9D1DD', 1, '3,3')
rows = [("Passeport", 0, 3, "Démarches, délais variables", NAVY),
        ("Compte bancaire", 0, 2, "Ouvrir et utiliser", DARK),
        ("Anglais", 0, 3, "Plan de 90 jours", GOLD),
        ("Documents", 1, 4, "Diplômes, attestations, relevés", DARK),
        ("Candidatures", 3, 6, "Prêt à répondre vite", NAVY)]
for j, (lab, a, b, d, c) in enumerate(rows):
    y = 76 + j*30
    f.text(20, y+11, lab, 11.5, DARK, anchor='start', bold=True)
    f.box(cx0 + a*cw + 3, y, (b-a)*cw - 6, 22, d, fill=c, size=10.5, rx=11, color=WHITE if c != GOLD else NAVY)
f.save('fig02')

# ---------- Figure 3 : organigramme
f = Fig(330); f.title("Les grandes familles de métiers de la finance")
f.box(W/2-120, 44, 240, 40, "Métiers de la finance", fill=NAVY, size=13, bold=True)
fams = [("Banque", ["Chargé de clientèle", "Analyste crédit", "Trade finance"]),
        ("Audit et conseil", ["Auditeur", "Consultant", "Expert-comptable"]),
        ("Assurance", ["Souscripteur", "Gestionnaire sinistres", "Actuaire"]),
        ("Finance d'entreprise", ["Comptable", "Contrôleur de gestion", "Trésorier"]),
        ("Marchés", ["Analyste financier", "Gérant", "Middle office"]),
        ("Inclusion financière", ["Agent de crédit", "Mobile money", "Bailleurs"]),
        ("Risques et conformité", ["Compliance", "Risk manager", "Audit interne"])]
n = len(fams); bw = (W - 40 - 8*(n-1))/n
f.line(20 + bw/2, 104, W - 20 - bw/2, 104, GOLD, 2)
f.line(W/2, 84, W/2, 104, GOLD, 2)
for i, (t, ms) in enumerate(fams):
    x = 20 + i*(bw+8)
    f.line(x+bw/2, 104, x+bw/2, 116, GOLD, 2)
    f.box(x, 116, bw, 50, t, fill=DARK, size=10.5, bold=True)
    for k, m in enumerate(ms):
        f.box(x, 178 + k*46, bw, 38, m, fill=WHITE, color=DARK, size=9.5, stroke=NAVY, sw=0.8)
f.save('fig03')

# ---------- Figure 4 : front middle back
f = Fig(270); f.title("L'organisation d'une banque : trois lignes de travail")
cols = [("FRONT OFFICE", "En contact avec le client", ["Chargés de clientèle", "Chargés d'affaires", "Salle des marchés"], NAVY),
        ("MIDDLE OFFICE", "Contrôle et risques", ["Analyse crédit", "Gestion des risques", "Conformité"], DARK),
        ("BACK OFFICE", "Traitement et règlement", ["Opérations et virements", "Comptabilité", "Archivage, KYC"], GOLD)]
for i, (t, s, items, c) in enumerate(cols):
    x = 24 + i*215; tc = WHITE if c != GOLD else NAVY
    f.box(x, 46, 200, 56, '', fill=c, rx=12)
    f.text(x+100, 64, t, 13, tc, bold=True, font=HF); f.text(x+100, 86, s, 11, tc)
    for k, it in enumerate(items):
        f.box(x, 114 + k*42, 200, 34, it, fill=WHITE, color=DARK, size=11, stroke=c, sw=1.2)
    if i < 2: f.arrow(x+202, 74, x+213, 74)
f.text(W/2, 254, "Les opérations circulent du client vers le contrôle puis vers le traitement.", 10.5, DARK, italic=True)
f.save('fig04')

# ---------- Figure 5 : dix trajectoires (grandes étapes)
f = Fig(380); f.title("Dix trajectoires : de l'entrée au poste de direction")
traj = [("Audit externe", "Audit interne", "Directeur de l'audit"),
        ("Audit financier", "Transaction services", "Responsable financier"),
        ("Comptable", "Chef comptable", "DAF"),
        ("Analyste crédit", "Risk manager", "Responsable des risques"),
        ("Chargé de clientèle", "Directeur d'agence", "Directeur commercial"),
        ("Contrôleur de gestion", "Responsable CDG", "Directeur financier"),
        ("Gestionnaire sinistres", "Resp. indemnisation", "Directeur technique"),
        ("Consultant", "Directeur de mission", "Associé"),
        ("Analyste financier", "Gérant de portefeuille", "Dir. investissements"),
        ("Spécialiste conformité", "Resp. conformité", "Directeur conformité")]
for j, lab in enumerate(["Entrée", "Après 4 à 8 ans", "Après 8 à 15 ans"]):
    f.text(118 + j*222, 52, lab, 11, GOLD, bold=True, font=HF)
for i, t in enumerate(traj):
    y = 64 + i*31
    for j, s in enumerate(t):
        x = 24 + j*222
        f.box(x, y, 190, 25, s, fill=[NAVY, DARK, GOLD][j], color=WHITE if j < 2 else NAVY, size=10, rx=12)
        if j < 2: f.arrow(x+192, y+12.5, x+220, y+12.5, w=1.6, head=6)
f.save('fig05')

# ---------- Figure 6 : matrice compétences pivots
f = Fig(300); f.title("Compétences pivots et métiers qu'elles ouvrent")
mets = ["Audit", "Banque", "CDG", "Conseil", "Risques", "Conformité"]
comps = [("Analyse financière", [3, 3, 3, 3, 2, 1]), ("Contrôle interne", [3, 1, 2, 2, 3, 3]),
         ("Modélisation Excel", [2, 2, 3, 3, 3, 1]), ("Réglementation", [2, 2, 1, 1, 3, 3]),
         ("Communication écrite", [3, 2, 2, 3, 2, 3]), ("Anglais professionnel", [2, 2, 2, 3, 2, 2])]
for j, m in enumerate(mets):
    f.box(210 + j*75, 44, 68, 28, m, fill=NAVY, size=10.5, bold=True, rx=8)
for i, (c, v) in enumerate(comps):
    y = 82 + i*34
    f.box(24, y, 178, 28, c, fill=WHITE, color=DARK, size=11, stroke=NAVY, sw=0.8, rx=8)
    for j, k in enumerate(v):
        f.circle(210 + j*75 + 34, y+14, 5 + 3.2*k, fill=[None, LGOLD, '#E3C98A', GOLD][k])
f.text(W/2, 288, "Taille du cercle : importance de la compétence pour le métier", 10.5, DARK, italic=True)
f.save('fig06')

# ---------- Figure 7 : partie double
f = Fig(210); f.title("Le circuit de l'information comptable")
flow_h(f, ["Pièce justificative", "Journal", "Grand livre", "Balance", "États financiers"], 56, h=60, size=11.5)
f.box(60, 140, W-120, 46, "Chaque opération est enregistrée au débit d'un compte et au crédit d'un autre, pour le même montant : total des débits = total des crédits.", fill=LGOLD, color=NAVY, size=11, rx=12, width=95)
f.save('fig07')

# ---------- Figure 8 : bilan fonctionnel
f = Fig(300); f.title("Kivu Distribution : la relation TN = FR − BFR")
sc = 0.55/1000
def stack(x, items, top=66):
    y = top
    for lab, v, c, tc in items:
        h = max(26, v*sc)
        f.box(x, y, 210, h, f"{lab} : {v:,}".replace(',', ' '), fill=c, color=tc, size=11, rx=8)
        y += h + 3
stack(40, [("Emplois stables", 180000, NAVY, WHITE), ("Actif circulant d'exploitation", 175000, DARK, WHITE), ("Trésorerie actif", 15000, GOLD, NAVY)])
stack(280, [("Ressources stables", 240000, NAVY, WHITE), ("Dettes d'exploitation", 105000, DARK, WHITE), ("Trésorerie passif", 25000, GOLD, NAVY)])
f.text(145, 54, "EMPLOIS", 11, NAVY, bold=True, font=HF); f.text(385, 54, "RESSOURCES", 11, NAVY, bold=True, font=HF)
f.box(520, 66, 136, 210, '', fill=WHITE, stroke=GOLD, rx=14, sw=1.5)
f.text(588, 90, "FR = 240 000 − 180 000", 10, DARK); f.text(588, 110, "60 000", 13, NAVY, bold=True)
f.text(588, 146, "BFR = 175 000 − 105 000", 10, DARK); f.text(588, 166, "70 000", 13, NAVY, bold=True)
f.text(588, 202, "TN = 60 000 − 70 000", 10, DARK); f.text(588, 222, "− 10 000", 13, '#9B2C2C', bold=True)
f.text(588, 254, "Trésorerie nette négative", 9.5, '#9B2C2C', italic=True)
f.save('fig08')

# ---------- Figure 9 : arbre des ratios
f = Fig(320); f.title("Quatre familles de ratios pour lire une entreprise")
f.box(W/2-110, 44, 220, 36, "Analyse par les ratios", fill=NAVY, size=12.5, bold=True)
fam = [("Rentabilité", ["Marge nette", "ROE", "Rentabilité économique"]),
       ("Liquidité", ["Liquidité générale", "Liquidité réduite"]),
       ("Solvabilité", ["Endettement net", "Capacité de remboursement", "Couverture des intérêts"]),
       ("Activité et gestion", ["Marge commerciale", "Délai clients", "Délai fournisseurs", "Rotation des stocks"])]
bw = 150
f.line(24 + bw/2, 98, W - 24 - bw/2, 98, GOLD, 2); f.line(W/2, 80, W/2, 98, GOLD, 2)
for i, (t, rs) in enumerate(fam):
    x = 24 + i*(bw + (W-48-4*bw)/3)
    f.line(x+bw/2, 98, x+bw/2, 108, GOLD, 2)
    f.box(x, 108, bw, 34, t, fill=DARK, size=11.5, bold=True)
    for k, r in enumerate(rs):
        f.box(x+8, 152 + k*40, bw-16, 32, r, fill=WHITE, color=DARK, size=10.5, stroke=NAVY, sw=0.8)
f.save('fig09')

# ---------- Figure 10 : ressources emplois banque
f = Fig(300); f.title("Le bilan simplifié d'une banque")
f.text(180, 52, "EMPLOIS (actif)", 12, NAVY, bold=True, font=HF); f.text(500, 52, "RESSOURCES (passif)", 12, NAVY, bold=True, font=HF)
for k, (s, h, c) in enumerate([("Crédits à la clientèle", 90, NAVY), ("Titres et placements", 50, DARK), ("Liquidités et réserves à la banque centrale", 50, GOLD)]):
    y = 64 + sum([90, 50, 50][:k]) + 4*k
    f.box(80, y, 200, h, s, fill=c, color=WHITE if c != GOLD else NAVY, size=11.5)
for k, (s, h, c) in enumerate([("Dépôts de la clientèle", 110, NAVY), ("Emprunts interbancaires", 40, DARK), ("Fonds propres", 40, GOLD)]):
    y = 64 + sum([110, 40, 40][:k]) + 4*k
    f.box(400, y, 200, h, s, fill=c, color=WHITE if c != GOLD else NAVY, size=11.5)
f.arrow(395, 110, 285, 110)
f.text(340, 98, "transformation", 10, DARK, italic=True)
f.text(W/2, 282, "La banque transforme des dépôts courts en crédits plus longs : c'est la source du risque de liquidité.", 10.5, DARK, italic=True)
f.save('fig10')

# ---------- Figure 11 : cycle crédit
f = Fig(320); f.title("Le cycle de vie d'un dossier de crédit")
steps = ["Demande du client", "Analyse et visite", "Comité de crédit", "Contrat et garanties", "Déblocage des fonds", "Suivi des échéances", "Remboursement ou recouvrement"]
cx, cy, R = W/2, 178, 112
pts = []
for i, s in enumerate(steps):
    a = -math.pi/2 + i*2*math.pi/len(steps)
    pts.append((cx + 1.9*R*math.cos(a), cy + R*math.sin(a)))
for i, (x, y) in enumerate(pts):
    x2, y2 = pts[(i+1) % len(pts)]
    dx, dy = x2-x, y2-y; d = math.hypot(dx, dy)
    f.arrow(x + dx/d*62, y + dy/d*22, x2 - dx/d*66, y2 - dy/d*24, w=1.8, head=7)
for i, (x, y) in enumerate(pts):
    f.box(x-62, y-19, 124, 38, s := steps[i], fill=NAVY if i % 2 == 0 else DARK, size=10.5, rx=12)
f.circle(cx, cy, 34, fill=GOLD, s="Gestion du risque", color=NAVY, size=10)
f.save('fig11')

# ---------- Figure 12 : démarche d'audit
f = Fig(260); f.title("Les grandes étapes d'une mission d'audit")
ph = [("Planifier", ["Acceptation", "Connaissance de l'entité", "Risques et seuil"], NAVY),
      ("Évaluer", ["Contrôle interne", "Plan de mission"], DARK),
      ("Tester", ["Tests de procédures", "Contrôles substantifs"], NAVY),
      ("Conclure", ["Synthèse", "Rapport et recommandations"], GOLD)]
for i, (t, it, c) in enumerate(ph):
    x = 24 + i*162; tc = WHITE if c != GOLD else NAVY
    f.box(x, 50, 146, 40, t, fill=c, color=tc, size=13, bold=True, font=HF)
    for k, s in enumerate(it):
        f.box(x, 102 + k*44, 146, 36, s, fill=WHITE, color=DARK, size=10.5, stroke=c, sw=1.2)
    if i < 3: f.arrow(x+148, 70, x+160, 70)
f.save('fig12')

# ---------- Figure 13 : COSO
f = Fig(300); f.title("COSO 2013 : cinq composantes du contrôle interne")
comp = ["Environnement de contrôle", "Évaluation des risques", "Activités de contrôle", "Information et communication", "Activités de pilotage"]
for i, s in enumerate(comp):
    w = 560 - i*40; x = (W-w)/2; y = 48 + i*48
    f.box(x, y, w, 40, s, fill=[NAVY, DARK, NAVY, DARK, GOLD][i], color=WHITE if i < 4 else NAVY, size=12, bold=True, rx=14)
f.text(W/2, 288, "17 principes répartis entre ces composantes ; objectifs : opérations, reporting, conformité", 10.5, DARK, italic=True)
f.save('fig13')

# ---------- Figure 14 : assertions
f = Fig(290); f.title("Les assertions : ce que la direction affirme implicitement")
f.circle(W/2, 160, 58, fill=NAVY, s="États financiers", size=12)
ass = ["Existence", "Exhaustivité", "Exactitude", "Séparation des exercices", "Évaluation", "Droits et obligations", "Présentation"]
for i, s in enumerate(ass):
    a = -math.pi/2 + i*2*math.pi/len(ass)
    x, y = W/2 + 230*math.cos(a), 160 + 102*math.sin(a)
    f.line(W/2 + 60*math.cos(a), 160 + 60*math.sin(a), x - 60*math.cos(a), y - 14*math.sin(a), GOLD, 1.6)
    f.box(x-72, y-17, 144, 34, s, fill=GOLD if i % 2 else DARK, color=NAVY if i % 2 else WHITE, size=11, rx=14)
f.save('fig14')

# ---------- Figure 15 : seuil de rentabilité
f = Fig(320); f.title("Seuil de rentabilité : 300 000 USD (12 000 unités)")
ox, oy, gw, gh = 80, 280, 540, 220
xmax, ymax = 20000, 500000
X = lambda q: ox + q/xmax*gw
Y = lambda v: oy - v/ymax*gh
f.line(ox, oy, ox+gw, oy, DARK, 1.2); f.line(ox, oy, ox, oy-gh, DARK, 1.2)
for q in range(0, 20001, 4000):
    f.text(X(q), oy+14, f"{q:,}".replace(',', ' '), 9.5)
for v in range(0, 500001, 100000):
    f.text(ox-8, Y(v), f"{v//1000} k", 9.5, anchor='end')
f.path(f"M{X(0)},{Y(0)} L{X(20000)},{Y(500000)}", NAVY, 2.6)
f.path(f"M{X(0)},{Y(120000)} L{X(20000)},{Y(120000+15*20000)}", GOLD, 2.6)
f.path(f"M{X(0)},{Y(120000)} L{X(20000)},{Y(120000)}", DARK, 1.2, dash='5,4')
f.circle(X(12000), Y(300000), 6, fill='#9B2C2C')
f.line(X(12000), Y(300000), X(12000), oy, '#9B2C2C', 1, '4,3')
f.box(X(12000)-70, Y(300000)-46, 140, 28, "Seuil : 12 000 unités", fill=WHITE, color=NAVY, size=10.5, stroke='#9B2C2C', rx=12)
f.text(X(18500), Y(470000)-14, "Chiffre d'affaires", 10.5, NAVY, bold=True)
f.text(X(17400), Y(395000)+20, "Coûts totaux", 10.5, '#8A6D1F', bold=True)
f.text(X(3000), Y(120000)-10, "Coûts fixes : 120 000", 10, DARK)
f.text(X(10000), oy+28, "Quantités vendues", 10, DARK, italic=True)
f.save('fig15')

# ---------- Figure 16 : VAN(taux)
f = Fig(300); f.title("VAN en fonction du taux : le TRI est le taux qui l'annule")
npv = lambda r: -100000 + sum(30000/(1+r)**k for k in range(1, 6))
ox, oy, gw, gh = 90, 160, 520, 100
X = lambda r: ox + r/0.30*gw
Y = lambda v: oy - v/50000*gh
f.line(ox, oy, ox+gw, oy, DARK, 1.2); f.line(ox, Y(55000), ox, Y(-30000), DARK, 1.2)
for r in range(0, 31, 5):
    f.text(X(r/100), oy+14, f"{r} %", 9.5)
for v in (-25000, 0, 25000, 50000):
    f.text(ox-8, Y(v), f"{v//1000} k", 9.5, anchor='end')
pts = ' L'.join(f"{X(r/1000):.1f},{Y(npv(r/1000)):.1f}" for r in range(0, 301, 5))
f.path("M" + pts, NAVY, 2.8)
f.circle(X(0.1524), oy, 6, fill=GOLD)
f.box(X(0.1524)+10, oy+20, 150, 28, "TRI ≈ 15,24 %", fill=GOLD, color=NAVY, size=11, bold=True, rx=12)
f.circle(X(0.10), Y(npv(0.10)), 5, fill='#9B2C2C')
f.box(X(0.10)+12, Y(npv(0.10))-30, 170, 26, "À 10 % : VAN = 13 724", fill=WHITE, color=NAVY, size=10.5, stroke=NAVY, rx=12)
f.text(W/2, 288, "Projet : investissement de 100 000 USD, 30 000 USD par an pendant 5 ans", 10.5, DARK, italic=True)
f.save('fig16')

# ---------- Figure 17 : cycle inversé
f = Fig(220); f.title("Le cycle de production inversé de l'assurance")
f.line(50, 120, W-50, 120, NAVY, 3)
for x, t, s, c in [(110, "Aujourd'hui", "L'assuré paie la prime", NAVY), (W/2, "Pendant le contrat", "L'assureur place les primes et constitue des provisions", DARK), (W-110, "Plus tard", "Le sinistre survient et l'assureur indemnise", GOLD)]:
    f.circle(x, 120, 10, fill=c)
    f.text(x, 92, t, 12, NAVY, bold=True, font=HF)
    f.box(x-95, 140, 190, 52, s, fill=WHITE, color=DARK, stroke=c, size=11, rx=12)
f.text(W/2, 58, "Le prix est fixé avant de connaître le coût réel : d'où le rôle central de l'actuariat.", 11, DARK, italic=True)
f.save('fig17')

# ---------- Figure 18 : réassurance
f = Fig(300); f.title("Deux grandes formes de réassurance")
f.text(170, 54, "Proportionnelle (quote-part 40 %)", 12, NAVY, bold=True, font=HF)
f.text(510, 54, "Non proportionnelle (excédent de sinistre)", 12, NAVY, bold=True, font=HF)
for k, (lab, y, h) in enumerate([("Sinistre 100", 70, 200)]):
    f.box(70, 70, 200, 120, "Assureur : 60 % des primes et des sinistres", fill=NAVY, size=11.5)
    f.box(70, 194, 200, 80, "Réassureur : 40 %", fill=GOLD, color=NAVY, size=11.5, bold=True)
f.box(410, 70, 200, 70, "Au-delà de la portée : à nouveau l'assureur", fill=DARK, size=10.5)
f.box(410, 144, 200, 70, "Réassureur : part du sinistre au-dessus de la priorité", fill=GOLD, color=NAVY, size=10.5, bold=True)
f.box(410, 218, 200, 56, "Priorité : à la charge de l'assureur", fill=NAVY, size=10.5)
f.save('fig18')

# ---------- Figure 19 : diversification
f = Fig(300); f.title("La diversification réduit le risque spécifique, pas le risque de marché")
ox, oy, gw, gh = 80, 250, 540, 190
X = lambda n: ox + (n-1)/29*gw
Y = lambda s: oy - s/40*gh
f.line(ox, oy, ox+gw, oy, DARK, 1.2); f.line(ox, oy, ox, oy-gh, DARK, 1.2)
sig = lambda n: math.sqrt(12**2 + (35**2 - 12**2)/n)
f.path("M" + " L".join(f"{X(n):.1f},{Y(sig(n)):.1f}" for n in range(1, 31)), NAVY, 2.8)
f.path(f"M{X(1)},{Y(12)} L{X(30)},{Y(12)}", GOLD, 2, dash='6,4')
f.text(X(20), Y(12)+16, "Risque de marché (non diversifiable)", 10.5, '#8A6D1F', bold=True)
f.text(X(8), Y(25), "Risque total du portefeuille", 10.5, NAVY, bold=True, anchor='start')
f.text(X(15), oy+18, "Nombre de titres en portefeuille", 10, DARK, italic=True)
f.text(ox-10, oy-gh/2, "Risque", 10, DARK, italic=True, anchor='end')
f.save('fig19')

# ---------- Figure 20 : prix obligation
f = Fig(300); f.title("Prix d'une obligation (nominal 1 000, coupon 6 %, 3 ans)")
price = lambda r: sum(60/(1+r)**t for t in (1, 2, 3)) + 1000/(1+r)**3
ox, oy, gw, gh = 90, 250, 520, 190
X = lambda r: ox + (r-0.02)/0.10*gw
Y = lambda p: oy - (p-850)/300*gh
f.line(ox, oy, ox+gw, oy, DARK, 1.2); f.line(ox, oy, ox, oy-gh, DARK, 1.2)
for r in range(2, 13, 2): f.text(X(r/100), oy+14, f"{r} %", 9.5)
for p in (900, 1000, 1100): f.text(ox-8, Y(p), str(p).replace('1100', '1 100').replace('1000', '1 000'), 9.5, anchor='end')
f.path("M" + " L".join(f"{X(r/1000):.1f},{Y(price(r/1000)):.1f}" for r in range(20, 121, 2)), NAVY, 2.8)
for r, lab in [(0.04, "1 055,50"), (0.06, "1 000,00"), (0.08, "948,46")]:
    f.circle(X(r), Y(price(r)), 5.5, fill=GOLD)
    f.text(X(r)+12, Y(price(r))-12, lab, 10.5, NAVY, bold=True, anchor='start')
f.text(W/2+40, oy+30, "Taux du marché", 10, DARK, italic=True)
f.save('fig20')

# ---------- Figure 21 : familles de tests
f = Fig(270); f.title("Les familles de tests et ce qu'elles mesurent")
fams = [("Psychotechniques", "Raisonnement"), ("Numériques", "Aisance chiffrée"), ("Techniques", "Connaissances"), ("Études de cas", "Jugement, synthèse"),
        ("Personnalité", "Comportement"), ("Tests de groupe", "Coopération"), ("Langue", "Anglais pro"), ("Mises en situation", "Réactions")]
for i, (t, s) in enumerate(fams):
    x = 24 + (i % 4)*160; y = 50 + (i//4)*104
    c = [NAVY, DARK, GOLD, DARK, NAVY, GOLD, DARK, NAVY][i]; tc = WHITE if c != GOLD else NAVY
    f.box(x, y, 148, 92, '', fill=c, rx=14)
    f.text(x+74, y+34, t, 12, tc, bold=True, font=HF, width=16)
    f.text(x+74, y+66, s, 11, tc)
f.save('fig21')

# ---------- Figure 24 : 7 étapes
f = Fig(250); f.title("Étude de cas : sept étapes, trois tiers du temps")
st = ["Comprendre le problème", "Repérer les informations", "Sélectionner les données", "Calculer", "Identifier les risques", "Recommander", "Défendre"]
w = (W-48-6*10)/7
for i, s in enumerate(st):
    x = 24 + i*(w+10)
    f.box(x, 92, w, 74, '', fill=[NAVY, NAVY, DARK, DARK, GOLD, GOLD, GOLD][i], rx=12)
    f.text(x+w/2, 110, str(i+1), 16, WHITE if i < 4 else NAVY, bold=True, font=HF)
    f.text(x+w/2, 144, s, 10, WHITE if i < 4 else NAVY, width=12)
for k, (a, b, t) in enumerate([(0, 2, "1/3 : lire et comprendre"), (2, 4, "1/3 : analyser et calculer"), (4, 7, "1/3 : conclure et rédiger")]):
    x1 = 24 + a*(w+10); x2 = 24 + b*(w+10) - 10
    f.box(x1, 52, x2-x1, 28, t, fill=WHITE, color=NAVY, stroke=NAVY, size=10.5, rx=14, sw=0.8)
f.box(24, 182, W-48, 46, "Restitution : la recommandation en une phrase, trois arguments chiffrés, les risques et leur maîtrise, la prochaine étape.", fill=LGOLD, color=NAVY, size=11, rx=12, width=110)
f.save('fig24')

# ---------- Figure 25 : qui évalue quoi
f = Fig(260); f.title("Qui évalue quoi au cours du processus")
ev = [("Recruteur RH", "Motivation, cohérence, savoir-être"), ("Expert technique", "Bases du métier, raisonnement"), ("Futur manager", "Fiabilité, autonomie, intégration"), ("Associé ou directeur", "Potentiel, maturité, présence")]
for i, (t, s) in enumerate(ev):
    x = 24 + i*162
    f.circle(x+73, 86, 30, fill=[NAVY, DARK, NAVY, GOLD][i], s=str(i+1), size=16, color=WHITE if i < 3 else NAVY)
    f.box(x, 128, 146, 36, t, fill=DARK, size=11.5, bold=True)
    f.box(x, 172, 146, 56, s, fill=WHITE, color=DARK, stroke=NAVY, size=10.5, sw=0.8)
    if i < 3: f.arrow(x+108, 86, x+200, 86, w=1.6)
f.save('fig25')

# ---------- Figure 26 : STAR
f = Fig(230); f.title("La méthode STAR : où placer l'effort")
star = [("S", "Situation", "Le contexte, en deux phrases", 15), ("T", "Tâche", "Ton rôle, l'objectif", 15), ("A", "Action", "Ce que TU as fait, étape par étape", 45), ("R", "Résultat", "Chiffré, et la leçon tirée", 25)]
x = 24; tot = W-48
for i, (l, t, s, p) in enumerate(star):
    w = tot*p/100 - 6
    c = [DARK, DARK, NAVY, GOLD][i]; tc = WHITE if i < 3 else NAVY
    f.box(x, 50, w, 120, '', fill=c, rx=14)
    f.text(x+w/2, 76, l, 26, GOLD if i < 3 else NAVY, bold=True, font=HF)
    f.text(x+w/2, 108, t, 12, tc, bold=True)
    f.text(x+w/2, 140, s, 10, tc, width=max(10, int(w/6)))
    f.text(x+w/2, 190, f"{p} % du temps", 10.5, NAVY, bold=True)
    x += w + 6
f.save('fig26')

# ---------- Figure 27 : CV ATS
f = Fig(400); f.title("Anatomie d'un CV lisible par les logiciels de recrutement")
f.box(60, 44, 260, 340, '', fill=WHITE, stroke=NAVY, rx=12)
parts = [("Prénom NOM", 20, NAVY, 12), ("Ville · téléphone · courriel · LinkedIn", 14, DARK, 9),
         ("Titre : Auditeur junior", 18, GOLD, 11), ("Profil en 3 lignes", 34, LNAVY, 10), ("Expérience professionnelle", 92, LNAVY, 10),
         ("Formation", 40, LNAVY, 10), ("Compétences et langues", 40, LNAVY, 10), ("Certifications, engagements", 26, LNAVY, 10)]
y = 56
for s, h, c, sz in parts:
    if c in (NAVY, DARK):
        f.text(190, y+h/2, s, sz, c, bold=(c == NAVY))
    else:
        f.box(74, y, 232, h, s, fill=c, color=NAVY, size=sz, rx=6)
    y += h + 6
notes = [(66, "Coordonnées en texte, pas dans un en-tête image"), (98, "Le titre reprend l'intitulé exact du poste"), (190, "Verbes d'action, chiffres, mots-clés de l'offre"),
         (266, "Intitulés de rubriques standard"), (330, "Format demandé, nom de fichier clair")]
for yy, s in notes:
    f.arrow(440, yy, 316, yy, w=1.4, head=6)
    f.box(444, yy-17, 210, 34, s, fill=NAVY, size=10, rx=10)
f.save('fig27')

# ---------- Figure 28 : assistant IA
f = Fig(230); f.title("Comment fonctionne un assistant d'IA, version simplifiée")
flow_h(f, ["Ton prompt : rôle, contexte, tâche", "Le modèle prédit la suite la plus probable à partir de ses données", "Une réponse fluide, parfois fausse", "Ta vérification dans une source fiable"], 56, h=82, size=11)
f.box(60, 160, W-120, 46, "Règle d'or : aucune donnée confidentielle de clients ou d'employeur dans un outil non autorisé.", fill=LGOLD, color=NAVY, size=11.5, rx=12, bold=True, width=90)
f.save('fig28')

# ---------- Figure 29 : tâches automatisables / compétences augmentées
f = Fig(270); f.title("Ce qui s'automatise, ce qui prend de la valeur")
f.box(24, 46, 300, 36, "Tâches de plus en plus automatisées", fill=DARK, size=12, bold=True)
f.box(356, 46, 300, 36, "Compétences qui prennent de la valeur", fill=GOLD, color=NAVY, size=12, bold=True)
for k, s in enumerate(["Saisie des factures", "Rapprochements simples", "Extraction et mise en forme de données", "Premiers niveaux de réponse client", "Détection d'opérations inhabituelles"]):
    f.box(24, 92 + k*34, 300, 28, s, fill=WHITE, color=DARK, stroke=DARK, size=11, sw=0.8)
for k, s in enumerate(["Jugement professionnel", "Analyse et interprétation", "Communication avec les clients", "Éthique et responsabilité", "Maîtrise critique des outils"]):
    f.box(356, 92 + k*34, 300, 28, s, fill=WHITE, color=NAVY, stroke=GOLD, size=11, sw=1.2)
f.arrow(326, 160, 352, 160)
f.save('fig29')

# ---------- Figure 30 : frise 90 jours
f = Fig(230); f.title("Le programme de 90 jours en trois phases")
ph = [("Fondations", "Semaines 1 à 4", "Projet, bases techniques, CV", 4, NAVY), ("Entraînement intensif", "Semaines 5 à 9", "Tests chronométrés, STAR, pitch", 5, DARK), ("Simulation et candidature", "Semaines 10 à 13", "Simulations, candidatures, jour J", 4, GOLD)]
x = 24; uw = (W-48)/13
for t, s, d, n, c in ph:
    w = n*uw - 6; tc = WHITE if c != GOLD else NAVY
    f.box(x, 50, w, 92, '', fill=c, rx=14)
    f.text(x+w/2, 72, t, 12.5, tc, bold=True, font=HF)
    f.text(x+w/2, 96, s, 11, tc)
    f.text(x+w/2, 120, d, 10.5, tc, width=int(w/5.6))
    x += n*uw
for k in range(13):
    f.circle(24 + k*uw + uw/2 - 3, 168, 11, fill=WHITE, stroke=NAVY, s=str(k+1), color=NAVY, size=10)
f.text(W/2, 204, "Une heure à une heure et demie par jour, une séance longue le samedi", 10.5, DARK, italic=True)
f.save('fig30')

# ---------- Figure 31 : 30-60-90
f = Fig(260); f.title("Les 90 premiers jours en poste")
for i, (t, s, c) in enumerate([("Jours 1 à 30\nComprendre", "Personnes, procédures, outils", NAVY), ("Jours 31 à 60\nContribuer", "Dossiers complets en autonomie", DARK), ("Jours 61 à 90\nApporter de la valeur", "Améliorer, aider, faire le bilan", GOLD)]):
    h = 90 + i*50; x = 40 + i*205; y = 230 - h; tc = WHITE if c != GOLD else NAVY
    f.box(x, y, 190, h, '', fill=c, rx=14)
    t1, t2 = t.split('\n')
    f.text(x+95, y+24, t1, 11, tc)
    f.text(x+95, y+46, t2, 12.5, tc, bold=True, font=HF, width=20)
    f.text(x+95, y+h-26, s, 10.5, tc, width=26)
f.save('fig31')

# ---------- Figure 32 : carte de synthèse
f = Fig(340); f.title("Sept étapes pour ne plus échouer")
f.circle(W/2, 186, 62, fill=GOLD, s="Le candidat préparé", color=NAVY, size=12.5)
parts = ["I. Comprendre les métiers", "II. Maîtriser la technique", "III. Réussir les tests", "IV. Convaincre en entretien", "V. Se distinguer", "VI. Utiliser l'IA avec discernement", "VII. Passer à l'action"]
for i, s in enumerate(parts):
    a = -math.pi/2 + i*2*math.pi/7
    x, y = W/2 + 235*math.cos(a), 186 + 118*math.sin(a)
    f.line(W/2 + 64*math.cos(a), 186 + 64*math.sin(a), x - 70*math.cos(a), y - 18*math.sin(a), GOLD, 1.8)
    f.box(x-82, y-20, 164, 40, s, fill=NAVY if i % 2 == 0 else DARK, size=10.5, bold=True, rx=14)
f.save('fig32')
print('ok')
