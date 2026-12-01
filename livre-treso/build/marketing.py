"""Visuels marketing : vignette carrée et bannière (sans nom d'auteur)."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cover as C
from visuals import font, gradient, grid, digits, skyline, trend, series_points, NAVY, NAVY2, DEEP, TEAL, TEAL_L, WHITE
import fil_rouge as F
OUT = os.path.join(C.ROOT, "livrables", "marketing"); os.makedirs(OUT, exist_ok=True)
GOLD_T, GOLD_M, GOLD_B = (255, 236, 160), (226, 178, 52), (150, 105, 18)
INK = (12, 28, 58)

def covers():
    C.SHOW_AUTHOR = False
    fr, bk = C.front(), C.back(); sp, _ = C.spine(123)
    b = C.px(C.BLEED)
    crop = lambda im: im.crop((b, b, im.width - b, im.height - b))
    return crop(fr), crop(bk), sp.crop((0, b, sp.width, sp.height - b))

def coeffs(dst, src):
    A = []; B = []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B += [u, v]
    return np.linalg.lstsq(np.array(A, float), np.array(B, float), rcond=None)[0].tolist()

def warp(img, quad, size):
    w, h = img.size; src = [(0, 0), (w, 0), (w, h), (0, h)]
    im = img.convert("RGBA")
    return im.transform(size, Image.PERSPECTIVE, coeffs(quad, src), Image.BICUBIC)

def book3d(front, spine, H, turn=0.05, spine_ratio=0.085):
    fw = int(front.width * H / front.height); sw = int(fw * spine_ratio)
    fr = front.resize((fw, H), Image.LANCZOS)
    spn = ImageEnhance.Brightness(spine.resize((max(8, spine.width), H), Image.LANCZOS)).enhance(0.72)
    W = sw + fw + 4; size = (W, H)
    d = turn * H
    fquad = [(sw, 0), (W - 4, d), (W - 4, H - d), (sw, H)]
    squad = [(0, d * 0.9), (sw, 0), (sw, H), (0, H - d * 0.9)]
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out = Image.alpha_composite(out, warp(spn, squad, size))
    f = warp(fr, fquad, size)
    # lumière : reflet diagonal + pli près du dos
    mask = f.split()[3]
    gl = Image.new("L", size, 0); g = ImageDraw.Draw(gl)
    for i in range(W):
        a = max(0, 60 - abs(i - W * 0.32) * 0.35); g.line([(i, 0), (i - H * 0.25, H)], fill=int(a))
    hinge = Image.new("L", size, 0); hg = ImageDraw.Draw(hinge)
    for i in range(int(fw * 0.04)): hg.line([(sw + i, 0), (sw + i, H)], fill=int(110 * (1 - i / (fw * 0.04))))
    out = Image.alpha_composite(out, f)
    white = Image.new("RGBA", size, (255, 255, 255, 0)); white.putalpha(Image.fromarray(np.minimum(np.array(gl), np.array(mask)).astype("uint8")))
    dark = Image.new("RGBA", size, (0, 0, 0, 0)); dark.putalpha(Image.fromarray(np.minimum(np.array(hinge), np.array(mask)).astype("uint8")))
    out = Image.alpha_composite(out, white); out = Image.alpha_composite(out, dark)
    ImageDraw.Draw(out).line([(W - 5, d), (W - 5, H - d)], fill=(255, 255, 255, 90), width=2)
    return out

def flat(img, H, angle=0):
    w = int(img.width * H / img.height); im = img.resize((w, H), Image.LANCZOS).convert("RGBA")
    return im.rotate(angle, resample=Image.BICUBIC, expand=True)

def shadow(layer, blur=40, alpha=150, offset=(25, 35), color=(10, 20, 40)):
    a = layer.split()[3].point(lambda v: v * alpha // 255)
    sh = Image.new("RGBA", layer.size, color + (0,)); sh.putalpha(a)
    pad = blur * 3; big = Image.new("RGBA", (layer.width + 2 * pad, layer.height + 2 * pad), (0, 0, 0, 0)); big.paste(sh, (pad, pad), sh)
    return big.filter(ImageFilter.GaussianBlur(blur)), (offset[0] - pad, offset[1] - pad)

def place(canvas, layer, xy, sh=True, blur=38, alpha=140, off=(24, 34)):
    if sh:
        s, (dx, dy) = shadow(layer, blur, alpha, off); canvas.alpha_composite(s, (int(xy[0] + dx), int(xy[1] + dy)))
    canvas.alpha_composite(layer, (int(xy[0]), int(xy[1])))

def sheet(title, header, rows, w, h, colfmt=None, accent=(30, 113, 69)):
    im = Image.new("RGBA", (w, h), (255, 255, 255, 255)); d = ImageDraw.Draw(im)
    bar = int(h * 0.11)
    d.rectangle([0, 0, w, bar], fill=accent + (255,))
    gi = int(bar * 0.55); gx, gy = int(bar * 0.3), (bar - gi) // 2
    d.rounded_rectangle([gx, gy, gx + gi, gy + gi], radius=4, fill=WHITE + (255,))
    for k in range(1, 3):
        d.line([(gx + gi * k / 3, gy + 3), (gx + gi * k / 3, gy + gi - 3)], fill=accent + (255,), width=2)
        d.line([(gx + 3, gy + gi * k / 3), (gx + gi - 3, gy + gi * k / 3)], fill=accent + (255,), width=2)
    d.text((gx + gi + int(bar * 0.3), bar / 2), title, font=font("SourceSans3-SemiBold.ttf", bar * 0.44), fill=WHITE + (255,), anchor="lm")
    for k, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)][::-1]):
        r = bar * 0.12; cx = w - bar * 0.4 - k * bar * 0.42; d.ellipse([cx - r, bar / 2 - r, cx + r, bar / 2 + r], fill=(255, 255, 255, 150))
    tb = int(h * 0.075); d.rectangle([0, bar, w, bar + tb], fill=(243, 245, 248, 255))
    d.text((int(w * 0.02), bar + tb / 2), "fx", font=font("SourceSans3-Italic.ttf" if os.path.exists(C.FD + "SourceSans3-Italic.ttf") else "SourceSans3-RegularItalic.ttf", tb * 0.55), fill=(120, 130, 145, 255), anchor="lm")
    d.text((int(w * 0.07), bar + tb / 2), "=SOMME.SI.ENS(Montant;Sens;\"E\";Date;\">=\"&B6)", font=font("SourceSans3-Regular.ttf", tb * 0.5), fill=(60, 70, 85, 255), anchor="lm")
    top = bar + tb; rn = int(w * 0.045); n = len(header); cw = (w - rn) / n; rh = (h - top) / (len(rows) + 2)
    fh = font("SourceSans3-SemiBold.ttf", rh * 0.46); fb = font("SourceSans3-Regular.ttf", rh * 0.46)
    d.rectangle([0, top, w, top + rh], fill=(233, 237, 242, 255))
    for j in range(n): d.text((rn + cw * j + cw / 2, top + rh / 2), chr(65 + j), font=fb, fill=(110, 120, 135, 255), anchor="mm")
    y = top + rh; d.rectangle([rn, y, w, y + rh], fill=NAVY + (255,))
    for j, hd in enumerate(header): d.text((rn + cw * j + cw * (0.06 if j == 0 else 0.94), y + rh / 2), hd, font=fh, fill=WHITE + (255,), anchor="lm" if j == 0 else "rm")
    for i, row in enumerate(rows):
        y = top + rh * (i + 2)
        if i % 2: d.rectangle([rn, y, w, y + rh], fill=(246, 248, 251, 255))
        d.text((rn / 2, y + rh / 2), str(i + 2), font=fb, fill=(130, 140, 155, 255), anchor="mm")
        for j, v in enumerate(row):
            col = INK + (255,)
            if isinstance(v, str) and v.startswith("-") and len(v) > 1: col = (200, 40, 50, 255)
            if v in ("OK",): col = (27, 140, 90, 255)
            if v in ("ALERTE",): col = (200, 40, 50, 255)
            d.text((rn + cw * j + cw * (0.06 if j == 0 else 0.94), y + rh / 2), str(v), font=fb, fill=col, anchor="lm" if j == 0 else "rm")
    for j in range(n + 1): d.line([(rn + cw * j, top), (rn + cw * j, h)], fill=(220, 226, 233, 255), width=1)
    for i in range(len(rows) + 3): d.line([(0, top + rh * i), (w, top + rh * i)], fill=(220, 226, 233, 255), width=1)
    d.rectangle([0, 0, w - 1, h - 1], outline=(200, 208, 218, 255), width=2)
    return im

from decimal import Decimal, ROUND_HALF_UP
def nfmt(v): v = int(Decimal(str(v)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)); return ("-" if v < 0 else "") + f"{abs(v):,}".replace(",", " ")
def sheets(scale=1.0):
    w, h = int(760 * scale), int(500 * scale)
    s1 = sheet("Prévisionnel_13_semaines.xlsx", ["Sem.", "Entrées", "Sorties", "Clôture", "Point bas"],
               [[f"S{r['sem']}", nfmt(r['E']), nfmt(r['D']), nfmt(r['cloture']), nfmt(r['plus_bas'])] for r in F.W_BASE[:8]], w, h)
    s2 = sheet("Tableau_de_bord.xlsx", ["Indicateur", "Valeur", "État"],
               [["Trésorerie disponible", "16 340", "ALERTE"], ["Couverture (mois)", "0,75", "ALERTE"], ["Réalisation encaissements", "95,7 %", "OK"],
                ["DSO (jours)", "36,7", "ALERTE"], ["DPO (jours)", "35,1", "OK"], ["Point bas prévisionnel", "-18 930", "ALERTE"], ["Créances > 30 jours", "8,6 %", "ALERTE"], ["Écart décaissements", "6,6 %", "ALERTE"]], w, h)
    s3 = sheet("Suivi_creances.xlsx", ["Client", "Non échu", "1-30 j", "31-60 j", "+90 j"],
               [[k.split(" (")[0][:18], nfmt(v[0]), nfmt(v[1]), nfmt(v[2]), nfmt(v[4])] for k, v in list(F.CLIENTS.items())[:8]], w, h)
    return s1, s2, s3

def gold_seal(R, top="OFFRE SPÉCIALE", big="-50%", bottom="DE RÉDUCTION"):
    S = int(R * 2.3); im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); c = S / 2
    pts = []
    for k in range(48):
        r = R if k % 2 == 0 else R * 0.9; a = math.pi * k / 24 - math.pi / 2; pts.append((c + r * math.cos(a), c + r * math.sin(a)))
    mask = Image.new("L", (S, S), 0); ImageDraw.Draw(mask).polygon(pts, fill=255)
    y = np.linspace(0, 1, S)[:, None]; x = np.linspace(0, 1, S)[None, :]
    t = np.clip(0.55 * y + 0.45 * x, 0, 1)
    grad = np.zeros((S, S, 3))
    for i in range(3):
        grad[..., i] = np.where(t < 0.5, GOLD_T[i] + (GOLD_M[i] - GOLD_T[i]) * t / 0.5, GOLD_M[i] + (GOLD_B[i] - GOLD_M[i]) * (t - 0.5) / 0.5)
    gold = Image.fromarray(grad.astype("uint8")).convert("RGBA"); gold.putalpha(mask)
    sh = Image.new("RGBA", (S, S), (60, 40, 0, 0)); sh.putalpha(mask.point(lambda v: v * 120 // 255))
    sh = sh.filter(ImageFilter.GaussianBlur(R * 0.08))
    im.alpha_composite(sh, (int(R * 0.04), int(R * 0.07))); im.alpha_composite(gold)
    d = ImageDraw.Draw(im)
    for rr, wd, col in ((R * 0.80, max(3, int(R * 0.02)), (255, 248, 215, 230)), (R * 0.74, max(2, int(R * 0.008)), (130, 90, 10, 200))):
        d.ellipse([c - rr, c - rr, c + rr, c + rr], outline=col, width=wd)
    fb = font("Montserrat-ExtraBold.ttf", R * 0.50); ft = font("Montserrat-Bold.ttf", R * 0.135)
    d.text((c, c - R * 0.40), top, font=ft, fill=INK + (255,), anchor="mm")
    d.text((c + R * 0.02, c + R * 0.05), big, font=fb, fill=(255, 251, 235, 255), anchor="mm", stroke_width=int(R * 0.025), stroke_fill=(120, 80, 5, 255))
    d.text((c, c + R * 0.45), bottom, font=ft, fill=INK + (255,), anchor="mm")
    return im

def pill(text, size, fg=WHITE, bg=TEAL, pad=0.55, fnt="Montserrat-Bold.ttf"):
    f = font(fnt, size); tw = f.getlength(text)
    w, h = int(tw + size * pad * 2.4), int(size * 1.9)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=h // 2, fill=bg + (255,)); d.text((w / 2, h / 2), text, font=f, fill=fg + (255,), anchor="mm")
    return im

def light_bg(W, H):
    y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
    d = np.sqrt((x - 0.55) ** 2 + (y - 0.55) ** 2)
    top = np.array([250, 251, 253]); bot = np.array([214, 225, 236])
    img = np.zeros((H, W, 3))
    for i in range(3): img[..., i] = top[i] * (1 - np.clip(d * 1.15, 0, 1)) + bot[i] * np.clip(d * 1.15, 0, 1)
    im = Image.fromarray(img.astype("uint8")).convert("RGBA")
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(lay)
    for k in range(0, W, int(W / 22)): g.line([(k, 0), (k, H)], fill=(10, 30, 63, 10), width=1)
    for k in range(0, H, int(W / 22)): g.line([(0, k), (W, k)], fill=(10, 30, 63, 10), width=1)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([W * 0.25, H * 0.22, W * 0.98, H * 0.95], fill=(27, 158, 143, 70))
    im = Image.alpha_composite(im, lay); return Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(W * 0.08)))

def square(fr, bk, sp, S=2000):
    cv = light_bg(S, S)
    d = ImageDraw.Draw(cv)
    d.text((S * 0.06, S * 0.048), "RENTABLE SUR LE PAPIER,", font=font("Montserrat-ExtraBold.ttf", S * 0.052), fill=INK + (255,))
    d.text((S * 0.06, S * 0.110), "À SEC SUR LE COMPTE ?", font=font("Montserrat-ExtraBold.ttf", S * 0.052), fill=TEAL + (255,))
    d.text((S * 0.06, S * 0.183), "Le manuel pratique pour reprendre le contrôle de votre trésorerie.", font=font("SourceSerif4-RegularItalic.ttf", S * 0.025), fill=(40, 60, 90, 255))
    # verso (derrière), légèrement incliné pour rester lisible
    back = flat(bk, int(S * 0.585), angle=3)
    place(cv, back, (S * 0.03, S * 0.245), blur=30, alpha=110)
    # recto 3D
    b3 = book3d(fr, sp, int(S * 0.665))
    place(cv, b3, (S * 0.425, S * 0.27), blur=42, alpha=170, off=(34, 40))
    # bonus Excel : posés sur le bas du verso (zone sans texte)
    p = pill("BONUS : 10 FICHIERS EXCEL PRÊTS À L’EMPLOI", int(S * 0.0178))
    s1, s2, s3 = sheets(scale=S / 1600 * 0.52)
    for im, xy, ang in ((s3, (S * 0.035, S * 0.775), 6), (s2, (S * 0.05, S * 0.795), 2.5), (s1, (S * 0.07, S * 0.82), -2)):
        r = im.rotate(ang, resample=Image.BICUBIC, expand=True); place(cv, r, xy, blur=22, alpha=120, off=(12, 18))
    place(cv, p, (S * 0.045, S * 0.735), blur=10, alpha=90, off=(0, 6))
    seal = gold_seal(int(S * 0.095)); place(cv, seal, (S * 0.77, S * 0.13), sh=False)
    return cv.convert("RGB")

def dark_bg(W, H):
    im = gradient(W, H, cx=0.62, cy=0.45); im = grid(im, int(H / 9), alpha=14)
    im = digits(im, (0, 0, W, H), seed=9, alpha=9, size=int(H * 0.028))
    im = skyline(im, H + 2, H * 0.30, [0.3 + 0.7 * ((i * 37) % 11) / 11 for i in range(40)], -20, W + 20, seed=3, alpha=150, top_line=True)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([W * 0.52, -H * 0.1, W * 1.02, H * 1.1], fill=(27, 158, 143, 95))
    return Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(H * 0.16)))

def banner(fr, bk, sp, W=2106, H=780):
    cv = dark_bg(W, H); d = ImageDraw.Draw(cv); M = int(W * 0.045)
    d.text((M, H * 0.115), "MANUEL PRATIQUE  ·  ENTREPRISES & ASBL", font=font("Montserrat-SemiBold.ttf", H * 0.034), fill=TEAL_L + (255,))
    f = font("Montserrat-ExtraBold.ttf", H * 0.088)
    d.text((M, H * 0.185), "Rentable sur le papier,", font=f, fill=WHITE + (255,))
    d.text((M, H * 0.290), "à sec sur le compte ?", font=f, fill=TEAL_L + (255,))
    fs = font("SourceSans3-Regular.ttf", H * 0.040); y = H * 0.425
    for line in ["Anticipez vos manques d’argent 13 semaines à l’avance, encaissez plus vite,",
                 "sécurisez chaque paiement et décidez avec des chiffres fiables."]:
        d.text((M, y), line, font=fs, fill=(220, 232, 245, 255)); y += H * 0.056
    x = M; y = H * 0.585
    for t in ["Prévisionnel 13 semaines", "Contrôle interne", "Tableau de bord", "ASBL", "IA"]:
        p = pill(t, int(H * 0.026), fg=WHITE, bg=(24, 52, 96), pad=0.6, fnt="Montserrat-SemiBold.ttf"); cv.alpha_composite(p, (int(x), int(y))); x += p.width + H * 0.016
    # appel à l'action
    btn = Image.new("RGBA", (int(W * 0.255), int(H * 0.115)), (0, 0, 0, 0)); bd = ImageDraw.Draw(btn)
    bw, bh = btn.size
    yy = np.linspace(0, 1, bh)[:, None]
    gradarr = np.zeros((bh, bw, 4), "uint8")
    for i in range(3): gradarr[..., i] = (GOLD_T[i] * (1 - yy) + GOLD_M[i] * yy).astype("uint8")
    gradarr[..., 3] = 255
    gimg = Image.fromarray(gradarr, "RGBA"); m = Image.new("L", btn.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, bw - 1, bh - 1], radius=bh // 2, fill=255)
    btn.paste(gimg, (0, 0), m); bd.text((bw / 2, bh / 2), "J’en profite à -50 %  ›", font=font("Montserrat-ExtraBold.ttf", bh * 0.36), fill=INK + (255,), anchor="mm")
    place(cv, btn, (M, H * 0.725), blur=14, alpha=120, off=(0, 10))
    d = ImageDraw.Draw(cv)
    d.text((M + bw + H * 0.04, H * 0.725 + bh / 2), "+ 10 fichiers Excel offerts", font=font("Montserrat-Bold.ttf", H * 0.032), fill=WHITE + (255,), anchor="lm")
    # produits : verso derrière, recto 3D devant, fichiers Excel au premier plan
    back = flat(bk, int(H * 0.74), angle=-2); place(cv, back, (W * 0.553, H * 0.085), blur=26, alpha=170, off=(18, 24))
    b3 = book3d(fr, sp, int(H * 0.84)); place(cv, b3, (W * 0.746, H * 0.07), blur=34, alpha=200, off=(26, 30))
    s1, s2, _ = sheets(scale=H / 780 * 0.40)
    for im, xy, ang in ((s2, (W * 0.565, H * 0.665), 4), (s1, (W * 0.585, H * 0.70), -2)):
        r = im.rotate(ang, resample=Image.BICUBIC, expand=True); place(cv, r, xy, blur=18, alpha=150, off=(10, 14))
    seal = gold_seal(int(H * 0.15)); place(cv, seal, (W * 0.438, H * 0.0), sh=False)
    return cv.convert("RGB")

if __name__ == "__main__":
    fr, bk, sp = covers()
    sq = square(fr, bk, sp); sq.save(os.path.join(OUT, "vignette_carree_2000x2000.png"), optimize=True)
    sq.save(os.path.join(OUT, "vignette_carree_2000x2000.jpg"), quality=94)
    sq.resize((1600, 1600), Image.LANCZOS).save(os.path.join(OUT, "vignette_carree_1600x1600.jpg"), quality=93)
    sq.resize((800, 800), Image.LANCZOS).save(os.path.join(OUT, "vignette_carree_800x800.jpg"), quality=92)
    bn = banner(fr, bk, sp); bn.save(os.path.join(OUT, "banniere_2106x780.png"), optimize=True)
    bn.save(os.path.join(OUT, "banniere_2106x780.jpg"), quality=93)
    bn.resize((1404, 520), Image.LANCZOS).save(os.path.join(OUT, "banniere_1404x520.jpg"), quality=92)
    print(os.listdir(OUT))
