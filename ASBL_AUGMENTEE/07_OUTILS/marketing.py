#!/usr/bin/env python3
"""Visuels de vente : vignette carrée et bannière (sans nom d'auteur).

Usage : python3 07_OUTILS/marketing.py   (depuis ASBL_AUGMENTEE)
Sorties : 06_LIVRABLES/MARKETING/
"""
import os, sys, subprocess, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import couverture as C
from PIL import Image

ROOT = C.ROOT
OUT = os.path.join(ROOT, "06_LIVRABLES", "MARKETING")
SRC = os.path.join(OUT, "_src")
FONTS = C.FONTS


def node_env():
    return dict(os.environ, NODE_PATH=subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip())


def shot(html_path, png, w, h, scale=2):
    js = os.path.join(SRC, "_shot.js")
    open(js, "w").write(f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch({{args:['--allow-file-access-from-files']}});
const p=await b.newPage({{viewport:{{width:{w},height:{h}}},deviceScaleFactor:{scale}}});
await p.goto('file://{html_path}');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
await p.screenshot({{path:'{png}'}});await b.close();}})();""")
    subprocess.run(["node", js], env=node_env(), check=True)
    os.remove(js)


def covers_sans_auteur():
    os.makedirs(SRC, exist_ok=True)
    art_f = C.network_svg(1000, 780, 500, 395, 0.95, True, 7)
    art_b = C.network_svg(1000, 780, 500, 395, 0.95, True, 11)
    for name, body in (("avant", C.front(art_f, auteur=False)), ("arriere", C.back(art_b, auteur=False))):
        hp = os.path.join(SRC, f"_{name}.html")
        open(hp, "w", encoding="utf-8").write(C.page(body, 0))
        # 170 x 240 mm à 96 dpi = 643 x 907 px ; échelle 3 pour la netteté
        shot(hp, os.path.join(SRC, f"{name}.png"), 643, 907, 3)
        os.remove(hp)


def faces():
    css = ""
    for w in (400, 500, 600, 700):
        css += f"@font-face{{font-family:'Inter';src:url('file://{FONTS}/inter-latin-{w}-normal.woff2');font-weight:{w}}}"
    for w in (600, 700, 800, 900):
        css += f"@font-face{{font-family:'Outfit';src:url('file://{FONTS}/outfit-latin-{w}-normal.woff2');font-weight:{w}}}"
    return css


CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Inter',sans-serif;-webkit-font-smoothing:antialiased}
.stage{position:relative;overflow:hidden}
/* Livre 3D */
.scene{position:absolute;perspective:2600px}
.book{position:relative;transform-style:preserve-3d}
.book .face{position:absolute;inset:0;background-size:cover;background-position:center;border-radius:2px 5px 5px 2px}
.book .front{transform:translateZ(calc(var(--t)/2));outline:1.5px solid rgba(255,255,255,.30)}
.book .front::after{content:"";position:absolute;inset:0;border-radius:inherit;
  background:linear-gradient(90deg,rgba(0,0,0,.38) 0%,rgba(255,255,255,.16) 1.4%,rgba(0,0,0,.12) 3%,rgba(255,255,255,0) 6%),
             linear-gradient(115deg,rgba(255,255,255,0) 40%,rgba(255,255,255,.10) 52%,rgba(255,255,255,0) 64%)}
.book .backf{transform:translateZ(calc(var(--t)/-2));background:#120C3A}
.book .spine{position:absolute;left:0;top:0;width:var(--t);height:100%;transform-origin:left center;
  transform:translateZ(calc(var(--t)/2)) rotateY(90deg);
  background:linear-gradient(90deg,#0E0930,#241A6B 45%,#1A1458);display:flex;align-items:center;justify-content:center}
.book .spine span{writing-mode:vertical-rl;transform:scaleX(-1) rotate(180deg);font:900 calc(var(--t)*.42) 'Outfit';letter-spacing:.12em;color:#E3DEFF;white-space:nowrap}
.book .pages{position:absolute;right:0;top:1.2%;width:var(--t);height:97.6%;transform-origin:right center;
  transform:translateZ(calc(var(--t)/2)) rotateY(90deg);
  background:repeating-linear-gradient(90deg,#FBFAF6 0 1.2px,#E2DFD6 1.2px 2.4px)}
.shadow{position:absolute;border-radius:50%;background:radial-gradient(ellipse at center,rgba(20,14,60,.45),rgba(20,14,60,0) 70%);filter:blur(6px)}
/* Verso posé derrière */
.verso{position:absolute;background-size:cover;border-radius:4px;outline:1.5px solid rgba(255,255,255,.35);box-shadow:0 30px 60px -18px rgba(18,12,58,.55),0 8px 18px rgba(18,12,58,.25)}
/* Fenêtres Excel */
.xl{position:absolute;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 22px 45px -14px rgba(10,40,25,.45),0 4px 10px rgba(0,0,0,.12);border:1px solid #D5E6DC}
.xl .bar{white-space:nowrap;overflow:hidden;background:linear-gradient(180deg,#21A366,#107C41);color:#fff;display:flex;align-items:center;gap:8px;padding:7px 10px;font:600 12px 'Inter'}
.xl .bar b{display:inline-flex;width:20px;height:20px;border-radius:4px;background:#fff;color:#107C41;align-items:center;justify-content:center;font:800 13px 'Outfit'}
.xl .bar i{margin-left:auto;font-style:normal;opacity:.85;letter-spacing:3px}
.xl .rib{height:9px;background:#F1F7F3;border-bottom:1px solid #DDEBE2}
.xl table{border-collapse:collapse;width:100%;font:500 10.5px 'Inter';color:#1F2A24}
.xl th{background:#EEEBFC;color:#241A6B;font-weight:700;text-align:left;padding:5px 6px;border:1px solid #E1E6E3}
.xl td{padding:4.5px 6px;border:1px solid #E7ECE9;white-space:nowrap}
.xl td.n{text-align:center;font-weight:600}
.xl .ci{background:#F7F8F7;color:#8A948E;font-weight:600;text-align:center;width:18px}
.r{background:#FBE0DC;color:#A93226}.o{background:#FCEFD2;color:#9A6A00}.g{background:#DDF2E5;color:#1E7A46}
/* Badge doré */
.badge{position:absolute}
.badge .t1{font:800 11px 'Inter';letter-spacing:.2em}
/* Pastilles */
.chip{display:inline-flex;align-items:center;gap:8px;border-radius:999px;font-weight:600;white-space:nowrap}
.chip b{font-family:'Outfit';font-weight:900}
"""


