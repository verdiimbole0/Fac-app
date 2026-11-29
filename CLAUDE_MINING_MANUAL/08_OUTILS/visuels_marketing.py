# -*- coding: utf-8 -*-
"""Visuels de vente de « La Mine augmentée » : vignette carrée et bannière.
Les trois tomes y figurent chacun avec son recto posé sur son verso, accompagnés des classeurs Excel
de travail (aperçus réels des feuilles) et d'une pastille « Offre spéciale décembre, -67 % ».
Sorties : 06_PRODUCTION_FINALE/VISUELS/vignette_carree.(png|jpg) 1800 × 1800 et banniere.(png|jpg) 2106 × 780
(plus une version 702 × 260 de la bannière)."""
import subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
COUV = ROOT / "02_ILLUSTRATIONS" / "COUVERTURES"
PROD = ROOT / "06_PRODUCTION_FINALE"
OUT = PROD / "VISUELS"; OUT.mkdir(exist_ok=True)
FD = "/usr/share/fonts/opentype/ebgaramond/"
F_REG, F_ITA = FD + "EBGaramond12-Regular.otf", FD + "EBGaramond12-Italic.otf"
F_BOLD = str(ROOT / "08_OUTILS" / "polices" / "EBGaramond12-Bold.ttf")
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
CREME, OR_, ROUGE, VERT = (244, 236, 222), (214, 168, 84), (200, 54, 38), (33, 115, 70)

def police(f, t): return ImageFont.truetype(f, t)

# ------------------------------------------------------------------ fonds et texte
def fond(w, h, centre=(46, 41, 37), bord=(14, 13, 12), seed=1):
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w * 0.5) / (w * 0.75)) ** 2 + ((yy - h * 0.42) / (h * 0.75)) ** 2)
    d = np.clip(d, 0, 1)[..., None] ** 1.3
    img = np.array(centre) * (1 - d) + np.array(bord) * d
    img += np.random.default_rng(seed).standard_normal((h, w, 1)) * 2.2
    im = Image.fromarray(np.clip(img, 0, 255).astype("uint8"), "RGB").convert("RGBA")
    # courbes de niveau très discrètes, rappel des couvertures
    lay = Image.new("RGBA", (w, h)); dr = ImageDraw.Draw(lay)
    t = np.linspace(0, 2 * np.pi, 360)
    for cx, cy, s in ((w * 0.08, h * 0.95, 1.0), (w * 0.96, h * 0.05, 0.8)):
        for k in range(1, 16):
            r = 1 + 0.07 * np.sin(2 * t + 1) + 0.03 * np.sin(5 * t)
            pts = list(zip(cx + k * 38 * s * r * np.cos(t), cy + k * 30 * s * r * np.sin(t)))
            dr.line(pts + [pts[0]], fill=(214, 168, 84, 22 if k % 4 else 40), width=2)
    return Image.alpha_composite(im, lay)

def largeur(txt, f, track=0):
    return sum(f.getlength(c) for c in txt) + track * (len(txt) - 1)

def texte(dr, x, y, txt, f, fill, track=0, ancre="m"):
    """Texte centré (ancre m), aligné à gauche (l) ou à droite (r) sur x, centré verticalement sur y."""
    w = largeur(txt, f, track)
    x0 = x - w / 2 if ancre == "m" else (x if ancre == "l" else x - w)
    if not track:
        dr.text((x0, y), txt, font=f, fill=fill, anchor="lm"); return w
    for c in txt:
        dr.text((x0, y), c, font=f, fill=fill, anchor="lm"); x0 += f.getlength(c) + track
    return w

