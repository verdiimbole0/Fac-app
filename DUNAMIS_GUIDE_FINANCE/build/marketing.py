#!/usr/bin/env python3
"""Visuels marketing du livre DUNAMIS : vignette, bannière, publicités Facebook et TikTok.

Chaque visuel est une page HTML (maquettes 3D des livres en CSS, décor de bureau
lumineux inspiré du modèle fourni) rendue en PNG par Chromium (render_shots.js),
puis enregistrée en JPG de moins de 2 Mo.

Usage : python3 build/marketing.py
Sorties : 03_MARKETING/ (vignette, bannière, page produit) et les deux ZIP publicitaires.
"""
import json
import os
import shutil
import subprocess
import zipfile

from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
TMP = os.path.join(ICI, '_mk')
SORTIE = os.path.join(RACINE, '03_MARKETING')
LIVRE = os.path.join(RACINE, '01_LIVRE_PRINCIPAL')
KIT = os.path.join(RACINE, '02_KIT_DU_CANDIDAT')

ROUGE, ROUGE_F, NOIR = '#C4161C', '#8E1014', '#1B1B1B'
RATIO = 2339 / 1654  # hauteur / largeur d'une page A4
MAX_OCTETS = 2 * 1000 * 1000  # plafond demandé : 2 Mo

TITRE_COURT = 'NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE'

DOCS_KIT = [
    ('03_FICHES_DE_REVISION/Fiches_Revision_Finance', 'fiches'),
    ('05_PACK_ENTRETIEN/Questions_Entretiens_Corriges', 'entretien'),
    ('08_PROGRAMME_90_JOURS/Programme_90_Jours', 'programme'),
    ('07_PROMPTS_IA/Bibliotheque_Prompts_IA', 'prompts'),
    ('09_LEXIQUE_FINANCIER/Lexique_Francais_Anglais', 'lexique'),
    ('06_PERSONAL_BRANDING/Guide_Personal_Branding', 'branding'),
    ('04_EXCEL_FINANCE/Manuel_Utilisation_Excel', 'excel'),
]


# ---------------------------------------------------------------- ressources
def preparer_ressources():
    """Rend couvertures, quatrièmes et premières pages du kit en PNG."""
    os.makedirs(TMP, exist_ok=True)
    for n in (1, 2):
        for nom, pdf in (('recto', 'Couverture_Front_Tome'), ('verso', 'Quatrieme_de_couverture_Tome')):
            subprocess.run(['pdftoppm', '-r', '200', '-png', '-singlefile',
                            os.path.join(LIVRE, f'{pdf}{n}.pdf'), os.path.join(TMP, f'{nom}{n}')], check=True)
    for chemin, nom in DOCS_KIT:
        subprocess.run(['pdftoppm', '-r', '110', '-png', '-f', '1', '-l', '1', '-singlefile',
                        os.path.join(KIT, chemin + '.pdf'), os.path.join(TMP, 'k_' + nom)], check=True)


# ---------------------------------------------------------------- composants
CSS = """
@font-face{font-family:M;src:local('Montserrat')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{overflow:hidden;background:#fff}
body{font-family:'Montserrat',sans-serif;color:%(noir)s;-webkit-font-smoothing:antialiased}
.scene{position:absolute;inset:0;overflow:hidden}
.abs{position:absolute}
/* livre en 3D */
.livre{position:absolute;perspective:2400px}
.b3d{position:relative;transform-style:preserve-3d}
.face{position:absolute;backface-visibility:hidden}
.avant{inset:0;overflow:hidden;border-radius:1px 4px 4px 1px;background:#fff}
.avant img{width:100%%;height:100%%;display:block}
.avant::after{content:'';position:absolute;inset:0;
  background:linear-gradient(90deg,rgba(0,0,0,.28) 0,rgba(0,0,0,.05) 1.6%%,rgba(255,255,255,.35) 2.6%%,rgba(255,255,255,0) 4.5%%),
  linear-gradient(115deg,rgba(255,255,255,0) 35%%,rgba(255,255,255,.16) 48%%,rgba(255,255,255,0) 62%%);}
.dos{top:0;background:linear-gradient(90deg,%(rf)s,%(r)s 45%%,%(rf)s);display:flex;align-items:center;justify-content:center;overflow:hidden}
.dos span{writing-mode:vertical-rl;transform:rotate(180deg);color:#fff;font-weight:800;letter-spacing:.06em;white-space:nowrap}
.dos.droite span{transform:none}
.tranche{top:0;background:repeating-linear-gradient(90deg,#fdfdfb 0,#fdfdfb 1px,#e4e2dc 1px,#e4e2dc 2px);}
.haut{left:0;background:repeating-linear-gradient(0deg,#fdfdfb 0,#fdfdfb 1px,#e2e0da 1px,#e2e0da 2px)}
.ombre{position:absolute;border-radius:50%%;background:rgba(40,30,30,.55);filter:blur(14px)}
/* documents du kit */
.doc{position:absolute;background:#fff;border-radius:3px;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.22),0 1px 3px rgba(0,0,0,.2)}
.doc img{width:100%%;display:block}
.fichier{position:absolute;border-radius:8px;background:#fff;border:2px solid %(r)s;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,.18);font-weight:800;color:%(r)s}
.fichier b{font-size:1em;letter-spacing:.04em}
.fichier i{font-style:normal;color:%(noir)s;font-weight:600;font-size:.52em;text-align:center;line-height:1.15;margin-top:.25em}
.pastille{position:absolute;border-radius:50%%;background:#fff;border:3px solid %(r)s;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;box-shadow:0 8px 22px rgba(0,0,0,.18)}
.pastille b{color:%(r)s;font-weight:900;line-height:1}
.pastille i{font-style:normal;font-weight:800;line-height:1.1;color:%(noir)s}
.bouton{position:absolute;background:%(r)s;color:#fff;font-weight:800;border-radius:999px;display:flex;align-items:center;justify-content:center;letter-spacing:.02em;box-shadow:0 10px 24px rgba(196,22,28,.35)}
.kicker{position:absolute;font-weight:700;letter-spacing:.18em;color:%(r)s;text-transform:uppercase}
.titre{position:absolute;font-weight:800;line-height:1.04;letter-spacing:-.01em;color:%(noir)s}
.titre em{font-style:normal;color:%(r)s}
.txt{position:absolute;font-weight:500;line-height:1.3;color:%(noir)s}
.txt b{font-weight:800}
.liste{position:absolute;list-style:none;font-weight:600;color:%(noir)s}
.liste li{display:flex;align-items:flex-start;gap:.5em;margin-bottom:.42em;line-height:1.22}
.liste li::before{content:'';flex:0 0 auto;width:.95em;height:.95em;margin-top:.12em;border-radius:50%%;
  background:%(r)s url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><path d='M5 10.5l3.2 3.2L15 7' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/></svg>") center/80%% no-repeat}
.liste.croix li::before{background:#fff url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><path d='M6 6l8 8M14 6l-8 8' fill='none' stroke='%%23C4161C' stroke-width='2.6' stroke-linecap='round'/></svg>") center/80%% no-repeat;border:2px solid %(r)s}
.bande{position:absolute;left:0;right:0;background:%(rf)s;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;letter-spacing:.16em}
.carte{position:absolute;background:rgba(255,255,255,.93);border-radius:22px;box-shadow:0 14px 40px rgba(60,20,20,.13)}
.filet{position:absolute;height:4px;background:%(r)s;border-radius:2px}
""" % {'r': ROUGE, 'rf': ROUGE_F, 'noir': NOIR}