def book(x, y, w, t, rot=26, rotx=3, front="avant.png", spine="ASBL AUGMENTÉE"):
    h = w * 240 / 170
    return f"""
<div class="shadow" style="left:{x - w * .05}px;top:{y + h * .93}px;width:{w * 1.25}px;height:{h * .14}px"></div>
<div class="scene" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">
 <div class="book" style="--t:{t}px;width:{w}px;height:{h}px;transform:rotateY({rot}deg) rotateX({rotx}deg)">
  <div class="face backf"></div>
  <div class="pages"></div>
  <div class="spine"><span>{spine}</span></div>
  <div class="face front" style="background-image:url('{front}')"></div>
 </div>
</div>"""


def verso(x, y, w, rot):
    h = w * 240 / 170
    return f'<div class="verso" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background-image:url(\'arriere.png\');transform:rotate({rot}deg)"></div>'


SHEETS = {
    "risques": ("Registre_des_risques_IA.xlsx", ["Risque", "P", "I", "Score"],
                [["Données sensibles en ligne", "3", "5", ("15", "r")], ["PV mal retranscrit", "2", "4", ("8", "o")],
                 ["Doublon de paiement", "3", "4", ("12", "r")], ["Biais de tri", "2", "3", ("6", "o")], ["Perte de pièces", "1", "3", ("3", "g")]]),
    "matrice": ("Matrice_de_selection_IA.xlsx", ["Cas d'usage", "Valeur", "Faisab.", "Score"],
                [["Procès-verbaux assistés", "4", "5", ("4,15", "g")], ["Synthèse terrain", "4", "4", ("4,10", "g")],
                 ["Extraction factures", "4", "4", ("3,65", "o")], ["Tri des candidatures", "3", "3", ("2,45", "r")]]),
    "plan": ("Feuille_de_route_90_jours.xlsx", ["Action", "S1", "S5", "S9", "S13"],
             [["Diagnostic", ("■", "g"), "", "", ""], ["Politique IA", "", ("■", "g"), "", ""],
              ["Pilotes", "", ("■", "o"), ("■", "o"), ""], ["Décision", "", "", "", ("■", "r")]]),
}


