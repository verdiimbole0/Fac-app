# -*- coding: utf-8 -*-
"""Visuels de vente de « La Mine augmentée » : vignette carrée et bannière.
Les trois tomes y figurent chacun avec son recto posé sur son verso, accompagnés des classeurs Excel
de travail (aperçus réels des feuilles) et d'une pastille « Offre spéciale décembre, -67 % ».
Sorties : 06_PRODUCTION_FINALE/VISUELS/vignette_carree.(png|jpg) 1800 × 1800 et banniere.(png|jpg) 2106 × 780
(plus une version 702 × 260 de la bannière).
Tous les arguments affichés proviennent du livre (16 métiers, 255 prompts, 430 questions, méthode sans programmation) ;
aucun avis, note ni mention commerciale inventés."""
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

# ------------------------------------------------------------------ or métallique
OR_FONCE, OR_CLAIR, BRUN = (122, 86, 24), (255, 236, 170), (52, 33, 8)

def degrade_or(w, h, angle=35):
    """Dégradé métallique (bandes claires et sombres en diagonale), comme une feuille d'or."""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    a = np.radians(angle); u = (xx * np.cos(a) + yy * np.sin(a)) / (w * np.cos(a) + h * np.sin(a))
    pal = np.array([(126, 88, 26), (214, 170, 78), (255, 238, 172), (201, 150, 56), (246, 216, 128), (150, 106, 34), (232, 192, 102)], float)
    x = np.clip(u, 0, 1) * (len(pal) - 1); i = np.minimum(x.astype(int), len(pal) - 2); f = (x - i)[..., None]
    img = pal[i] * (1 - f) + pal[i + 1] * f
    img += np.random.default_rng(7).standard_normal((h, w, 1)) * 3
    return Image.fromarray(np.clip(img, 0, 255).astype("uint8"), "RGB").convert("RGBA")

def remplir_or(masque, angle=35):
    g = degrade_or(*masque.size, angle=angle); g.putalpha(masque); return g

def etincelle(dr, x, y, r, col=(255, 248, 220, 235)):
    dr.polygon([(x, y - r), (x + r * 0.18, y - r * 0.18), (x + r, y), (x + r * 0.18, y + r * 0.18),
                (x, y + r), (x - r * 0.18, y + r * 0.18), (x - r, y), (x - r * 0.18, y - r * 0.18)], fill=col)