def feuillage(x, y, s, flou, miroir=False, teinte=0):
    """Plante en pot floutée (arrière-plan), dessinée en SVG."""
    verts = ['#5E8B4E', '#7FA968', '#4B7440', '#93BC7C', '#6A9858']
    verts = verts[teinte:] + verts[:teinte]
    feuilles = []
    angles = [-68, -48, -30, -14, 0, 14, 30, 48, 66, -82, 80, -38, 38, -6, 22]
    longs = [150, 175, 190, 200, 205, 198, 185, 170, 150, 120, 118, 140, 140, 160, 165]
    for i, (a, l) in enumerate(zip(angles, longs)):
        c = verts[i % len(verts)]
        feuilles.append(
            f'<g transform="translate(130 250) rotate({a})"><path d="M0 0 C {l*0.18} -{l*0.38} {l*0.12} -{l*0.8} 0 -{l} '
            f'C -{l*0.12} -{l*0.8} -{l*0.18} -{l*0.38} 0 0Z" fill="{c}"/></g>')
    pot = ('<path d="M78 245 L182 245 L170 330 Q168 340 158 340 L102 340 Q92 340 90 330Z" fill="#F3F2EF"/>'
           '<path d="M78 245 L182 245 L180 258 L80 258Z" fill="#E2E0DB"/>')
    tr = f'translate({x} {y}) scale({-s if miroir else s} {s})'
    return (f'<svg class="abs" style="left:0;top:0;overflow:visible;filter:blur({flou}px)" width="1" height="1">'
            f'<g transform="{tr}">{"".join(feuilles)}{pot}</g></svg>')


def decor(w, h, horizon=0.62, plantes=True, intensite=0.85):
    """Mur clair, lumière de fenêtre, plantes floues, plateau de bureau blanc."""
    hz = int(h * horizon)
    out = [f'<div class="scene" style="background:radial-gradient(120% 90% at 50% 30%,#FFFFFF 0,#F4F4F2 45%,#E7E8E5 100%)"></div>']
    # lumière de fenêtre floue
    out.append(f'<div class="abs" style="left:{int(w*0.58)}px;top:{int(h*0.02)}px;width:{int(w*0.36)}px;height:{int(hz*0.8)}px;'
               f'background:linear-gradient(90deg,rgba(255,255,255,.0),rgba(255,255,255,.95) 30%,rgba(255,255,255,.95) 70%,rgba(255,255,255,0));filter:blur(18px)"></div>')
    # meuble flou au fond
    out.append(f'<div class="abs" style="left:{int(w*0.70)}px;top:{int(hz*0.70)}px;width:{int(w*0.34)}px;height:{int(hz*0.32)}px;'
               f'background:#E9E3DA;border-radius:6px;filter:blur(10px);opacity:.75"></div>')
    if plantes:
        hp = h * 0.50 * intensite  # hauteur d'une plante
        sc = hp / 300
        out.append(feuillage(-0.07 * w, hz + 0.015 * h - 340 * sc, sc, max(7, w * 0.016)))
        out.append(feuillage(1.07 * w, hz + 0.015 * h - 340 * sc * 0.85, sc * 0.85, max(8, w * 0.018), miroir=True, teinte=2))
    # plateau de bureau
    out.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;'
               f'background:linear-gradient(180deg,#DCDDDA 0,#F2F2F0 3%,#FAFAF9 40%,#EFEFED 100%)"></div>')
    out.append(f'<div class="abs" style="left:0;right:0;top:{hz-6}px;height:12px;background:rgba(255,255,255,.7);filter:blur(5px)"></div>')
    return '\n'.join(out)


def livre(img, x, y, w, ry=24, rx=3, rz=0, dos='gauche', epaisseur=None, tome=1, ombre=True, z=1, sol=True, clair=False):
    """Livre debout en 3D. dos='gauche' montre le dos (couverture), 'droite' (quatrième)."""
    h = w * RATIO
    d = epaisseur or max(10, w * 0.075)
    fs = d * 0.40
    lib = f'{TITRE_COURT} · TOME {tome}'
    st = (f'background:linear-gradient(180deg,#FFFFFF 0,#F6EEED 86%,#A31218 86%,#8E1014 100%);' if clair else '')
    sc = f'color:{ROUGE};' if clair else ''
    if dos == 'gauche':
        cote = (f'<div class="face dos" style="{st}width:{d}px;height:{h}px;left:{(w-d)/2}px;transform:rotateY(-90deg) translateZ({w/2}px)">'
                f'<span style="{sc}font-size:{fs}px">{lib}</span></div>')
        autre = (f'<div class="face tranche" style="width:{d}px;height:{h}px;left:{(w-d)/2}px;transform:rotateY(90deg) translateZ({w/2}px)"></div>')
    else:
        cote = (f'<div class="face dos droite" style="{st}width:{d}px;height:{h}px;left:{(w-d)/2}px;transform:rotateY(90deg) translateZ({w/2}px)">'
                f'<span style="{sc}font-size:{fs}px">{lib}</span></div>')
        autre = (f'<div class="face tranche" style="width:{d}px;height:{h}px;left:{(w-d)/2}px;transform:rotateY(-90deg) translateZ({w/2}px)"></div>')
    haut = f'<div class="face haut" style="width:{w}px;height:{d}px;top:{(h-d)/2}px;transform:rotateX(90deg) translateZ({h/2}px)"></div>'
    face = f'<div class="face avant" style="transform:translateZ({d/2}px)"><img src="{img}"/></div>'
    sh = ''
    if ombre:
        sens = 1 if dos == 'gauche' else -1
        sh = (f'<div class="ombre" style="left:{x + w*0.02 + sens*w*0.06}px;top:{y + h - h*0.03}px;width:{w*1.02}px;height:{h*0.07}px;z-index:{z-1}"></div>'
              f'<div class="ombre" style="left:{x + w*0.08}px;top:{y + h - h*0.012}px;width:{w*0.9}px;height:{h*0.025}px;background:rgba(20,10,10,.7);filter:blur(5px);z-index:{z-1}"></div>')
    return (sh + f'<div class="livre" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;z-index:{z}">'
            f'<div class="b3d" style="width:{w}px;height:{h}px;transform:rotateZ({rz}deg) rotateY({ry}deg) rotateX({rx}deg)">'
            f'{face}{cote}{autre}{haut}</div></div>')