def sheet(key, x, y, w, rot=0, z=5, rows_max=9):
    name, head, rows = SHEETS[key]
    th = "".join(f"<th>{h}</th>" for h in [""] + head)
    trs = ""
    for i, r in enumerate(rows[:rows_max], 1):
        tds = f'<td class="ci">{i + 1}</td>'
        for k, c in enumerate(r):
            if isinstance(c, tuple):
                tds += f'<td class="n {c[1]}">{c[0]}</td>'
            else:
                tds += f'<td class="{"n" if k else ""}">{c}</td>'
        trs += f"<tr>{tds}</tr>"
    return (f'<div class="xl" style="left:{x}px;top:{y}px;width:{w}px;transform:rotate({rot}deg);z-index:{z}">'
            f'<div class="bar"><b>X</b>{name}<i>• • •</i></div><div class="rib"></div><table><tr>{th}</tr>{trs}</table></div>')


def badge(x, y, d, rot=-10):
    n = 28
    pts = []
    for k in range(2 * n):
        r = d / 2 if k % 2 == 0 else d / 2 * 0.91
        a = math.pi * k / n
        pts.append(f"{d / 2 + r * math.cos(a):.1f},{d / 2 + r * math.sin(a):.1f}")
    return f"""
<div class="badge" style="left:{x}px;top:{y}px;width:{d}px;height:{d}px;transform:rotate({rot}deg);filter:drop-shadow(0 14px 22px rgba(120,80,0,.45)) drop-shadow(0 3px 5px rgba(80,50,0,.35));z-index:20">
<svg viewBox="0 0 {d} {d}" width="{d}" height="{d}" style="position:absolute;inset:0">
<defs>
 <linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1B8"/><stop offset=".28" stop-color="#F4C84A"/><stop offset=".55" stop-color="#D99A1C"/><stop offset=".78" stop-color="#F7D774"/><stop offset="1" stop-color="#B07412"/></linearGradient>
 <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE59A"/><stop offset=".5" stop-color="#E8AE2C"/><stop offset="1" stop-color="#C4861A"/></linearGradient>
 <radialGradient id="sh" cx=".32" cy=".25" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>
<polygon points="{' '.join(pts)}" fill="url(#gd)"/>
<circle cx="{d / 2}" cy="{d / 2}" r="{d * .40}" fill="url(#gi)" stroke="#FFF4C9" stroke-width="{d * .012}"/>
<circle cx="{d / 2}" cy="{d / 2}" r="{d * .355}" fill="none" stroke="#8A5A08" stroke-opacity=".55" stroke-width="{d * .006}" stroke-dasharray="{d * .012} {d * .012}"/>
<circle cx="{d / 2}" cy="{d / 2}" r="{d * .40}" fill="url(#sh)"/>
</svg>
<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#3A2300;text-align:center">
 <div style="font:800 {d * .07}px 'Inter';letter-spacing:.16em;margin-bottom:{d * .01}px">OFFRE SPÉCIALE</div>
 <div style="font:900 {d * .30}px/0.92 'Outfit';letter-spacing:-.02em;color:#2A1700;text-shadow:0 2px 0 rgba(255,240,190,.7)">-50<span style="font-size:{d * .16}px">%</span></div>
 <div style="font:700 {d * .062}px 'Inter';letter-spacing:.08em;margin-top:{d * .02}px">À DURÉE LIMITÉE</div>
</div></div>"""


