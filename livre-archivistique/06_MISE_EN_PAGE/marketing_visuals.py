#!/usr/bin/env python3
"""Visuels de vente : vignette carrée (1600 x 1600) et bannière (2106 x 780).
Rendu Chromium (Playwright) : livres en 3D (recto devant, verso derrière), aperçus réels
des classeurs Excel, pastille dorée « -53 % ». Aucun nom d'auteur."""
import pathlib
import subprocess
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "08_MARKETING" / "build"
OUT = ROOT / "08_MARKETING"
FONTS = ROOT / "06_MISE_EN_PAGE" / "fonts"
NAVY, NAVYD, NAVY2, PAST, PASTM = "#0A1E3F", "#06132B", "#1F3A68", "#BFD3EC", "#8FB4E0"
MOUT, ORANGE, BORD, CREAM = "#D9A520", "#E07B39", "#7B1E30", "#FFF4DC"

def ff():
    out = []
    for w, n in [(300, "Light"), (400, "Regular"), (500, "Medium"), (600, "SemiBold"), (700, "Bold"), (800, "ExtraBold"), (900, "Black")]:
        out.append(f'@font-face{{font-family:Montserrat;font-weight:{w};src:url("file://{FONTS}/Montserrat{n}.ttf")}}')
    for w, n in [(400, "Regular"), (600, "SemiBold"), (700, "Bold")]:
        out.append(f'@font-face{{font-family:"Source Sans 3";font-weight:{w};src:url("file://{FONTS}/SourceSans3{n}.ttf")}}')
    out.append(f'@font-face{{font-family:"Source Sans 3";font-style:italic;src:url("file://{FONTS}/SourceSans3RegularItalic.ttf")}}')
    return "\n".join(out)

def book(img, w, ratio=297 / 210, t=34, rot=24, tilt=4, cls=""):
    """Livre 3D : face avant (image), dos (marine), tranche des pages, reflet."""
    h = round(w * ratio)
    return f'''<div class="book {cls}" style="width:{w}px;height:{h}px;transform:rotateY({rot}deg) rotateX({tilt}deg)">
  <div class="face front" style="background-image:url('file://{img}');transform:translateZ({t/2}px)"><div class="sheen"></div></div>
  <div class="face spine" style="width:{t}px;left:{(w-t)/2}px;transform:rotateY(-90deg) translateZ({w/2}px)"></div>
  <div class="face pages" style="width:{t}px;left:{(w-t)/2}px;top:6px;height:{h-12}px;transform:rotateY(90deg) translateZ({w/2 - 4}px)"></div>
  <div class="face top" style="height:{t}px;top:{(h-t)/2}px;transform:rotateX(90deg) translateZ({h/2}px)"></div>
  <div class="face back" style="transform:rotateY(180deg) translateZ({t/2}px)"></div>
</div>'''

def xl_window(img, name, w, rot, extra=""):
    return f'''<div class="xlwin" style="width:{w}px;transform:rotate({rot}deg);{extra}">
  <div class="xlbar"><span class="xlico"><i></i><i></i><i></i><i></i></span><span class="xlname">{name}</span><span class="xlbadge">XLSX</span></div>
  <img src="file://{img}" style="width:100%;display:block">
</div>'''