def kit(x, y, w, z=5, angle=-4, docs=None, legende=True):
    """Dossier rouge du Kit du candidat avec documents en éventail."""
    h = w * 0.74
    docs = docs or ['entretien', 'fiches', 'programme', 'prompts', 'excel']
    out = [f'<div class="abs" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;z-index:{z};transform:rotate({angle}deg)">']
    out.append(f'<div class="ombre" style="left:{w*0.04}px;top:{h*0.9}px;width:{w*0.95}px;height:{h*0.14}px"></div>')
    out.append(f'<div class="abs" style="left:0;top:{h*0.12}px;width:{w}px;height:{h*0.88}px;background:linear-gradient(180deg,{ROUGE_F},#6E0C10);border-radius:{w*0.025}px"></div>')
    out.append(f'<div class="abs" style="left:{w*0.06}px;top:{h*0.04}px;width:{w*0.32}px;height:{h*0.12}px;background:{ROUGE_F};border-radius:{w*0.02}px {w*0.02}px 0 0"></div>')
    n = len(docs)
    dw = w * 0.28
    for i, nom in enumerate(docs):
        t = i - (n - 1) / 2
        out.append(f'<div class="doc" style="left:{w*0.5 - dw/2 + t*w*0.172}px;top:{-h*0.30 + abs(t)*h*0.05}px;width:{dw}px;'
                   f'transform:rotate({t*7}deg);z-index:{n-i}"><img src="k_{nom}.png"/></div>')
    out.append(f'<div class="abs" style="z-index:20;left:0;top:{h*0.34}px;width:{w}px;height:{h*0.66}px;'
               f'background:linear-gradient(180deg,#D7262C,{ROUGE} 55%,#A81318);border-radius:{w*0.025}px;'
               f'box-shadow:0 -6px 16px rgba(0,0,0,.18) inset 0 1px 0 rgba(255,255,255,.25);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">'
               + (f'<div style="font-size:{w*0.042}px;font-weight:700;letter-spacing:.2em;opacity:.9">BONUS OFFERT</div>'
                  f'<div style="font-size:{w*0.098}px;font-weight:900;letter-spacing:.01em;line-height:1.02">KIT DU CANDIDAT</div>'
                  f'<div style="margin-top:{w*0.02}px;font-size:{w*0.045}px;font-weight:700;background:#fff;color:{ROUGE};padding:{w*0.012}px {w*0.04}px;border-radius:999px">9 BONUS · PDF · EXCEL · WORD</div>'
                  if legende else '') + '</div>')
    out.append('</div>')
    return '\n'.join(out)


def fichier(x, y, s, ext, texte, z=6, angle=0):
    return (f'<div class="fichier" style="left:{x}px;top:{y}px;width:{s}px;height:{s*1.12}px;font-size:{s*0.24}px;z-index:{z};transform:rotate({angle}deg)">'
            f'<b>{ext}</b><i>{texte}</i></div>')


def pastille(x, y, d, gros, petit, z=8):
    return (f'<div class="pastille" style="left:{x}px;top:{y}px;width:{d}px;height:{d}px;z-index:{z}">'
            f'<b style="font-size:{d*0.30}px">{gros}</b><i style="font-size:{d*0.105}px;margin-top:{d*0.03}px">{petit}</i></div>')


def page(w, h, corps):
    return (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><style>{CSS}</style>'
            f'<style>body{{width:{w}px;height:{h}px}}</style></head><body>{corps}</body></html>')


# ---------------------------------------------------------------- rendu
def rendre(travaux):
    """travaux : liste de (nom, w, h, html, echelle, dossier_sortie, format)."""
    jobs = []
    for nom, w, h, html, ech, _, _ in travaux:
        chemin = os.path.join(TMP, nom + '.html')
        with open(chemin, 'w', encoding='utf-8') as f:
            f.write(html)
        jobs.append({'html': chemin, 'png': os.path.join(TMP, nom + '.png'), 'w': w, 'h': h, 'scale': ech})
    jf = os.path.join(TMP, 'jobs.json')
    with open(jf, 'w') as f:
        json.dump(jobs, f)
    subprocess.run(['node', os.path.join(ICI, 'render_shots.js'), jf], check=True, cwd=ICI)
    sorties = []
    for nom, w, h, html, ech, dossier, fmt in travaux:
        im = Image.open(os.path.join(TMP, nom + '.png')).convert('RGB')
        os.makedirs(dossier, exist_ok=True)
        dest = os.path.join(dossier, nom + '.' + fmt)
        if fmt == 'png':
            im.save(dest, optimize=True)
            if os.path.getsize(dest) > MAX_OCTETS:
                os.remove(dest)
                fmt, dest = 'jpg', os.path.join(dossier, nom + '.jpg')
        if fmt == 'jpg':
            for q in (92, 90, 88, 85, 82, 78):
                im.save(dest, quality=q, optimize=True, progressive=True, subsampling=0 if q >= 88 else 2)
                if os.path.getsize(dest) <= MAX_OCTETS:
                    break
        sorties.append(dest)
    return sorties


# ---------------------------------------------------------------- visuels
def vignette():
    """Carré : les deux tomes (recto devant, verso derrière) et le kit."""
    W = H = 800
    c = [decor(W, H, horizon=0.60)]
    c.append(f'<div class="kicker" style="left:0;right:0;top:26px;text-align:center;font-size:13px">Collection DUNAMIS · Le guide du candidat en finance</div>')
    c.append(f'<div class="titre" style="left:0;right:0;top:48px;text-align:center;font-size:31px">2 tomes <em>+</em> le Kit du candidat</div>')
    # tome 1 : verso derrière (relevé), recto devant
    c.append(livre('verso1.png', 22, 120, 205, ry=-16, rz=-3, dos='droite', tome=1, z=2))
    c.append(livre('recto1.png', 118, 198, 236, ry=20, tome=1, z=3))
    # tome 2
    c.append(livre('verso2.png', 452, 120, 205, ry=-16, rz=3, dos='droite', tome=2, z=2))
    c.append(livre('recto2.png', 548, 198, 236, ry=20, tome=2, z=3))
    c.append(kit(252, 545, 300, z=6, angle=-2))
    c.append(fichier(40, 636, 76, 'XLSX', '11<br/>classeurs', z=7, angle=-6))
    c.append(fichier(126, 660, 76, 'DOCX', '8 CV<br/>ATS', z=7, angle=4))
    c.append(fichier(598, 660, 76, 'PDF', '250<br/>questions', z=7, angle=-4))
    c.append(fichier(684, 636, 76, 'PDF', '12<br/>fiches', z=7, angle=6))
    return ('Vignette_Produit_1600x1600', W, H, page(W, H, '\n'.join(c)), 2)




def groupe(x0, y0, s, avec_kit=True, fichiers=False, z0=2):
    """Pack complet (versos derrière, rectos devant, kit), à l'échelle s.
    Encombrement à s=1 : 770 x 650 px, origine au coin haut gauche."""
    X = lambda v: x0 + (v - 20) * s
    Y = lambda v: y0 + (v - 120) * s
    c = [livre('verso1.png', X(22), Y(120), 205 * s, ry=-16, rz=-3, dos='droite', tome=1, z=z0),
         livre('recto1.png', X(118), Y(198), 236 * s, ry=20, tome=1, z=z0 + 1),
         livre('verso2.png', X(452), Y(120), 205 * s, ry=-16, rz=3, dos='droite', tome=2, z=z0),
         livre('recto2.png', X(548), Y(198), 236 * s, ry=20, tome=2, z=z0 + 1)]
    if avec_kit:
        c.append(kit(X(252), Y(545), 300 * s, z=z0 + 4, angle=-2))
    if fichiers:
        c.append(fichier(X(40), Y(636), 76 * s, 'XLSX', '11<br/>classeurs', z=z0 + 5, angle=-6))
        c.append(fichier(X(126), Y(660), 76 * s, 'DOCX', '8 CV<br/>ATS', z=z0 + 5, angle=4))
        c.append(fichier(X(598), Y(660), 76 * s, 'PDF', '250<br/>questions', z=z0 + 5, angle=-4))
        c.append(fichier(X(684), Y(636), 76 * s, 'PDF', '12<br/>fiches', z=z0 + 5, angle=6))
    return '\n'.join(c)


def tome_seul(n, x, y, w, z0=2):
    """Un tome : verso relevé derrière, recto devant."""
    return (livre(f'verso{n}.png', x, y, w * 0.87, ry=-16, rz=-3, dos='droite', tome=n, z=z0)
            + livre(f'recto{n}.png', x + w * 0.41, y + w * 0.33, w, ry=20, tome=n, z=z0 + 1))