def page(w, h, body, bg):
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>{faces()}{CSS}
.stage{{width:{w}px;height:{h}px;{bg}}}</style></head><body><div class="stage">{body}</div></body></html>"""


def network_dots(w, h, n, seed, col, op):
    import random
    rnd = random.Random(seed)
    pts = [(rnd.uniform(0, w), rnd.uniform(0, h)) for _ in range(n)]
    s = f'<svg style="position:absolute;inset:0" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
    for i, (x, y) in enumerate(pts):
        for (x2, y2) in sorted(pts, key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2)[1:3]:
            s += f'<line x1="{x:.0f}" y1="{y:.0f}" x2="{x2:.0f}" y2="{y2:.0f}" stroke="{col}" stroke-opacity="{op}" stroke-width="1"/>'
        s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="2.2" fill="{col}" fill-opacity="{op * 2}"/>'
    return s + "</svg>"


def vignette():
    W = H = 1000
    bg = ("background:radial-gradient(circle at 70% 55%,rgba(255,255,255,.95),rgba(255,255,255,0) 45%),"
          "radial-gradient(circle at 15% 90%,rgba(196,186,255,.55),rgba(196,186,255,0) 45%),"
          "linear-gradient(160deg,#F7F5FF 0%,#ECE8FD 55%,#DCD5FB 100%)")
    body = network_dots(W, H, 46, 5, "#5B4BD5", .10)
    body += """
<div style="position:absolute;left:56px;top:46px;right:56px;z-index:30">
 <div style="display:inline-block;font:700 14px 'Inter';letter-spacing:.2em;color:#5B4BD5;background:#fff;border:1.5px solid #CFC7F8;border-radius:999px;padding:8px 16px">ASSOCIATIONS · ONG · FONDATIONS</div>
 <div style="font:900 50px/1.04 'Outfit';color:#1B1352;margin-top:18px;letter-spacing:-.01em">Votre ASBL croule sous<br>l'administratif ?</div>
 <div style="font:600 23px/1.3 'Inter';color:#4B4470;margin-top:12px">Faites enfin travailler l'IA <span style="color:#5B4BD5">pour votre mission.</span></div>
</div>"""
    body += verso(70, 300, 330, -8)
    body += sheet("matrice", 40, 690, 360, -5, 6)
    body += sheet("risques", 170, 770, 350, 4, 7)
    body += book(470, 285, 405, 34, 24, 3)
    body += badge(770, 205, 205, 12)
    body += """
<div style="position:absolute;left:44px;top:640px;z-index:12;transform:rotate(-5deg)">
 <div style="font:800 15px 'Inter';letter-spacing:.14em;color:#fff;background:linear-gradient(90deg,#107C41,#21A366);border-radius:8px;padding:9px 14px;box-shadow:0 10px 20px -8px rgba(16,124,65,.6)">BONUS : 16 MODÈLES EXCEL INCLUS</div>
</div>
<div style="position:absolute;left:0;right:0;bottom:34px;display:flex;justify-content:flex-end;gap:12px;padding-right:46px;z-index:30">
 <span class="chip" style="font-size:16px;color:#1B1352;background:#fff;border:1.5px solid #D9D3FA;padding:10px 16px"><b style="color:#5B4BD5;font-size:20px">40</b> prompts prêts à l'emploi</span>
 <span class="chip" style="font-size:16px;color:#1B1352;background:#fff;border:1.5px solid #D9D3FA;padding:10px 16px"><b style="color:#5B4BD5;font-size:20px">10</b> études de cas</span>
</div>"""
    return page(W, H, body, bg)


def banniere():
    W, H = 1404, 520
    bg = ("background:radial-gradient(circle at 78% 50%,rgba(150,130,255,.55),rgba(150,130,255,0) 38%),"
          "radial-gradient(circle at 8% 0%,rgba(124,108,255,.40),rgba(124,108,255,0) 40%),"
          "linear-gradient(120deg,#110B38 0%,#1E1660 45%,#2A1F86 100%)")
    body = network_dots(W, H, 60, 9, "#B9B0FF", .14)
    body += """