def ombre(calque, rayon=28, decal=(18, 26), opacite=170):
    a = calque.split()[-1]
    sh = Image.new("RGBA", calque.size, (0, 0, 0, 0))
    sh.putalpha(a.point(lambda v: v * opacite // 255))
    sh = sh.filter(ImageFilter.GaussianBlur(rayon))
    base = Image.new("RGBA", (calque.width + abs(decal[0]) + 4 * rayon, calque.height + abs(decal[1]) + 4 * rayon))
    base.alpha_composite(sh, (2 * rayon + decal[0], 2 * rayon + decal[1]))
    base.alpha_composite(calque, (2 * rayon, 2 * rayon))
    return base, 2 * rayon

# ------------------------------------------------------------------ livres
def livre(chemin, largeur_px, recto=True):
    """Couverture mise en volume : dos arrondi ombré côté reliure, tranche de pages, léger reflet."""
    im = Image.open(chemin).convert("RGBA")
    h = round(largeur_px * im.height / im.width)
    im = im.resize((largeur_px, h), Image.LANCZOS)
    ep = max(6, largeur_px // 40)  # épaisseur de la tranche
    cal = Image.new("RGBA", (largeur_px + ep, h + ep), (0, 0, 0, 0))
    dr = ImageDraw.Draw(cal)
    for i in range(ep, 0, -1):   # tranche des pages (bas et côté)
        g = 228 - (ep - i) * 4
        dr.rectangle([i, i, largeur_px + i - 1, h + i - 1], fill=(g, g - 6, g - 16, 255))
    for k in range(0, h, 3):
        dr.line([(largeur_px, k + ep // 2), (largeur_px + ep - 1, k + ep // 2)], fill=(200, 192, 178, 255))
    cal.alpha_composite(im, (0, 0))
    # reliure : bande sombre puis liseré clair, côté gauche du recto (côté droit du verso)
    lay = Image.new("RGBA", cal.size, (0, 0, 0, 0)); d2 = ImageDraw.Draw(lay)
    zone = max(10, largeur_px // 22)
    for i in range(zone):
        a = int(110 * (1 - i / zone) ** 1.6)
        x = i if recto else largeur_px - 1 - i
        d2.line([(x, 0), (x, h - 1)], fill=(0, 0, 0, a))
    xl = zone + 2 if recto else largeur_px - zone - 3
    d2.line([(xl, 0), (xl, h - 1)], fill=(255, 255, 255, 38), width=2)
    # reflet diagonal discret
    ref = Image.new("L", cal.size, 0); d3 = ImageDraw.Draw(ref)
    d3.polygon([(largeur_px * 0.55, 0), (largeur_px * 0.85, 0), (largeur_px * 0.25, h), (-largeur_px * 0.05, h)], fill=16)
    ref = ref.filter(ImageFilter.GaussianBlur(largeur_px // 10))
    blanc = Image.new("RGBA", cal.size, (255, 255, 255, 0)); blanc.putalpha(ref)
    mask = cal.split()[-1]
    lay.alpha_composite(blanc)
    lay.putalpha(Image.fromarray(np.minimum(np.array(lay.split()[-1]), np.array(mask))))
    return Image.alpha_composite(cal, lay)

def paire(t, w_recto, decal=(0.58, 0.11), angle_verso=-3.0, angle_recto=1.5):
    """Recto posé sur son verso : le verso dépasse en haut à gauche, largement lisible."""
    verso = livre(COUV / f"tome{t}_couverture_arriere.png", w_recto, recto=False)
    recto = livre(COUV / f"tome{t}_couverture_avant.png", w_recto, recto=True)
    verso, mv = ombre(verso.rotate(angle_verso, Image.BICUBIC, expand=True), rayon=max(10, w_recto // 22), decal=(10, 16))
    recto, mr = ombre(recto.rotate(angle_recto, Image.BICUBIC, expand=True), rayon=max(12, w_recto // 18), decal=(16, 24), opacite=200)
    dx, dy = int(w_recto * decal[0]), int(w_recto * decal[1])
    W = max(verso.width, recto.width + dx); H = max(verso.height, recto.height + dy)
    c = Image.new("RGBA", (W, H)); c.alpha_composite(verso, (0, 0)); c.alpha_composite(recto, (dx, dy))
    return c

# ------------------------------------------------------------------ classeurs Excel
def apercus_excel():
    """Aperçus des feuilles pré-remplies : carte des opportunités, bibliothèque de prompts, programme de 30 jours."""
    d = Path(tempfile.mkdtemp())
    pages = {1: 2, 2: 2, 3: 4}
    res = {}
    for t, p in pages.items():
        x = PROD / f"LA_MINE_AUGMENTEE_TOME_{t}_Classeur_de_travail.xlsx"
        subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(d), str(x)], capture_output=True, check=True)
        pdf = d / (x.stem + ".pdf")
        subprocess.run(["pdftoppm", "-r", "150", "-png", "-f", str(p), "-l", str(p), str(pdf), str(d / f"t{t}")], check=True)
        im = Image.open(next(d.glob(f"t{t}-*.png"))).convert("RGB")
        a = np.array(im); nb = np.where((a < 245).any(axis=2))
        im = im.crop((nb[1].min() - 6, nb[0].min() - 6, nb[1].max() + 6, nb[0].max() + 6))
        res[t] = im.crop((0, 0, im.width, int(im.width * 0.52)))
    return res

def carte_excel(apercu, t, w):
    """Fenêtre de tableur stylisée : barre verte, nom du fichier, pastille XLSX, aperçu réel."""
    h_bar = max(34, w // 13)
    h = h_bar + round(w * apercu.height / apercu.width)
    c = Image.new("RGBA", (w, h), (255, 255, 255, 255)); dr = ImageDraw.Draw(c)
    dr.rectangle([0, 0, w, h_bar], fill=VERT + (255,))
    for i, col in enumerate(((255, 95, 86), (255, 189, 46), (39, 201, 63))):
        dr.ellipse([12 + i * 20, h_bar / 2 - 6, 24 + i * 20, h_bar / 2 + 6], fill=col)
    fp = police(SANS, max(11, h_bar // 2 - 4)); wp = fp.getlength("XLSX") + 16
    lib = f"Classeur de travail · Tome {'I' * t}"; taille = max(12, h_bar // 2 - 2)
    while taille > 9 and police(SANS, taille).getlength(lib) > w - 84 - wp - 24: taille -= 1
    texte(dr, 84, h_bar / 2, lib, police(SANS, taille), (255, 255, 255), ancre="l")
    dr.rounded_rectangle([w - wp - 10, h_bar / 2 - h_bar * 0.32, w - 10, h_bar / 2 + h_bar * 0.32], radius=6, fill=(255, 255, 255))
    texte(dr, w - 10 - wp / 2, h_bar / 2, "XLSX", fp, VERT)
    c.paste(apercu.resize((w, h - h_bar), Image.LANCZOS), (0, h_bar))
    dr.rectangle([0, 0, w - 1, h - 1], outline=(0, 0, 0, 60), width=1)
    rr = Image.new("L", (w, h), 0); ImageDraw.Draw(rr).rounded_rectangle([0, 0, w - 1, h - 1], radius=max(8, w // 45), fill=255)
    c.putalpha(rr)
    return c

# ------------------------------------------------------------------ pastille promotionnelle
def pastille(r):
    """Sceau dentelé rouge : OFFRE SPÉCIALE / -67 % / DÉCEMBRE."""
    s = 4 * r; im = Image.new("RGBA", (s, s)); dr = ImageDraw.Draw(im)
    n = 28; pts = []
    for k in range(2 * n):
        a = np.pi * k / n; rr = (1.0 if k % 2 == 0 else 0.9) * r * 1.9
        pts.append((s / 2 + rr * np.cos(a), s / 2 + rr * np.sin(a)))
    dr.polygon(pts, fill=ROUGE + (255,))
    dr.ellipse([s / 2 - r * 1.62, s / 2 - r * 1.62, s / 2 + r * 1.62, s / 2 + r * 1.62], outline=(255, 226, 190, 255), width=max(3, r // 28))
    im = im.resize((s // 2, s // 2), Image.LANCZOS); dr = ImageDraw.Draw(im); c = s / 4
    texte(dr, c, c - r * 0.5, "OFFRE SPÉCIALE", police(F_BOLD, int(r * 0.2)), (255, 236, 214), track=r * 0.02)
    texte(dr, c, c + r * 0.02, "-67 %", police(F_BOLD, int(r * 0.62)), (255, 255, 255))
    texte(dr, c, c + r * 0.52, "DÉCEMBRE", police(F_BOLD, int(r * 0.22)), (255, 236, 214), track=r * 0.05)
    im = im.rotate(12, Image.BICUBIC, expand=True)
    return ombre(im, rayon=max(8, r // 10), decal=(6, 10), opacite=150)[0]

def ruban(dr, x, y, txt, f, fond_, encre, pad=22, h=None):
    w = largeur(txt, f, 2) + 2 * pad; h = h or int(f.size * 1.75)
    dr.rounded_rectangle([x, y - h / 2, x + w, y + h / 2], radius=h // 2, fill=fond_)
    texte(dr, x + pad, y, txt, f, encre, track=2, ancre="l")
    return w

# ------------------------------------------------------------------ vignette carrée
def vignette(apercus):
    W = H = 1800
    im = fond(W, H)
    dr = ImageDraw.Draw(im)
    texte(dr, W / 2, 92, "LA COLLECTION COMPLÈTE EN 3 TOMES", police(F_REG, 34), OR_, track=9)
    texte(dr, W / 2, 196, "La Mine augmentée", police(F_REG, 132), CREME)
    texte(dr, W / 2, 296, "Maîtriser Claude et l'intelligence artificielle générative", police(F_ITA, 48), (228, 216, 196))
    texte(dr, W / 2, 352, "dans les métiers et les processus miniers", police(F_ITA, 48), (228, 216, 196))
    # trois livres, recto sur verso
    for i, t in enumerate((1, 2, 3)):
        p = paire(t, 372, decal=(0.47, 0.25))
        cx = 318 + i * 586
        im.alpha_composite(p, (int(cx - p.width / 2 + 6), 392 + (0 if i == 1 else 14)))
    dr = ImageDraw.Draw(im)
    # bonus Excel
    yb = 1318
    wr = ruban(dr, 70, yb, "BONUS OFFERT", police(F_BOLD, 34), VERT + (255,), (255, 255, 255))
    texte(dr, 70 + wr + 24, yb, "3 classeurs Excel de travail, prêts à l'emploi", police(F_REG, 44), CREME, ancre="l")
    for i, t in enumerate((1, 2, 3)):
        c = carte_excel(apercus[t], t, 520)
        c, m = ombre(c.rotate((-2, 0, 2)[i], Image.BICUBIC, expand=True), rayon=16, decal=(8, 12))
        im.alpha_composite(c, (int(40 + i * 580 - m + 10), 1360 - m + 8))
    dr = ImageDraw.Draw(im)
    dr.line([(70, 1700), (W - 70, 1700)], fill=OR_ + (140,), width=2)
    texte(dr, 70, 1748, "VERDI IMBOLE", police(F_REG, 40), CREME, track=10, ancre="l")
    texte(dr, W - 70, 1748, "3 tomes · 43 chapitres · 430 questions corrigées · 255 prompts", police(F_REG, 34), OR_, ancre="r")
    p = pastille(128)
    im.alpha_composite(p, (W - p.width + 26, -6))
    return im.convert("RGB")

# ------------------------------------------------------------------ bannière
def banniere(apercus):
    W, H = 2106, 780
    im = fond(W, H, seed=3)
    dr = ImageDraw.Draw(im)
    x0 = 74
    texte(dr, x0, 92, "LA COLLECTION COMPLÈTE EN 3 TOMES", police(F_REG, 27), OR_, track=7, ancre="l")
    texte(dr, x0, 182, "La Mine", police(F_REG, 118), CREME, ancre="l")
    texte(dr, x0, 296, "augmentée", police(F_REG, 118), CREME, ancre="l")
    texte(dr, x0, 392, "Maîtriser Claude et l'IA générative", police(F_ITA, 40), (228, 216, 196), ancre="l")
    texte(dr, x0, 440, "dans les métiers et les processus miniers", police(F_ITA, 40), (228, 216, 196), ancre="l")
    wr = ruban(dr, x0, 528, "BONUS", police(F_BOLD, 29), VERT + (255,), (255, 255, 255))
    texte(dr, x0 + wr + 18, 528, "3 classeurs Excel de travail", police(F_REG, 36), CREME, ancre="l")
    dr.line([(x0, 596), (x0 + 600, 596)], fill=OR_ + (140,), width=2)
    texte(dr, x0, 640, "VERDI IMBOLE", police(F_REG, 32), CREME, track=8, ancre="l")
    texte(dr, x0, 690, "3 tomes · 43 chapitres · 430 questions corrigées · 255 prompts", police(F_REG, 27), OR_, ancre="l")
    for i, t in enumerate((1, 2, 3)):
        p = paire(t, 222, decal=(0.5, 0.2))
        im.alpha_composite(p, (668 + i * 346, 112 + (0 if i == 1 else 18)))
    for i, t in enumerate((3, 2, 1)):
        c = carte_excel(apercus[t], t, 300)
        c, m = ombre(c.rotate((4, 1.5, -1.5)[i], Image.BICUBIC, expand=True), rayon=12, decal=(7, 10))
        im.alpha_composite(c, (1766 - m + i * 6, 292 - m + i * 128))
    p = pastille(110)
    im.alpha_composite(p, (W - p.width - 4, 4))
    return im.convert("RGB")

if __name__ == "__main__":
    ap = apercus_excel()
    v = vignette(ap); v.save(OUT / "vignette_carree.png", optimize=True); v.save(OUT / "vignette_carree.jpg", quality=93)
    b = banniere(ap); b.save(OUT / "banniere.png", optimize=True); b.save(OUT / "banniere.jpg", quality=93)
    b.resize((702, 260), Image.LANCZOS).save(OUT / "banniere_702x260.png", optimize=True)
    print("Visuels produits dans", OUT)