def liste(x, y, w, fs, items, croix=False, z=9):
    cl = 'liste croix' if croix else 'liste'
    return (f'<ul class="{cl}" style="left:{x}px;top:{y}px;width:{w}px;font-size:{fs}px;z-index:{z}">'
            + ''.join(f'<li><span>{i}</span></li>' for i in items) + '</ul>')


def banniere():
    W, H = 1053, 390
    c = [decor(W, H, horizon=0.66, intensite=1.6)]
    c.append(f'<div class="carte" style="left:22px;top:22px;width:520px;height:346px;z-index:3"></div>')
    c.append(f'<div class="kicker" style="left:50px;top:44px;font-size:11.5px;z-index:4">Collection DUNAMIS · Métiers de la finance</div>')
    c.append(f'<div class="titre" style="left:48px;top:66px;width:480px;font-size:37px;z-index:4">Ne sois plus <em>jamais</em><br/>le candidat qui <em>échoue</em></div>')
    c.append(f'<div class="filet" style="left:50px;top:156px;width:70px;z-index:4"></div>')
    c.append(f'<div class="txt" style="left:50px;top:170px;width:470px;font-size:15.5px;z-index:4">Tests, entretiens, calculs : la méthode complète pour décrocher ton premier poste en finance.</div>')
    c.append(liste(50, 222, 470, 13.5, ['<b>Tome 1</b> · comprendre les métiers, les tests et les entretiens',
                                        '<b>Tome 2</b> · 95 exercices et plus de 130 questions de tests corrigés',
                                        '<b>Kit du candidat</b> · 9 bonus : CV, Excel, fiches, entretiens'], z=4))
    c.append(f'<div class="bouton" style="left:50px;top:318px;width:250px;height:36px;font-size:13.5px;z-index:4">Je prépare ma réussite</div>')
    c.append(f'<div class="txt" style="left:314px;top:322px;width:220px;font-size:11.5px;font-weight:700;color:{ROUGE};z-index:4">Le pack complet : 2 tomes + kit</div>')
    c.append(groupe(585, 14, 0.56))
    return ('Banniere_Boutique_2106x780', W, H, page(W, H, '\n'.join(c)), 2)


# ---------------------------------------------------------------- Facebook
def fb_fil_methode():
    W, H = 720, 900
    c = [decor(W, H, horizon=0.66)]
    c.append(f'<div class="kicker" style="left:46px;top:46px;font-size:14px">Diplômé en finance ?</div>')
    c.append(f'<div class="titre" style="left:44px;top:70px;width:640px;font-size:50px">Tu as le diplôme.<br/><em>Il te manque<br/>la méthode.</em></div>')
    c.append(f'<div class="filet" style="left:46px;top:240px;width:80px"></div>')
    c.append(f'<div class="txt" style="left:46px;top:258px;width:600px;font-size:20px">Tests, entretiens, calculs : prépare-toi comme un professionnel <b>avant même de le devenir.</b></div>')
    c.append(groupe(60, 332, 0.78, fichiers=True))
    c.append(f'<div class="bande" style="bottom:0;height:56px;font-size:15px;z-index:12">2 TOMES + KIT DU CANDIDAT · 9 BONUS</div>')
    return ('FB_01_Fil_4x5_Methode_1440x1800', W, H, page(W, H, '\n'.join(c)), 2)


def fb_carre_pack():
    W = H = 720
    c = [decor(W, H, horizon=0.70, plantes=False)]
    c.append(f'<div class="carte" style="left:26px;top:26px;width:668px;height:268px;z-index:3"></div>')
    c.append(f'<div class="kicker" style="left:52px;top:50px;font-size:13px;z-index:4">Le pack complet du candidat en finance</div>')
    c.append(f'<div class="titre" style="left:50px;top:72px;width:620px;font-size:33px;z-index:4">Tout ce qu\'il te faut pour <em>réussir le test</em> et <em>convaincre en entretien</em></div>')
    c.append(liste(52, 160, 300, 15, ['22 chapitres pour tout comprendre', '95 exercices corrigés pas à pas', '+130 questions de tests'], z=4))
    c.append(liste(370, 160, 310, 15, ['250 questions d\'entretien corrigées', '8 CV ATS et 11 classeurs Excel', 'Un programme de 90 jours'], z=4))
    c.append(groupe(116, 296, 0.635, fichiers=True))
    return ('FB_02_Fil_1x1_Pack_Complet_1440x1440', W, H, page(W, H, '\n'.join(c)), 2)


def fb_fil_calculs():
    W, H = 720, 900
    c = [decor(W, H, horizon=0.70)]
    c.append(f'<div class="kicker" style="left:46px;top:46px;font-size:14px">Tome 2 · Calculs et applications pratiques</div>')
    c.append(f'<div class="titre" style="left:44px;top:72px;width:640px;font-size:41px">Le jour du test, personne ne te demande de réciter.<br/><em>On te demande de calculer.</em></div>')
    c.append(f'<div class="filet" style="left:46px;top:216px;width:80px"></div>')
    c.append(liste(46, 238, 280, 16.5, ['une TVA, une marge, un taux de change', 'un tableau d\'amortissement', 'un BFR, une CAF, un ratio', 'des écritures au SYSCOHADA révisé'], croix=False))
    c.append(pastille(60, 470, 150, '95', 'EXERCICES<br/>CORRIGÉS', z=9))
    c.append(pastille(190, 565, 120, '+130', 'QUESTIONS<br/>DE TESTS', z=10))
    c.append(tome_seul(2, 330, 300, 330))
    c.append(f'<div class="bande" style="bottom:0;height:56px;font-size:15px;z-index:12">LES CALCULS NE S\'IMPROVISENT PAS. ILS S\'ENTRAÎNENT.</div>')
    return ('FB_03_Fil_4x5_Calculs_1440x1800', W, H, page(W, H, '\n'.join(c)), 2)


def fb_story():
    # zone sûre Meta 9:16 : 14 % en haut, 35 % en bas, 6 % sur les côtés
    W, H = 720, 1280
    c = [decor(W, H, horizon=0.60)]
    c.append(f'<div class="kicker" style="left:52px;top:196px;font-size:16px">Diplômé, mais recalé ?</div>')
    c.append(f'<div class="titre" style="left:50px;top:224px;width:620px;font-size:56px">Ne sois plus <em>jamais</em><br/>le candidat<br/>qui <em>échoue</em>.</div>')
    c.append(f'<div class="filet" style="left:52px;top:418px;width:90px"></div>')
    c.append(f'<div class="txt" style="left:52px;top:436px;width:610px;font-size:22px">2 tomes et un kit de 9 bonus pour réussir <b>les tests, les entretiens et les calculs</b> en finance.</div>')
    c.append(groupe(-2, 540, 0.94))
    return ('FB_04_Story_Reels_9x16_1440x2560', W, H, page(W, H, '\n'.join(c)), 2)


def fb_lien():
    W, H = 1200, 628
    c = [decor(W, H, horizon=0.68, intensite=1.3)]
    c.append(f'<div class="kicker" style="left:56px;top:62px;font-size:14px">Collection DUNAMIS</div>')
    c.append(f'<div class="titre" style="left:54px;top:88px;width:560px;font-size:50px">Ne sois plus <em>jamais</em><br/>le candidat<br/>qui <em>échoue</em></div>')
    c.append(f'<div class="filet" style="left:56px;top:262px;width:80px"></div>')
    c.append(f'<div class="txt" style="left:56px;top:280px;width:520px;font-size:20px">Le guide pratique pour réussir les tests, maîtriser les entretiens et conquérir les opportunités dans les métiers de la finance.</div>')
    c.append(f'<div class="bouton" style="left:56px;top:400px;width:300px;height:50px;font-size:17px">2 tomes + kit de 9 bonus</div>')
    c.append(groupe(560, 52, 0.80))
    return ('FB_05_Lien_1.91x1_2400x1256', W, H, page(W, H, '\n'.join(c)), 2)