def medaillon(r):
    """Médaillon doré dentelé : OFFRE DE DÉCEMBRE / -67 % / SUR LA COLLECTION."""
    S = 4; R = r * S; n = 36; taille = int(R * 2.5)
    c = taille / 2
    def forme(rayon_ext, rayon_int):
        m = Image.new("L", (taille, taille), 0); d = ImageDraw.Draw(m)
        pts = []
        for k in range(2 * n):
            a = np.pi * k / n - np.pi / 2; rr = rayon_ext if k % 2 == 0 else rayon_int
            pts.append((c + rr * np.cos(a), c + rr * np.sin(a)))
        d.polygon(pts, fill=255); return m
    im = Image.new("RGBA", (taille, taille))
    im.alpha_composite(remplir_or(forme(R * 1.08, R * 0.98), 120))           # dentelure extérieure (or sombre)
    disque = Image.new("L", (taille, taille), 0); ImageDraw.Draw(disque).ellipse([c - R * 0.95, c - R * 0.95, c + R * 0.95, c + R * 0.95], fill=255)
    im.alpha_composite(remplir_or(disque, 35))
    dr = ImageDraw.Draw(im)
    for rr, w_, col in ((R * 0.95, int(R * 0.025), (120, 84, 22, 255)), (R * 0.84, int(R * 0.018), (120, 84, 22, 230)),
                        (R * 0.81, int(R * 0.008), (255, 240, 190, 200))):
        dr.ellipse([c - rr, c - rr, c + rr, c + rr], outline=col, width=max(2, w_))
    # perles sur l'anneau
    for k in range(48):
        a = 2 * np.pi * k / 48; rr = R * 0.895
        dr.ellipse([c + rr * np.cos(a) - R * 0.012, c + rr * np.sin(a) - R * 0.012, c + rr * np.cos(a) + R * 0.012, c + rr * np.sin(a) + R * 0.012], fill=(120, 84, 22, 220))
    def grave(y, txt, f, track=0):
        texte(dr, c + R * 0.012, y + R * 0.012, txt, f, (255, 246, 214, 170), track)   # reflet clair (gravure)
        texte(dr, c, y, txt, f, BRUN + (255,), track)
    grave(c - R * 0.44, "OFFRE DE DÉCEMBRE", police(F_BOLD, int(R * 0.112)), track=R * 0.008)
    grave(c + R * 0.02, "-67 %", police(F_BOLD, int(R * 0.6)))
    dr.line([(c - R * 0.42, c + R * 0.38), (c + R * 0.42, c + R * 0.38)], fill=BRUN + (200,), width=max(2, int(R * 0.012)))
    grave(c + R * 0.52, "SUR LA COLLECTION", police(F_BOLD, int(R * 0.105)), track=R * 0.008)
    im = im.resize((taille // S, taille // S), Image.LANCZOS)
    im = im.rotate(-9, Image.BICUBIC, expand=True)
    # halo chaud et étincelles
    halo = Image.new("RGBA", (im.width + 160, im.height + 160)); hd = ImageDraw.Draw(halo)
    hc = halo.width / 2
    hd.ellipse([hc - r * 1.35, hc - r * 1.35, hc + r * 1.35, hc + r * 1.35], fill=(255, 200, 90, 70))
    halo = halo.filter(ImageFilter.GaussianBlur(r * 0.3))
    im2, m = ombre(im, rayon=max(10, r // 8), decal=(8, 14), opacite=190)
    halo.alpha_composite(im2, (int(hc - im2.width / 2), int(hc - im2.height / 2)))
    sd = ImageDraw.Draw(halo)
    for dx, dy, rr in ((-0.72, -0.62, 0.13), (0.78, 0.55, 0.09), (0.6, -0.86, 0.06)):
        etincelle(sd, hc + dx * r, hc + dy * r, rr * r)
    return halo

def coche(dr, x, y, r):
    """Pastille dorée cochée."""
    m = Image.new("L", (int(4 * r), int(4 * r)), 0); ImageDraw.Draw(m).ellipse([0, 0, 4 * r - 1, 4 * r - 1], fill=255)
    return m

def puce_or(im, x, y, r):
    m = Image.new("L", (int(2 * r), int(2 * r)), 0); ImageDraw.Draw(m).ellipse([0, 0, 2 * r - 1, 2 * r - 1], fill=255)
    g = remplir_or(m, 45); dr = ImageDraw.Draw(g)
    dr.line([(r * 0.52, r * 1.02), (r * 0.88, r * 1.38), (r * 1.5, r * 0.66)], fill=BRUN + (255,), width=max(3, int(r * 0.22)), joint="curve")
    im.alpha_composite(g, (int(x - r), int(y - r)))

def bouton_or(im, xc, y, txt, f, h, ancre="m", pad=56):
    w = int(largeur(txt, f, 3) + 2 * pad + h * 0.6)
    x0 = int(xc - w / 2) if ancre == "m" else int(xc)
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=h // 2, fill=255)
    b = remplir_or(m, 12); dr = ImageDraw.Draw(b)
    dr.rounded_rectangle([3, 3, w - 4, h - 4], radius=h // 2 - 3, outline=(255, 244, 200, 160), width=2)
    texte(dr, pad, h / 2, txt, f, BRUN, track=3, ancre="l")
    xa = pad + largeur(txt, f, 3) + h * 0.22; ya = h / 2; t = h * 0.16
    dr.line([(xa, ya), (xa + h * 0.34, ya)], fill=BRUN, width=max(3, h // 18))
    dr.polygon([(xa + h * 0.34 + t * 0.2, ya), (xa + h * 0.34 - t * 0.9, ya - t), (xa + h * 0.34 - t * 0.9, ya + t)], fill=BRUN)
    b2, mg = ombre(b, rayon=14, decal=(0, 10), opacite=160)
    im.alpha_composite(b2, (x0 - mg, int(y - h / 2) - mg))
    return w

def centrer(im, calque, cx, cy):
    im.alpha_composite(calque, (int(cx - calque.width / 2), int(cy - calque.height / 2)))

def reflet(calque, hauteur=0.32, opacite=0.22):
    """Reflet sur une surface brillante, qui s'efface vers le bas."""
    r = calque.transpose(Image.FLIP_TOP_BOTTOM)
    h = int(r.height * hauteur); r = r.crop((0, 0, r.width, h))
    a = np.array(r.split()[-1], float)
    a *= (np.linspace(opacite, 0, h) ** 1.4)[:, None] / max(opacite, 1e-6) * opacite
    r.putalpha(Image.fromarray(a.astype("uint8")))
    return r.filter(ImageFilter.GaussianBlur(1.2))

def scene(W, H, sol, seed=1):
    """Fond studio : mur sombre éclairé en douche chaude, sol brillant, courbes de niveau dorées très discrètes."""
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    mur = np.array((40, 35, 31)); bord = np.array((12, 11, 10))
    d = np.sqrt(((xx - W * 0.5) / (W * 0.62)) ** 2 + ((yy - sol * 0.62) / (H * 0.62)) ** 2)
    img = mur * (1 - np.clip(d, 0, 1)[..., None] ** 1.25) + bord * np.clip(d, 0, 1)[..., None] ** 1.25
    spot = np.exp(-(((xx - W * 0.5) / (W * 0.33)) ** 2 + ((yy - sol * 0.72) / (H * 0.28)) ** 2))
    img += np.array((48, 34, 16)) * spot[..., None]
    k = yy > sol
    img[k] = img[k] * 0.62 + np.array((10, 9, 8)) * 0.38
    img += np.random.default_rng(seed).standard_normal((H, W, 1)) * 2
    im = Image.fromarray(np.clip(img, 0, 255).astype("uint8"), "RGB").convert("RGBA")
    lay = Image.new("RGBA", (W, H)); dr = ImageDraw.Draw(lay)
    t = np.linspace(0, 2 * np.pi, 360)
    for cx, cy, sc in ((W * 0.04, H * 0.02, 1.0), (W * 0.98, sol * 0.98, 0.9)):
        for q in range(1, 17):
            rr = 1 + 0.07 * np.sin(2 * t + 1) + 0.03 * np.sin(5 * t)
            pts = list(zip(cx + q * 42 * sc * rr * np.cos(t), cy + q * 32 * sc * rr * np.sin(t)))
            dr.line(pts + [pts[0]], fill=(214, 168, 84, 16 if q % 4 else 30), width=2)
    dr.line([(0, sol), (W, sol)], fill=(214, 168, 84, 40), width=2)
    return Image.alpha_composite(im, lay)

def poser(im, calque, x, y_sol, refl=True):
    """Pose un calque (ombre comprise) de sorte que son pied touche la ligne de sol."""
    a = np.array(calque.split()[-1]); rows = np.where(a.max(axis=1) > 200)[0]
    bas = rows.max() if len(rows) else calque.height
    y = int(y_sol - bas)
    if refl:
        r = reflet(calque.crop((0, 0, calque.width, bas)))
        im.alpha_composite(r, (int(x), int(y_sol + 4)))
    im.alpha_composite(calque, (int(x), y))

def degrade_texte(im, x, y, txt, f, track=0, ancre="m"):
    """Texte doré (rempli du dégradé métallique)."""
    w = int(largeur(txt, f, track)) + 8; h = int(f.size * 1.4)
    m = Image.new("L", (w, h), 0); texte(ImageDraw.Draw(m), 4, h / 2, txt, f, 255, track, ancre="l")
    g = remplir_or(m, 0)
    x0 = x - w / 2 if ancre == "m" else (x if ancre == "l" else x - w)
    im.alpha_composite(g, (int(x0), int(y - h / 2)))

ATOUTS = ["16 métiers miniers, de la géologie à la finance",
          "255 prompts prêts à l'emploi",
          "La méthode CADRE, pas à pas",
          "Aucune compétence en programmation requise",
          "430 questions corrigées pour progresser",
          "Données protégées, résultats vérifiés"]

def panneau_bonus(im, x, y, w, h, apercus, cartes_w, titre_size=40):
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=26, fill=255)
    p = Image.new("RGBA", (w, h), (24, 21, 18, 235)); p.putalpha(m.point(lambda v: v * 235 // 255))
    im.alpha_composite(p, (x, y))
    bord = Image.new("L", (w, h), 0); ImageDraw.Draw(bord).rounded_rectangle([0, 0, w - 1, h - 1], radius=26, outline=255, width=3)
    im.alpha_composite(remplir_or(bord, 10), (x, y))
    return x, y

# ------------------------------------------------------------------ vignette carrée
def vignette(apercus):
    W = H = 1800; SOL = 1090
    im = scene(W, H, SOL)
    dr = ImageDraw.Draw(im)
    degrade_texte(im, W / 2, 78, "LA COLLECTION COMPLÈTE EN 3 TOMES", police(F_BOLD, 34), track=10)
    texte(dr, W / 2, 176, "La Mine augmentée", police(F_REG, 138), CREME)
    texte(dr, W / 2, 284, "Faites de l'intelligence artificielle", police(F_ITA, 56), (236, 222, 198))
    texte(dr, W / 2, 346, "votre meilleur atout dans les métiers miniers", police(F_ITA, 56), (236, 222, 198))
    for i, t in enumerate((1, 2, 3)):
        p = paire(t, 352, decal=(0.47, 0.25))
        cx = 318 + i * 586
        poser(im, p, cx - p.width / 2 + 6, SOL - (14 if i == 1 else 0))
    dr = ImageDraw.Draw(im)
    # atouts
    y0 = 1182
    for k, a in enumerate(ATOUTS):
        col, row = k % 2, k // 2
        x = 110 + col * 840; y = y0 + row * 66
        puce_or(im, x, y, 20)
        texte(ImageDraw.Draw(im), x + 40, y, a, police(F_REG, 40), CREME, ancre="l")
    # bonus Excel
    by, bh = 1388, 246
    panneau_bonus(im, 70, by, W - 140, bh, apercus, 0)
    dr = ImageDraw.Draw(im)
    degrade_texte(im, 118, by + 62, "BONUS OFFERT", police(F_BOLD, 40), track=8, ancre="l")
    texte(dr, 118, by + 128, "3 classeurs Excel de travail", police(F_REG, 50), CREME, ancre="l")
    texte(dr, 118, by + 184, "prêts à l'emploi, un par tome", police(F_ITA, 40), (214, 200, 176), ancre="l")
    for i, t in enumerate((1, 2, 3)):
        c = carte_excel(apercus[t], t, 300)
        c, m = ombre(c.rotate((6, 0, -6)[i], Image.BICUBIC, expand=True), rayon=12, decal=(6, 10))
        centrer(im, c, 980 + i * 270, by + bh / 2 + (6 if i != 1 else -4))
    bouton_or(im, W / 2, 1712, "PROFITEZ DE L'OFFRE DE DÉCEMBRE", police(F_BOLD, 44), 96)
    centrer(im, medaillon(146), 1600, 322)
    return im.convert("RGB")

# ------------------------------------------------------------------ bannière
def banniere(apercus):
    W, H = 2106, 780; SOL = 640
    im = scene(W, H, SOL, seed=3)
    dr = ImageDraw.Draw(im)
    x0 = 70
    degrade_texte(im, x0, 74, "LA COLLECTION COMPLÈTE EN 3 TOMES", police(F_BOLD, 26), track=7, ancre="l")
    texte(dr, x0, 158, "La Mine augmentée", police(F_REG, 100), CREME, ancre="l")
    texte(dr, x0, 240, "Faites de l'IA votre meilleur atout", police(F_ITA, 44), (236, 222, 198), ancre="l")
    texte(dr, x0, 290, "dans les métiers miniers", police(F_ITA, 44), (236, 222, 198), ancre="l")
    for k, a in enumerate(ATOUTS[:4]):
        y = 368 + k * 52
        puce_or(im, x0 + 16, y, 16)
        texte(ImageDraw.Draw(im), x0 + 46, y, a, police(F_REG, 33), CREME, ancre="l")
    bouton_or(im, x0, 640, "PROFITEZ DE L'OFFRE", police(F_BOLD, 36), 80, ancre="l", pad=44)
    for i, t in enumerate((1, 2, 3)):
        p = paire(t, 214, decal=(0.47, 0.22))
        poser(im, p, 762 + i * 300, SOL - (10 if i == 1 else 0))
    # bonus Excel à droite
    bx = 1948
    degrade_texte(im, bx, 418, "BONUS OFFERT", police(F_BOLD, 28), track=6)
    texte(ImageDraw.Draw(im), bx, 458, "3 classeurs Excel", police(F_REG, 32), CREME)
    for i, t in enumerate((3, 2, 1)):
        c = carte_excel(apercus[t], t, 210)
        c, m = ombre(c.rotate((8, 0, -8)[i], Image.BICUBIC, expand=True), rayon=10, decal=(5, 8))
        centrer(im, c, bx - 62 + i * 62, 590 + (8 if i != 1 else 0))
    centrer(im, medaillon(124), bx, 196)
    return im.convert("RGB")

if __name__ == "__main__":
    ap = apercus_excel()
    v = vignette(ap); v.save(OUT / "vignette_carree.png", optimize=True); v.save(OUT / "vignette_carree.jpg", quality=94)
    b = banniere(ap); b.save(OUT / "banniere.png", optimize=True); b.save(OUT / "banniere.jpg", quality=94)
    b.resize((702, 260), Image.LANCZOS).save(OUT / "banniere_702x260.png", optimize=True)
    print("Visuels produits dans", OUT)