def seal(size, small=False):
    """Pastille dorée en étoile, dégradé métallique."""
    import math
    pts = []
    n = 24
    for i in range(n * 2):
        r = 100 if i % 2 == 0 else 90
        a = math.pi * i / n
        pts.append(f"{100 + r*math.cos(a):.2f},{100 + r*math.sin(a):.2f}")
    return f'''<svg class="seal" width="{size}" height="{size}" viewBox="0 0 200 200">
 <defs>
  <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1B8"/><stop offset=".28" stop-color="#E9BE4A"/><stop offset=".55" stop-color="#B8871C"/><stop offset=".78" stop-color="#F3D06B"/><stop offset="1" stop-color="#9C6E12"/></linearGradient>
  <linearGradient id="g2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#A97A16"/><stop offset=".5" stop-color="#F6DA7C"/><stop offset="1" stop-color="#B98A1E"/></linearGradient>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".45"/></filter>
 </defs>
 <polygon points="{' '.join(pts)}" fill="url(#g1)" filter="url(#sh)"/>
 <circle cx="100" cy="100" r="80" fill="url(#g2)"/>
 <circle cx="100" cy="100" r="73" fill="none" stroke="#7A5208" stroke-width="1.2" stroke-dasharray="2 3" opacity=".7"/>
 <text x="100" y="66" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="12.5" letter-spacing="2.2" fill="#4A3205">OFFRE SPÉCIALE</text>
 <text x="104" y="122" text-anchor="middle" font-family="Montserrat" font-weight="900" font-size="52" letter-spacing="-1.5" fill="#3A2603">-53<tspan font-size="30" dy="-16">%</tspan></text>
 <text x="100" y="146" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="12" letter-spacing="2.4" fill="#4A3205">DE RÉDUCTION</text>
</svg>'''

CSS = f'''{ff()}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:var(--W);height:var(--H);overflow:hidden;font-family:"Source Sans 3";color:white;
 background: radial-gradient(ellipse 60% 55% at var(--gx) var(--gy), rgba(224,123,57,.38), rgba(217,165,32,.12) 40%, rgba(10,30,63,0) 70%),
             radial-gradient(ellipse 120% 90% at 50% 0%, #10295A 0%, {NAVY} 45%, {NAVYD} 100%);}}
.stripe{{position:absolute;left:0;right:0;height:12px;display:flex}} .stripe i{{flex:1}}
.stage{{position:absolute}}
.pw{{position:absolute;perspective:2400px;perspective-origin:50% 40%;transform-style:preserve-3d}}
.book{{position:absolute;transform-style:preserve-3d}}
.face{{position:absolute;top:0;left:0;width:100%;height:100%;backface-visibility:hidden}}
.front{{background-size:cover;background-position:center;border-radius:2px 7px 7px 2px;box-shadow:inset 6px 0 10px rgba(0,0,0,.35)}}
.front::before{{content:"";position:absolute;left:10px;top:0;bottom:0;width:3px;background:rgba(255,255,255,.18)}}
.sheen{{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,0) 28%,rgba(255,255,255,0) 62%,rgba(255,255,255,.08) 78%,rgba(255,255,255,0) 100%)}}
.spine{{height:100%;background:linear-gradient(90deg,#071631,#14305C 45%,#0A1E3F)}}
.pages{{background:repeating-linear-gradient(90deg,#f4f1ea 0 2px,#e3ddd0 2px 3px);box-shadow:inset 0 0 6px rgba(0,0,0,.25)}}
.top{{width:100%;background:#e9e4d8}}
.back{{background:{NAVY}}}
.floor{{position:absolute;border-radius:50%;background:radial-gradient(ellipse at center,rgba(0,0,0,.6),rgba(0,0,0,0) 70%);filter:blur(6px)}}
.xlwin{{position:absolute;background:white;border-radius:12px;overflow:hidden;box-shadow:0 24px 50px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.25)}}
.xlbar{{display:flex;align-items:center;gap:12px;background:linear-gradient(#21804B,#18693B);color:white;padding:10px 14px;font:700 17px Montserrat}}
.xlico{{display:grid;grid-template-columns:1fr 1fr;gap:2px;width:22px;height:22px;background:white;border-radius:4px;padding:3px}}
.xlico i{{background:#21804B;border-radius:1px}}
.xlname{{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;font-size:16px}}
.xlbadge{{background:white;color:#18693B;border-radius:5px;padding:2px 8px;font:800 13px Montserrat;letter-spacing:.06em}}
.seal{{position:absolute;filter:drop-shadow(0 0 22px rgba(240,200,90,.35))}}
.k{{font:800 22px Montserrat;letter-spacing:.32em;color:{MOUT}}}
.chip{{display:inline-flex;align-items:center;gap:10px;background:rgba(31,58,104,.75);border:1.5px solid rgba(143,180,224,.55);border-radius:40px;padding:10px 22px;font:600 22px Montserrat;color:white;white-space:nowrap}}
.chip b{{display:inline-block;width:12px;height:12px;border-radius:3px}}
.ribbon{{position:absolute;background:linear-gradient(90deg,#21804B,#2E9A5C);color:white;font:800 25px Montserrat;letter-spacing:.04em;padding:12px 26px;border-radius:10px;box-shadow:0 12px 26px rgba(0,0,0,.45);white-space:nowrap}}
.ribbon small{{display:block;font:600 16px Montserrat;letter-spacing:.02em;opacity:.95;margin-top:2px}}
.dots{{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.08) 1.2px,transparent 1.6px);background-size:28px 28px;mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,black,transparent)}}
'''