def _carte_carrousel(n, kicker, titre, items, visuel, nom):
    W = H = 540
    c = [decor(W, H, horizon=0.74, plantes=False)]
    c.append(f'<div class="kicker" style="left:34px;top:30px;font-size:11px">{kicker}</div>')
    c.append(f'<div class="titre" style="left:32px;top:48px;width:480px;font-size:30px">{titre}</div>')
    c.append(f'<div class="filet" style="left:34px;top:{132 if "<br/>" in titre else 96}px;width:60px"></div>')
    c.append(liste(34, 148 if '<br/>' in titre else 112, 250, 13.5, items))
    c.append(visuel)
    c.append(f'<div class="abs" style="right:22px;top:24px;font-weight:800;font-size:13px;color:{ROUGE};z-index:12">{n}/4</div>')
    return (nom, W, H, page(W, H, '\n'.join(c)), 2)


def fb_carrousel():
    return [
        _carte_carrousel(1, 'Tome 1 · Comprendre et se préparer', 'Comprends ce que<br/>le recruteur <em>attend</em>',
                         ['22 chapitres', 'Métiers, concepts, tests', 'Entretiens FIT et techniques', 'Anglais, CV, LinkedIn, IA', 'Programme de 90 jours'],
                         tome_seul(1, 285, 120, 175), 'FB_06_Carrousel_1_Tome1_1080x1080'),
        _carte_carrousel(2, 'Tome 2 · Calculs et applications', 'Entraîne-toi<br/>sur les <em>vrais calculs</em>',
                         ['15 chapitres 100 % pratiques', '95 exercices corrigés', '+130 questions de tests', 'Études de cas et Excel', '2 examens blancs notés'],
                         tome_seul(2, 285, 120, 175), 'FB_06_Carrousel_2_Tome2_1080x1080'),
        _carte_carrousel(3, 'Bonus offert avec le pack', 'Le <em>Kit du candidat</em> :<br/>9 bonus prêts à l\'emploi',
                         ['8 modèles de CV ATS', '12 fiches de révision', '11 classeurs Excel', '250 questions d\'entretien', '32 prompts IA, lexique FR/EN'],
                         kit(290, 250, 225, z=6, angle=-3), 'FB_06_Carrousel_3_Kit_1080x1080'),
        _carte_carrousel(4, 'Le pack complet', 'Le jour J,<br/>sois <em>celui qui est prêt</em>',
                         ['Tome 1 + Tome 2', 'Kit du candidat inclus', 'Ton plan sur 90 jours'],
                         groupe(240, 130, 0.38) + f'<div class="bouton" style="left:34px;top:430px;width:220px;height:42px;font-size:14px;z-index:12">Je choisis le pack</div>',
                         'FB_06_Carrousel_4_Pack_1080x1080'),
    ]


# ---------------------------------------------------------------- TikTok
# zone sûre TikTok 1080 x 1920 : 240 px en haut, 660 px en bas, 120 px sur les côtés
# (soit, en pixels CSS à l'échelle 2 : 120 en haut, 330 en bas, 60 sur les côtés)
TT_W, TT_H = 540, 960


