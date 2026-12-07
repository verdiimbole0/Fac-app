# -*- coding: utf-8 -*-
"""Éléments décoratifs de la charte (bandeaux, motif « orbites ») générés en PNG.
Utilisés par le PowerPoint et les PDF pour une identité visuelle commune."""
import os, math, random
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "build", "deco"); os.makedirs(OUT, exist_ok=True)

def _png(name, svg, w, h):
    p = os.path.join(OUT, name)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=p, output_width=w, output_height=h)
    return p

def arc_path(cx, cy, r, a0, a1):
    x0, y0 = cx + r * math.cos(math.radians(a0)), cy + r * math.sin(math.radians(a0))
    x1, y1 = cx + r * math.cos(math.radians(a1)), cy + r * math.sin(math.radians(a1))
    large = 1 if (a1 - a0) % 360 > 180 else 0
    return f"M{x0:.1f},{y0:.1f} A{r},{r} 0 {large} 1 {x1:.1f},{y1:.1f}"

def orbits(name, color, w=1400, h=1500, opacity=1.0):
    """Grand motif d'arcs concentriques (orbites), à placer en filigrane à droite."""
    cx, cy = w * 0.62, h * 0.5
    arcs = [(640, 200, 470, 150), (470, 25, 265, 110), (300, 215, 470, 80), (150, 40, 250, 46)]
    paths = "".join(f'<path d="{arc_path(cx, cy, r, a0, a1)}" fill="none" stroke="#{color}" stroke-width="{sw}" stroke-linecap="round"/>'
                    for r, a0, a1, sw in arcs)
    dots = f'<circle cx="{cx + 470 * math.cos(math.radians(25)):.0f}" cy="{cy + 470 * math.sin(math.radians(25)):.0f}" r="34" fill="#{color}"/>'
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><g opacity="{opacity}">{paths}{dots}</g></svg>'
    return _png(name, svg, w, h)

def strip(name, k, w=2520, h=126):
    """Bandeau décoratif (équivalent « photo » du modèle) : 5 variantes graphiques."""
    rnd = random.Random(k)
    if k == 0:   # bleu, bulles de conversation
        bg = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#4E6CA8"/><stop offset="1" stop-color="#9BB1DE"/></linearGradient>'
        el = "".join(f'<circle cx="{rnd.randint(0, w)}" cy="{rnd.randint(-20, h + 20)}" r="{rnd.randint(18, 70)}" fill="#fff" opacity="{rnd.uniform(.06, .16):.2f}"/>' for _ in range(26))
        for i in range(7):
            x = 180 + i * 340 + rnd.randint(-40, 40); y = rnd.randint(18, 50); bw = rnd.randint(120, 190)
            col = ["FFFFFF", "F3DCD2", "00234F"][i % 3]; op = 0.9 if col != "00234F" else 0.75
            el += f'<rect x="{x}" y="{y}" width="{bw}" height="46" rx="23" fill="#{col}" opacity="{op}"/>'
            for j in range(3):
                el += f'<rect x="{x + 22}" y="{y + 13 + j * 8}" width="{bw - 50 - j * 25}" height="4" rx="2" fill="#{"4E6CA8" if col != "00234F" else "F3DCD2"}" opacity=".7"/>'
    elif k == 1:  # rose, grille de points et cercles
        bg = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#D59B8F"/><stop offset="1" stop-color="#F4DFD6"/></linearGradient>'
        el = "".join(f'<circle cx="{x}" cy="{y}" r="3" fill="#00234F" opacity=".28"/>' for x in range(30, w, 42) for y in range(20, h, 30))
        for i in range(9):
            x = rnd.randint(0, w); r = rnd.randint(40, 110)
            el += f'<circle cx="{x}" cy="{rnd.randint(0, h)}" r="{r}" fill="none" stroke="#{["FFFFFF", "00234F", "4E6CA8"][i % 3]}" stroke-width="{rnd.choice([3, 5, 8])}" opacity=".55"/>'
    elif k == 2:  # collage de papiers
        bg = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#F6ECE3"/><stop offset="1" stop-color="#EAD7C4"/></linearGradient>'
        el = ""
        for i in range(16):
            x = rnd.randint(-80, w); y = rnd.randint(-60, 70); ww = rnd.randint(160, 360); hh = rnd.randint(90, 170)
            col = rnd.choice(["C98A7E", "4E6CA8", "00234F", "FFFFFF", "D9A79C", "8EA6D8", "F3DCD2"])
            el += (f'<g transform="rotate({rnd.uniform(-28, 28):.1f} {x + ww / 2} {y + hh / 2})"><rect x="{x + 6}" y="{y + 8}" width="{ww}" height="{hh}" fill="#000" opacity=".08"/>'
                   f'<rect x="{x}" y="{y}" width="{ww}" height="{hh}" fill="#{col}"/>'
                   + "".join(f'<rect x="{x + 18}" y="{y + 20 + j * 14}" width="{ww * rnd.uniform(.35, .7):.0f}" height="5" fill="#{"FFFFFF" if col in ("00234F", "4E6CA8", "C98A7E") else "00234F"}" opacity=".35"/>' for j in range(3)) + "</g>")
    elif k == 3:  # réseau neuronal sur bleu nuit
        bg = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#0E3263"/><stop offset="1" stop-color="#4E6CA8"/></linearGradient>'
        pts = [(rnd.randint(0, w), rnd.randint(8, h - 8)) for _ in range(70)]
        el = ""
        for i, (x, y) in enumerate(pts):
            for (x2, y2) in pts[i + 1:]:
                if (x - x2) ** 2 + (y - y2) ** 2 < 150 ** 2:
                    el += f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="#F3DCD2" stroke-width="1.6" opacity=".35"/>'
        el += "".join(f'<circle cx="{x}" cy="{y}" r="{rnd.choice([4, 5, 7, 9])}" fill="#{rnd.choice(["F3DCD2", "C98A7E", "FFFFFF"])}"/>' for x, y in pts)
    else:         # lavande, étincelles
        bg = '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#7C6FB0"/><stop offset="1" stop-color="#C9BEE4"/></linearGradient>'
        el = ""
        for i in range(30):
            x = rnd.randint(0, w); y = rnd.randint(10, h - 10); s = rnd.randint(8, 26)
            el += (f'<path d="M{x},{y - s} Q{x},{y} {x + s},{y} Q{x},{y} {x},{y + s} Q{x},{y} {x - s},{y} Q{x},{y} {x},{y - s}Z" '
                   f'fill="#{rnd.choice(["FFFFFF", "F3DCD2", "00234F"])}" opacity="{rnd.uniform(.45, .9):.2f}"/>')
        el += "".join(f'<rect x="{rnd.randint(0, w)}" y="{rnd.randint(-20, h)}" width="{rnd.randint(140, 300)}" height="{rnd.randint(30, 60)}" rx="8" fill="#fff" opacity=".12" transform="rotate(-18)"/>' for _ in range(8))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><defs>{bg}</defs>'
           f'<rect width="{w}" height="{h}" fill="url(#g)"/>{el}</svg>')
    return _png(name, svg, w, h)

def build_all():
    paths = {"orbits_dark": orbits("orbits_dark.png", "001A3D"), "orbits_light": orbits("orbits_light.png", "EFE2D4")}
    for k in range(5):
        paths[f"strip{k}"] = strip(f"strip{k}.png", k)
        paths[f"stripA4_{k}"] = strip(f"stripA4_{k}.png", k, w=1600, h=200)
    return paths

DECO = build_all()