def stripe(pos):
    cols = [NAVY2, PASTM, MOUT, ORANGE, BORD]
    return f'<div class="stripe" style="{pos}:0">' + "".join(f'<i style="background:{c}"></i>' for c in cols) + "</div>"

def square():
    W = H = 1600
    av, ar = B / "promo_avant.png", B / "promo_arriere.png"
    html = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}
:root{{--W:{W}px;--H:{H}px;--gx:58%;--gy:52%}}</style></head><body>
<div class="dots"></div>{stripe("top")}{stripe("bottom")}
<div style="position:absolute;left:0;right:0;top:56px;text-align:center">
 <div class="k">MANUEL PRATIQUE + 10 MODÈLES EXCEL</div>
 <div style="font:800 66px/1.08 Montserrat;margin-top:18px;letter-spacing:-.01em">Votre prochain audit<br>ne vous fera <span style="color:{MOUT}">plus peur.</span></div>
</div>
<div class="floor" style="left:250px;top:1255px;width:560px;height:70px"></div>
<div class="floor" style="left:640px;top:1290px;width:720px;height:90px"></div>
<div class="stage" style="left:0;top:0;width:{W}px;height:{H}px;perspective-origin:50% 45%">
 <div class="pw" style="left:250px;top:408px;width:540px;height:764px">{book(ar, 540, rot=-18, tilt=0, t=30)}</div>
 <div class="pw" style="left:690px;top:340px;width:640px;height:905px">{book(av, 640, rot=15, tilt=0, t=40)}</div>
</div>
{xl_window(B/'xl/crop_J.png', 'Annexe_J_Checklist_controle_interne.xlsx', 540, -6, 'left:56px;top:1020px')}
{xl_window(B/'xl/crop_Hs.png', 'Annexe_H_Diagnostic_archivistique.xlsx', 540, 4, 'left:350px;top:1090px')}
<div class="ribbon" style="left:60px;top:950px;transform:rotate(-4deg)">+ 10 MODÈLES EXCEL OFFERTS<small>Inventaire · Registre · Tableau de gestion · Checklist…</small></div>
{seal(330).replace('class="seal"', 'class="seal" style="left:1215px;top:258px;transform:rotate(10deg)"')}
<div style="position:absolute;right:60px;top:1288px;width:600px;text-align:right">
 <div style="font:800 17px Montserrat;letter-spacing:.3em;color:#D9A520">CE LIVRE EST POUR VOUS SI…</div>
 <div style="font:600 25px/1.4 'Source Sans 3';color:#EAF1FA;margin-top:8px">vous êtes assistant, comptable, RAF, RH, dirigeant ou responsable d'ASBL, et que <b style="color:white">vos documents vous échappent.</b></div>