def tt_pov():
    c = [decor(TT_W, TT_H, horizon=0.62)]
    c.append(f'<div class="kicker" style="left:62px;top:132px;font-size:13px">POV</div>')
    c.append(f'<div class="titre" style="left:60px;top:154px;width:420px;font-size:36px">Tu as le diplôme.<br/>Tu as la théorie.<br/><em>Et tu rates encore les tests.</em></div>')
    c.append(f'<div class="filet" style="left:62px;top:322px;width:60px"></div>')
    c.append(f'<div class="txt" style="left:62px;top:336px;width:400px;font-size:16px">Ce n\'est pas toi le problème. <b>C\'est la méthode.</b></div>')
    c.append(groupe(20, 400, 0.65))
    return ('TT_01_POV_Diplome_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2)


def tt_calcul():
    c = [decor(TT_W, TT_H, horizon=0.64)]
    c.append(f'<div class="kicker" style="left:62px;top:132px;font-size:13px">Test de recrutement</div>')
    c.append(f'<div class="titre" style="left:60px;top:154px;width:420px;font-size:33px">Le recruteur te tend une feuille et un chronomètre.<br/><em>Tu es prêt ?</em></div>')
    c.append(liste(62, 318, 190, 14.5, ['Calcule ce BFR', 'Construis ce tableau d\'amortissement', 'Passe cette écriture', 'Ce crédit est-il accordable ?']))
    c.append(tome_seul(2, 268, 352, 190))
    return ('TT_02_Chronometre_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2)


def tt_kit():
    c = [decor(TT_W, TT_H, horizon=0.66)]
    c.append(f'<div class="kicker" style="left:62px;top:132px;font-size:13px">Bonus offert avec le pack</div>')
    c.append(f'<div class="titre" style="left:60px;top:154px;width:420px;font-size:36px">Ce qu\'il y a dans le <em>Kit du candidat</em></div>')
    c.append(liste(62, 252, 420, 15, ['8 modèles de CV compatibles ATS', '250 questions d\'entretien corrigées', '11 classeurs Excel avec formules', '12 fiches, 32 prompts IA, lexique FR/EN', 'Un programme de préparation de 90 jours']))
    c.append(kit(150, 520, 270, z=6, angle=-3))
    c.append(fichier(66, 470, 70, 'XLSX', '11<br/>classeurs', z=7, angle=-8))
    c.append(fichier(408, 466, 70, 'DOCX', '8 CV<br/>ATS', z=7, angle=7))
    return ('TT_03_Kit_du_Candidat_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2)


ERREURS = [  # tome 1, chapitre 16
    ('Arriver sans connaître l\'entreprise', 'Il postule partout, sa motivation est faible', 'Connaître trois faits précis sur elle'),
    ('Ne pas comprendre le poste', 'Il sera déçu et partira vite', 'Savoir décrire une journée type'),
    ('Répondre de façon trop vague', 'Il n\'a rien de concret à montrer', 'Méthode STAR, chiffres, exemples vérifiables'),
    ('Mentir sur ses compétences', 'Il n\'est pas fiable (et c\'est souvent définitif)', 'Dire ce que tu sais faire, avec ou sans aide'),
    ('Critiquer ses anciens employeurs', 'Il nous critiquera aussi', 'Parler des faits et de ce que tu as appris'),
    ('Se montrer arrogant', 'Il sera difficile à encadrer', 'Assurance sur les faits, humilité sur le reste'),
    ('Ne pas savoir expliquer son CV', 'Il a exagéré ou ne se souvient pas', 'Détailler chaque ligne pendant deux minutes'),
    ('Réciter des réponses par cœur', 'Ce n\'est pas lui qui parle', 'Préparer des idées et des exemples, pas des phrases'),
    ('Ne pas savoir parler de ses échecs', 'Il manque de recul', 'Un échec réel, assumé, avec une leçon'),
    ('Ne poser aucune question', 'Le poste ne l\'intéresse pas vraiment', 'Trois questions : poste, équipe, formation'),
    ('Négliger sa présentation', 'Il ne sera pas présentable chez un client', 'Tenue sobre, ponctualité, téléphone éteint'),
    ('Mal gérer la question du salaire', 'Il est irréaliste, ou il se sous-estime', 'Une fourchette fondée sur une recherche'),
]


def tt_carrousel():
    sorties = []
    # diapositive 1 : accroche
    c = [decor(TT_W, TT_H, horizon=0.64)]
    c.append(f'<div class="kicker" style="left:62px;top:136px;font-size:13px">Entretien en finance</div>')
    c.append(f'<div class="titre" style="left:60px;top:158px;width:420px;font-size:44px"><em>12 erreurs</em> qui font échouer un bon candidat</div>')
    c.append(f'<div class="filet" style="left:62px;top:322px;width:60px"></div>')
    c.append(f'<div class="txt" style="left:62px;top:338px;width:400px;font-size:17px">La n°4 est souvent <b>définitive</b>. Fais défiler et compte combien tu en commets.</div>')
    c.append(tome_seul(1, 150, 430, 190))
    sorties.append(('TT_04_Carrousel_1_Accroche_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2))
    # diapositives 2 à 5 : trois erreurs chacune
    for k in range(4):
        c = [decor(TT_W, TT_H, horizon=0.80, plantes=False)]
        c.append(f'<div class="kicker" style="left:62px;top:128px;font-size:12px">12 erreurs · {3*k+1} à {3*k+3}</div>')
        y = 152
        for i in range(3):
            num = 3 * k + i + 1
            err, pense, corr = ERREURS[num - 1]
            c.append(f'<div class="carte" style="left:52px;top:{y}px;width:436px;height:150px;border-radius:18px"></div>')
            c.append(f'<div class="abs" style="left:66px;top:{y+14}px;width:46px;height:46px;border-radius:50%;background:{ROUGE};color:#fff;font-weight:900;font-size:22px;display:flex;align-items:center;justify-content:center;z-index:3">{num}</div>')
            c.append(f'<div class="titre" style="left:124px;top:{y+16}px;width:350px;font-size:19px;z-index:3">{err}</div>')
            c.append(f'<div class="txt" style="left:124px;top:{y+66}px;width:350px;font-size:13.5px;font-style:italic;color:#5A5A5A;z-index:3">Le recruteur pense : « {pense} »</div>')
            c.append(f'<div class="txt" style="left:124px;top:{y+106}px;width:350px;font-size:14px;z-index:3"><b style="color:{ROUGE}">À faire :</b> {corr}</div>')
            y += 160
        sorties.append((f'TT_04_Carrousel_{k+2}_Erreurs_{3*k+1}_a_{3*k+3}_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2))
    # diapositive 6 : appel à l'action
    c = [decor(TT_W, TT_H, horizon=0.62)]
    c.append(f'<div class="kicker" style="left:62px;top:136px;font-size:13px">Combien en as-tu cochées ?</div>')
    c.append(f'<div class="titre" style="left:60px;top:158px;width:420px;font-size:34px">Chacune se corrige.<br/><em>La méthode complète est dans le pack.</em></div>')
    c.append(f'<div class="txt" style="left:62px;top:316px;width:410px;font-size:16px">2 tomes + le Kit du candidat (9 bonus). <b>Lien dans la bio.</b></div>')
    c.append(groupe(20, 390, 0.65))
    sorties.append(('TT_04_Carrousel_6_Appel_1080x1920', TT_W, TT_H, page(TT_W, TT_H, '\n'.join(c)), 2))
    return sorties


# ---------------------------------------------------------------- affiches du modèle
def decor_modele(W, H):
    """Décor du modèle fourni : pièce blanche lumineuse, plantes floues, plateau blanc."""
    hz = int(H * 0.745)
    c = [f'<div class="scene" style="background:linear-gradient(180deg,#FBFBFA 0,#F3F4F2 55%,#ECEDEA 74%)"></div>']
    c.append(f'<div class="abs" style="left:{W*0.62}px;top:{-H*0.04}px;width:{W*0.40}px;height:{H*0.62}px;background:rgba(255,255,255,.95);filter:blur({W*0.05}px)"></div>')
    c.append(f'<div class="abs" style="left:{W*0.06}px;top:{H*0.06}px;width:{W*0.22}px;height:{H*0.34}px;background:rgba(255,255,255,.8);filter:blur({W*0.04}px)"></div>')
    # étagère floue à gauche, avec sa plante
    c.append(f'<div class="abs" style="left:{-W*0.05}px;top:{H*0.505}px;width:{W*0.30}px;height:{H*0.045}px;background:#E4E0DA;border-radius:4px;filter:blur({W*0.008}px)"></div>')
    sc = H * 0.25 / 300
    c.append(feuillage(-W * 0.035, H * 0.51 - 340 * sc, sc, W * 0.011))
    # meuble flou à droite, livres et petite plante
    c.append(f'<div class="abs" style="left:{W*0.80}px;top:{H*0.62}px;width:{W*0.30}px;height:{H*0.14}px;background:#E9E4DC;border-radius:6px;filter:blur({W*0.010}px)"></div>')
    c.append(f'<div class="abs" style="left:{W*0.86}px;top:{H*0.585}px;width:{W*0.16}px;height:{H*0.04}px;background:#D9D2C8;border-radius:3px;filter:blur({W*0.008}px)"></div>')
    sc2 = H * 0.17 / 300
    c.append(feuillage(W * 0.80, H * 0.625 - 340 * sc2, sc2, W * 0.012, teinte=2))
    # plateau de bureau blanc
    c.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;background:linear-gradient(180deg,#E3E3E0 0,#F7F7F6 4%,#FFFFFF 45%,#F1F1EF 100%)"></div>')
    c.append(f'<div class="abs" style="left:0;right:0;top:{hz-5}px;height:10px;background:rgba(255,255,255,.75);filter:blur(4px)"></div>')
    return '\n'.join(c)


def _affiche(nom, livres):
    W, H = 540, 675  # 1080 x 1350 à l'échelle 2, comme le modèle
    return (nom, W, H, page(W, H, decor_modele(W, H) + '\n'.join(livres)), 2)


def affiches_modele():
    w = 380
    x, y = 96, 58
    out = []
    for n in (1, 2):
        out.append(_affiche(f'Affiche_Tome{n}_Couverture_1080x1350',
                            [livre(f'recto{n}.png', x, y, w, ry=20, rx=2, epaisseur=w*0.06, tome=n, clair=True, z=3)]))
        out.append(_affiche(f'Affiche_Tome{n}_Quatrieme_1080x1350',
                            [livre(f'verso{n}.png', 540 - x - w, y, w, ry=-20, rx=2, dos='droite', epaisseur=w*0.06, tome=n, clair=True, z=3)]))
    out.append(_affiche('Affiche_Tomes_1_et_2_1080x1350',
                        [livre('recto2.png', 170, 30, 330, ry=17, rx=2, epaisseur=330*0.05, tome=2, clair=True, z=2),
                         livre('recto1.png', 52, 88, 350, ry=17, rx=2, epaisseur=350*0.05, tome=1, clair=True, z=4)]))
    return out


# ---------------------------------------------------------------- affiches sans plante
def decor_sans_plante(W, H, style):
    """Quatre décors sans aucune plante : studio blanc, bureau, prestige noir, rouge DUNAMIS."""
    c = []
    if style == 'studio':
        hz = H * 0.80
        c.append(f'<div class="scene" style="background:radial-gradient(85% 70% at 50% 38%,#FFFFFF 0,#F2F2F0 60%,#E2E2DF 100%)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;background:linear-gradient(180deg,#E6E6E3 0,#F4F4F2 30%,#ECECEA 100%)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz-8}px;height:16px;background:rgba(255,255,255,.8);filter:blur(6px)"></div>')
    elif style == 'bureau':
        hz = H * 0.745
        c.append(f'<div class="scene" style="background:linear-gradient(180deg,#FBFAF8 0,#F2F1EE 60%,#E9E7E3 74%)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.60}px;top:{-H*0.05}px;width:{W*0.45}px;height:{H*0.66}px;background:rgba(255,255,255,.95);filter:blur({W*0.05}px)"></div>')
        # étagère floue avec classeurs et livres
        c.append(f'<div class="abs" style="left:{-W*0.04}px;top:{H*0.44}px;width:{W*0.30}px;height:{H*0.03}px;background:#DDD6CC;filter:blur({W*0.008}px)"></div>')
        for i, (col, hh) in enumerate([('#B8322F', .15), ('#3A3A3A', .13), ('#D9D4CC', .16), ('#8E1014', .12), ('#EDEAE4', .14)]):
            c.append(f'<div class="abs" style="left:{W*(0.005+i*0.045)}px;top:{H*(0.44-hh)}px;width:{W*0.04}px;height:{H*hh}px;background:{col};border-radius:2px;filter:blur({W*0.009}px);opacity:.75"></div>')
        # plateau, ordinateur, carnets et tasse flous
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;background:linear-gradient(180deg,#E1DFDB 0,#F7F6F4 4%,#FFFFFF 45%,#F0EFEC 100%)"></div>')
        c.append(f'<div class="abs" style="left:{-W*0.06}px;top:{H*0.60}px;width:{W*0.28}px;height:{H*0.16}px;background:linear-gradient(180deg,#5A5D62,#2E3034);border-radius:8px;filter:blur({W*0.007}px);opacity:.85"></div>')
        c.append(f'<div class="abs" style="left:{-W*0.10}px;top:{H*0.755}px;width:{W*0.36}px;height:{H*0.03}px;background:#C9CBCE;border-radius:4px;filter:blur({W*0.006}px)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.83}px;top:{H*0.705}px;width:{W*0.22}px;height:{H*0.045}px;background:linear-gradient(180deg,#4A4E55,#2F3238);border-radius:3px;filter:blur({W*0.006}px);opacity:.8"></div>')
        c.append(f'<div class="abs" style="left:{W*0.85}px;top:{H*0.675}px;width:{W*0.19}px;height:{H*0.035}px;background:#E7E2DA;border-radius:3px;filter:blur({W*0.006}px)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.90}px;top:{H*0.60}px;width:{W*0.07}px;height:{H*0.075}px;background:#FFFFFF;border-radius:0 0 8px 8px;box-shadow:0 0 0 2px #E8E6E2;filter:blur({W*0.005}px)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz-5}px;height:10px;background:rgba(255,255,255,.75);filter:blur(4px)"></div>')
    elif style == 'noir':
        hz = H * 0.80
        c.append(f'<div class="scene" style="background:radial-gradient(70% 55% at 50% 42%,#4A4646 0,#232121 55%,#0E0D0D 100%)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.15}px;top:{H*0.08}px;width:{W*0.70}px;height:{H*0.70}px;border-radius:50%;background:radial-gradient(circle,rgba(196,22,28,.35) 0,rgba(196,22,28,0) 65%);filter:blur(10px)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;background:linear-gradient(180deg,#1E1C1C 0,#151414 100%)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.1}px;right:{W*0.1}px;top:{hz-3}px;height:6px;background:rgba(255,255,255,.10);filter:blur(4px)"></div>')
    elif style == 'rouge':
        hz = H * 0.77
        c.append(f'<div class="scene" style="background:radial-gradient(80% 65% at 50% 35%,#DA2C31 0,{ROUGE} 45%,{ROUGE_F} 100%)"></div>')
        c.append(f'<div class="abs" style="left:{W*0.18}px;top:{H*0.05}px;width:{W*0.64}px;height:{H*0.60}px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28) 0,rgba(255,255,255,0) 65%);filter:blur(8px)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz}px;bottom:0;background:linear-gradient(180deg,#E9E6E4 0,#FBFAF9 25%,#F1EFED 100%)"></div>')
        c.append(f'<div class="abs" style="left:0;right:0;top:{hz-5}px;height:10px;background:rgba(255,255,255,.6);filter:blur(4px)"></div>')
    return '\n'.join(c)


def _reflet(html, style):
    """Reflet du livre sur le sol (studio et noir)."""
    if style not in ('studio', 'noir'):
        return html
    force = '.22' if style == 'studio' else '.16'
    return html.replace('<div class="livre" style="',
                        f'<div class="livre" style="-webkit-box-reflect:below 2px linear-gradient(transparent 76%,rgba(255,255,255,{force}));', )


def affiches_sans_plante():
    W, H = 540, 675
    out = []
    sols = {'studio': 0.80, 'bureau': 0.745, 'noir': 0.80, 'rouge': 0.77}
    for style in ('studio', 'bureau', 'noir', 'rouge'):
        wl = 350
        hl = wl * RATIO
        y = H * sols[style] - hl * 0.86  # le livre repose sur le plateau
        for n in (1, 2):
            l = livre(f'recto{n}.png', (W - wl) / 2 + 12, y, wl, ry=20, rx=2, epaisseur=wl*0.06, tome=n, clair=True, z=3)
            out.append((f'Affiche_{style.capitalize()}_Tome{n}_1080x1350', W, H,
                        page(W, H, decor_sans_plante(W, H, style) + _reflet(l, style)), 2))
        w2 = 300
        y2 = H * sols[style] - w2 * RATIO * 0.86
        duo = (livre('recto2.png', 205, y2 - 40, w2 * 0.95, ry=20, rx=2, epaisseur=w2*0.057, tome=2, clair=True, z=2)
               + livre('recto1.png', 60, y2, w2, ry=20, rx=2, epaisseur=w2*0.06, tome=1, clair=True, z=4))
        out.append((f'Affiche_{style.capitalize()}_Tomes_1_et_2_1080x1350', W, H,
                    page(W, H, decor_sans_plante(W, H, style) + _reflet(duo, style)), 2))
    return out


# ---------------------------------------------------------------- programme
def tous():
    vb = os.path.join(SORTIE, '01_VIGNETTE_ET_BANNIERE')
    fb = os.path.join(TMP, 'facebook')
    tt = os.path.join(TMP, 'tiktok')
    t = [vignette() + (vb, 'jpg'), banniere() + (vb, 'jpg')]
    for v in [fb_fil_methode(), fb_carre_pack(), fb_fil_calculs(), fb_story(), fb_lien()] + fb_carrousel():
        t.append(v + (fb, 'jpg'))
    for v in [tt_pov(), tt_calcul(), tt_kit()] + tt_carrousel():
        t.append(v + (tt, 'jpg'))
    for v in affiches_modele():
        t.append(v + (os.path.join(SORTIE, '03_AFFICHES_MODELE'), 'jpg'))
    for v in affiches_sans_plante():
        t.append(v + (os.path.join(SORTIE, '04_AFFICHES_SANS_PLANTE'), 'jpg'))
    return t


LISEZ = {
    'facebook': (
        'PUBLICITÉS FACEBOOK ET INSTAGRAM · NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE\n'
        'Collection DUNAMIS · Contact : dunamis578@gmail.com\n\n'
        'FB_01 et FB_03 : fil d\'actualité, format 4:5 (1440 x 1800), le format recommandé par Meta.\n'
        'FB_02 : fil d\'actualité, format carré 1:1 (1440 x 1440), valable sur tous les emplacements.\n'
        'FB_04 : Stories et Reels, format 9:16 (1440 x 2560), textes dans la zone sûre.\n'
        'FB_05 : publicité avec lien, format 1,91:1 (2400 x 1256).\n'
        'FB_06 : carrousel de 4 cartes carrées (1080 x 1080), à charger dans l\'ordre 1 à 4.\n\n'
        'Les textes à copier (texte principal, titre, description, bouton) sont dans Textes_Facebook.txt.\n'
        'Spécifications vérifiées en décembre 2026. Chaque image pèse moins de 2 Mo.\n'),
    'tiktok': (
        'PUBLICITÉS TIKTOK · NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE\n'
        'Collection DUNAMIS · Contact : dunamis578@gmail.com\n\n'
        'Toutes les images sont au format 9:16 (1080 x 1920). Les textes restent dans la zone sûre :\n'
        '240 px libres en haut, 660 px en bas, 120 px sur les côtés.\n'
        'TT_01, TT_02, TT_03 : annonces image.\n'
        'TT_04_Carrousel_1 à 6 : carrousel en mode photo, à charger dans l\'ordre.\n\n'
        'Les textes à copier (texte d\'annonce, légende, hashtags, script voix off) sont dans Textes_TikTok.txt.\n'
        'Spécifications vérifiées en décembre 2026. Chaque image pèse moins de 2 Mo.\n'),
}


def empaqueter():
    for res, nom, txt in (('facebook', 'Publicites_Facebook.zip', 'Textes_Facebook.txt'),
                          ('tiktok', 'Publicites_TikTok.zip', 'Textes_TikTok.txt')):
        dossier = os.path.join(TMP, res)
        dest = os.path.join(SORTIE, nom)
        racine = nom[:-4]
        with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr(racine + '/LISEZ-MOI.txt', LISEZ[res])
            z.write(os.path.join(ICI, 'marketing_textes', txt), racine + '/' + txt)
            for f in sorted(os.listdir(dossier)):
                z.write(os.path.join(dossier, f), racine + '/' + f)
        print(os.path.relpath(dest, RACINE), f'{os.path.getsize(dest)/1e6:.2f} Mo')


def page_produit():
    d = os.path.join(SORTIE, '02_PAGE_PRODUIT')
    md = os.path.join(d, 'Page_Produit.md')
    corps = subprocess.run(['pandoc', md, '-t', 'html5', '--wrap=none'], capture_output=True, text=True, check=True).stdout
    corps = corps.replace('<p><strong>[ JE PRÉPARE MA RÉUSSITE : JE CHOISIS LE PACK COMPLET ]</strong></p>',
                          '<p class="cta"><a href="[LIEN DE PAIEMENT]">Je prépare ma réussite : je choisis le pack complet</a></p>')
    corps = corps.replace('<h2 id="ce-que-contient-le-pack">',
                          '<img class="vignette" src="../01_VIGNETTE_ET_BANNIERE/Vignette_Produit_1600x1600.jpg" '
                          'alt="Les deux tomes et le Kit du candidat"/>\n<h2 id="ce-que-contient-le-pack">')
    css = (f'body{{margin:0;background:#F6F4F3;font-family:"Source Sans 3","Segoe UI",Arial,sans-serif;color:{NOIR};font-size:18px;line-height:1.6}}'
           '.page{max-width:820px;margin:0 auto;background:#fff;padding:0 0 48px;box-shadow:0 0 40px rgba(0,0,0,.06)}'
           '.page>*:not(.banniere){margin-left:48px;margin-right:48px}'
           '.banniere{width:100%;display:block}'
           'p,li{text-align:justify}'
           f'h1{{font-family:Montserrat,Arial,sans-serif;font-weight:800;font-size:34px;line-height:1.1;margin-top:36px}}'
           f'h2{{font-family:Montserrat,Arial,sans-serif;font-weight:800;font-size:25px;line-height:1.2;margin-top:44px;padding-top:14px;border-top:4px solid {ROUGE};display:inline-block}}'
           f'h3{{font-family:Montserrat,Arial,sans-serif;font-size:19px;color:{ROUGE}}}'
           f'strong{{color:{NOIR}}}'
           'ul.task-list{list-style:none;padding-left:0}'
           'ul.task-list li{padding:9px 14px;margin-bottom:7px;border:2px solid #EBD2D3;border-radius:10px;background:#FFF8F8;text-align:left}'
           'ul.task-list label{cursor:pointer;display:flex;gap:10px;align-items:flex-start}'
           f'ul.task-list input{{accent-color:{ROUGE};width:18px;height:18px;margin-top:5px;flex:0 0 auto}}'
           'table{border-collapse:separate;border-spacing:0;width:calc(100% - 96px);border:1px solid #E4D7D7;border-radius:12px;overflow:hidden;margin:18px 48px}'
           f'th{{background:{ROUGE};color:#fff;text-align:left;padding:10px 14px}}td{{padding:10px 14px;border-top:1px solid #EEE}}'
           'tr:nth-child(2) td{background:#FFF3F3}'
           '.vignette{width:calc(100% - 96px);border-radius:16px;margin-top:28px}'
           f'.cta{{text-align:center}}.cta a{{display:inline-block;background:{ROUGE};color:#fff;text-decoration:none;font-family:Montserrat,Arial,sans-serif;font-weight:800;padding:16px 30px;border-radius:999px;box-shadow:0 10px 24px rgba(196,22,28,.3)}}'
           'hr{border:0;border-top:1px solid #eee;margin-top:40px}')
    html = ('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>'
            '<title>NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE · Page produit</title>'
            f'<style>{css}</style></head><body><div class="page">'
            '<img class="banniere" src="../01_VIGNETTE_ET_BANNIERE/Banniere_Boutique_2106x780.jpg" alt="Bannière"/>'
            f'{corps}</div></body></html>')
    with open(os.path.join(d, 'Page_Produit.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    texte = open(md, encoding='utf-8').read()
    faq = texte[texte.index('## Questions fréquentes'):texte.index('---\n\n*Ne sois')].replace('## Questions fréquentes', '# 5 questions fréquentes')
    with open(os.path.join(d, 'FAQ.md'), 'w', encoding='utf-8') as f:
        f.write('---\ntitle: "FAQ · NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE"\nlang: fr\n---\n\n' + faq.strip() + '\n')
    ref = os.path.join(ICI, 'ref_dunamis.docx')
    for nom in ('Page_Produit', 'Strategie_Nudge', 'FAQ'):
        subprocess.run(['pandoc', os.path.join(d, nom + '.md'), '-o', os.path.join(d, nom + '.docx'),
                        f'--reference-doc={ref}'], check=True)


if __name__ == '__main__':
    import sys
    for d in ('facebook', 'tiktok'):
        shutil.rmtree(os.path.join(TMP, d), ignore_errors=True)
    preparer_ressources()
    t = tous()
    if len(sys.argv) > 1:
        t = [x for x in t if any(a in x[0] for a in sys.argv[1:])]
    for s in rendre(t):
        im = Image.open(s)
        print(f'{os.path.relpath(s, RACINE)}  {im.size[0]}x{im.size[1]}  {os.path.getsize(s)/1e6:.2f} Mo')
    if len(sys.argv) == 1:
        empaqueter()
        page_produit()