<div style="position:absolute;left:64px;top:56px;width:690px;z-index:30;color:#fff">
 <div style="display:inline-block;font:700 13px 'Inter';letter-spacing:.2em;color:#E3DEFF;border:1.3px solid rgba(201,193,255,.7);border-radius:999px;padding:7px 15px;background:rgba(255,255,255,.06)">POUR LES ASBL, ONG ET FONDATIONS</div>
 <div style="font:900 54px/1.02 'Outfit';margin-top:20px;letter-spacing:-.01em">Moins d'administratif.<br><span style="background:linear-gradient(90deg,#E9E5FF,#B7AEFF 50%,#8FA7FF);-webkit-background-clip:text;background-clip:text;color:transparent">Plus de mission.</span></div>
 <div style="font:500 20px/1.45 'Inter';color:#DCD7FF;margin-top:16px;max-width:640px">La méthode pas à pas pour intégrer l'IA dans les processus de votre organisation, <b style="color:#fff">même sans informaticien ni gros budget.</b></div>
 <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">
  <span class="chip" style="font-size:14px;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(201,193,255,.45);padding:8px 14px"><b style="font-size:17px;color:#C9C1FF">22</b> modules</span>
  <span class="chip" style="font-size:14px;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(201,193,255,.45);padding:8px 14px"><b style="font-size:17px;color:#C9C1FF">40</b> prompts prêts à l'emploi</span>
  <span class="chip" style="font-size:14px;color:#fff;background:linear-gradient(90deg,#107C41,#21A366);padding:8px 14px"><b style="font-size:17px">+16</b> modèles Excel offerts</span>
 </div>
 <div style="display:inline-flex;align-items:center;gap:12px;margin-top:24px;font:800 18px 'Inter';color:#2A1700;background:linear-gradient(135deg,#FFF1B8,#F4C84A 35%,#D99A1C 70%,#F7D774);border-radius:12px;padding:14px 24px;box-shadow:0 14px 28px -10px rgba(240,180,40,.7)">Je profite de -50 % <span style="font-size:22px">→</span></div>
</div>"""
    body += ('<div style="position:absolute;left:790px;top:26px;width:588px;height:468px;border-radius:30px;'
             'background:radial-gradient(circle at 65% 45%,#FFFFFF 0%,rgba(255,255,255,0) 55%),linear-gradient(155deg,#F6F4FF 0%,#E7E2FD 55%,#D5CDFA 100%);'
             'box-shadow:0 30px 60px -20px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.6);overflow:hidden">'
             + network_dots(588, 468, 22, 4, "#5B4BD5", .10) + '</div>')
    body += verso(845, 64, 240, -8)
    body += sheet("plan", 806, 318, 262, -4, 8, 4)
    body += book(1065, 66, 262, 24, 24, 3)
    body += badge(1250, 8, 148, 12)
    return page(W, H, body, bg)


def main():
    os.makedirs(OUT, exist_ok=True)
    covers_sans_auteur()
    for name, html, w, h in (("vignette", vignette(), 1000, 1000), ("banniere", banniere(), 1404, 520)):
        hp = os.path.join(SRC, f"{name}.html")
        open(hp, "w", encoding="utf-8").write(html)
        png = os.path.join(OUT, f"{name}_ASBL_augmentee.png")
        shot(hp, png, w, h, 2)
        im = Image.open(png).convert("RGB")
        im.save(png.replace(".png", ".jpg"), quality=94, optimize=True, progressive=True)
        print(name, im.size)
    # Formats d'usage courant
    v = Image.open(os.path.join(OUT, "vignette_ASBL_augmentee.png")).convert("RGB")
    v.resize((1080, 1080), Image.LANCZOS).save(os.path.join(OUT, "vignette_ASBL_augmentee_1080.jpg"), quality=93)
    b = Image.open(os.path.join(OUT, "banniere_ASBL_augmentee.png")).convert("RGB")
    b.resize((1404, 520), Image.LANCZOS).save(os.path.join(OUT, "banniere_ASBL_augmentee_1404x520.jpg"), quality=93)


if __name__ == "__main__":
    main()