</div>
<div style="position:absolute;left:0;right:0;bottom:44px;display:flex;justify-content:center;gap:14px">
 <span class="chip"><b style="background:{MOUT}"></b>Méthode pas à pas</span>
 <span class="chip"><b style="background:{ORANGE}"></b>10 cas pratiques</span>
 <span class="chip"><b style="background:#E07A8E"></b>60 QCM corrigés</span>
 <span class="chip"><b style="background:{PASTM}"></b>Prompts IA</span>
</div>
</body></html>'''
    return W, H, html

def banner():
    W, H = 2106, 780
    av, ar = B / "promo_avant.png", B / "promo_arriere.png"
    html = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}
:root{{--W:{W}px;--H:{H}px;--gx:76%;--gy:50%}}</style></head><body>
<div class="dots"></div>{stripe("top")}{stripe("bottom")}
<div style="position:absolute;left:96px;top:78px;width:1040px">
 <div class="k" style="font-size:21px">ARCHIVES · PREUVES · AUDITS · ASBL & ENTREPRISES</div>
 <div style="font:800 64px/1.08 Montserrat;margin-top:22px;letter-spacing:-.01em">Ne cherchez plus jamais un document <span style="color:{MOUT}">la veille d'un audit.</span></div>
 <div style="font:400 27px/1.42 'Source Sans 3';color:#DCE9F7;margin-top:22px;width:930px">La méthode complète pour organiser, protéger et retrouver chaque pièce de votre organisation, avec des outils prêts à l'emploi.</div>
 <div style="display:flex;gap:14px;margin-top:30px;flex-wrap:wrap">
  <span class="chip"><b style="background:{MOUT}"></b>Méthode pas à pas</span>
  <span class="chip"><b style="background:{ORANGE}"></b>10 cas pratiques</span>
  <span class="chip"><b style="background:#21804B"></b>10 modèles Excel</span>
 </div>
 <div style="display:inline-block;margin-top:34px;background:linear-gradient(180deg,#F0C14B,#D9A520 55%,#B8861B);color:#2A1C02;font:900 28px Montserrat;letter-spacing:.03em;padding:20px 40px;border-radius:14px;box-shadow:0 14px 30px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.5)">JE PROFITE DE −53 % <span style="font-weight:700">→</span></div>
</div>
<div class="floor" style="left:1270px;top:690px;width:430px;height:56px"></div>
<div class="floor" style="left:1560px;top:705px;width:520px;height:66px"></div>
<div class="stage" style="left:0;top:0;width:{W}px;height:{H}px;perspective-origin:75% 45%">
 <div class="pw" style="left:1290px;top:132px;width:390px;height:552px">{book(ar, 390, rot=-18, tilt=0, t=24)}</div>
 <div class="pw" style="left:1600px;top:86px;width:445px;height:629px">{book(av, 445, rot=15, tilt=0, t=30)}</div>
</div>
{xl_window(B/'xl/crop_Hs.png', 'Annexe_H_Diagnostic_archivistique.xlsx', 370, -6, 'left:1150px;top:452px')}
<div class="ribbon" style="left:1150px;top:396px;transform:rotate(-5deg);font-size:20px;padding:10px 20px">+ 10 MODÈLES EXCEL OFFERTS</div>
{seal(240).replace('class="seal"', 'class="seal" style="left:1835px;top:34px;transform:rotate(12deg)"')}
</body></html>'''
    return W, H, html

def render(name, W, H, html):
    p = B / f"{name}.html"; p.write_text(html)
    png = OUT / f"{name}.png"
    subprocess.run(["node", str(pathlib.Path(__file__).parent / "shot.js"), str(p), str(png), str(W), str(H)], check=True)
    Image.open(png).convert("RGB").save(OUT / f"{name}.jpg", quality=95, optimize=True, subsampling=0)
    print("ok", name, W, H)

if __name__ == "__main__":
    render("Vignette_carree_1600x1600", *square())
    render("Banniere_2106x780", *banner())
