# -*- coding: utf-8 -*-
"""Petite bibliothèque de mise en page pour python-pptx (charte de la formation)."""
import os, re, hashlib
import cairosvg
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from content import *
from deco import DECO
import icons
from lxml import etree
from pptx.enum.dml import MSO_LINE

HERE = os.path.dirname(os.path.abspath(__file__))
ICON_DIR = os.path.join(HERE, "assets", "icons_ph")
CACHE = os.path.join(HERE, "build", "icons_png"); os.makedirs(CACHE, exist_ok=True)
TITLE_FONT = "Montserrat"; BODY_FONT = "Inter"

def rgb(h): return RGBColor.from_string(h)

def icon_png(name, color=NAVY, px=384, stroke=2, accent=None):
    out = os.path.join(CACHE, f"{name}_{color}_{accent}_{px}.png")
    if not os.path.exists(out):
        cairosvg.svg2png(bytestring=icons.svg(name, color, accent=accent).encode(), write_to=out, output_width=px, output_height=px)
    return out

SVG_URI = "{96DAC541-7B7A-43D3-8B79-37D633B846F1}"
ASVG = "http://schemas.microsoft.com/office/drawing/2016/SVG/main"
_SVG_PARTS = {}

def attach_svg(pic, slide, name, color, accent=None):
    """Ajoute la version vectorielle (SVG) de l'icône : PowerPoint 2016+ l'affiche en vectoriel,
    la recolore et peut la convertir en formes ; l'image PNG reste en secours."""
    from pptx.opc.package import Part
    from pptx.opc.packuri import PackURI
    from pptx.opc.constants import RELATIONSHIP_TYPE as RT
    key = (name, color, accent)
    if key not in _SVG_PARTS:
        data = icons.svg(name, color, accent=accent).encode()
        _SVG_PARTS[key] = Part(PackURI(f"/ppt/media/icon{len(_SVG_PARTS) + 1:03d}.svg"), "image/svg+xml", slide.part.package, data)
    rid = slide.part.relate_to(_SVG_PARTS[key], RT.IMAGE)
    blip = pic._element.find(".//" + qn("a:blip"))
    ext_lst = blip.makeelement(qn("a:extLst"), {})
    ext = ext_lst.makeelement(qn("a:ext"), {"uri": SVG_URI})
    sb = etree.SubElement(ext, f"{{{ASVG}}}svgBlip", nsmap={"asvg": ASVG})
    sb.set(qn("r:embed"), rid)
    ext_lst.append(ext); blip.append(ext_lst)
    return pic

class Deck:
    def __init__(self):
        self.prs = Presentation()
        self.prs.slide_width = Inches(13.333); self.prs.slide_height = Inches(7.5)
        self.blank = self.prs.slide_layouts[6]
        self.notes = []
        self.count = 0
        self.static = {}; self.titles = {}; self.trans = {}

    # ------------------------------------------------------------ primitives
    def new(self, bg=WHITE, trans="push"):
        s = self.prs.slides.add_slide(self.blank)
        self.count += 1
        self.static[s.slide_id] = set(); self.titles[s.slide_id] = []; self.trans[s.slide_id] = trans
        self.fix(s, self.rect(s, 0, 0, 13.333, 7.5, fill=bg))
        if bg == NAVY:
            self.fix(s, s.shapes.add_picture(DECO["orbits_dark"], Inches(6.2), Inches(0), Inches(7.0), Inches(7.5)))
        return s

    def fix(self, s, sh):
        """Marque une forme comme décor fixe (non animée)."""
        self.static[s.slide_id].add(sh.shape_id); return sh

    def as_title(self, s, *shapes):
        for sh in shapes: self.titles[s.slide_id].append(sh.shape_id)

    def rect(self, s, x, y, w, h, fill=None, line=None, lw=1, shape=MSO_SHAPE.RECTANGLE, radius=None, shadow=False):
        sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
        if fill: sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
        else: sh.fill.background()
        if line: sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
        else: sh.line.fill.background()
        if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
            sh.adjustments[0] = radius
        if not shadow:   # aplat net, sans ombre portée (style « flat » du modèle)
            sp = sh._element.spPr
            ef = sp.makeelement(qn("a:effectLst"), {}); sp.append(ef)
            st = sh._element.find(qn("p:style"))
            if st is not None: sh._element.remove(st)
        sh.text_frame.text = ""
        return sh

    def rrect(self, s, x, y, w, h, fill=WHITE, line=None, lw=1, radius=0.08):
        return self.rect(s, x, y, w, h, fill=fill, line=line, lw=lw, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=radius)

    def circle(self, s, x, y, d, fill=NAVY, line=None, text=None, color=WHITE, size=14, font=TITLE_FONT, bold=True):
        sh = self.rect(s, x, y, d, d, fill=fill, line=line, shape=MSO_SHAPE.OVAL)
        if text is not None:
            tf = sh.text_frame; tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
            tf.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
            r = p.add_run(); r.text = text; self._fmt(r, size, bold, color, font)
        return sh

    def _fmt(self, r, size, bold, color, font, italic=False):
        # échelle typographique minimale pour la projection : aucun texte sous 11 pt
        size = size + 1.5 if size <= 10 else (size + 1 if size < 13 else size)
        f = r.font; f.size = Pt(size); f.bold = bold; f.italic = italic; f.color.rgb = rgb(color); f.name = font
        rPr = r._r.get_or_add_rPr()
        for tag in ("a:latin", "a:ea", "a:cs"):
            el = rPr.find(qn(tag))
            if el is None: el = rPr.makeelement(qn(tag), {}); rPr.append(el)
            el.set("typeface", font)

    def text(self, s, x, y, w, h, content, size=16, color=INK, bold=False, font=BODY_FONT, align="l",
             anchor="t", spacing=1.1, italic=False, margin=0.02, bullets=False, para_space=4):
        """content: str (\n = paragraph) ou liste de paragraphes ; chaque paragraphe = str ou liste de runs
        (texte, dict(options)). Préfixe '•' pour puce."""
        tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = tb.text_frame; tf.word_wrap = True
        tf.margin_left = tf.margin_right = Inches(margin); tf.margin_top = tf.margin_bottom = Inches(0.01)
        tf.vertical_anchor = {"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[anchor]
        bodyPr = tf._txBody.find(qn("a:bodyPr"))
        for c in list(bodyPr): bodyPr.remove(c)
        paras = content.split("\n") if isinstance(content, str) else content
        for i, para in enumerate(paras):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.alignment = {"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[align]
            p.line_spacing = spacing
            if i > 0: p.space_before = Pt(para_space)
            runs = para if isinstance(para, list) else [para]
            for run in runs:
                if isinstance(run, tuple): t, o = run
                else: t, o = run, {}
                r = p.add_run(); r.text = t
                self._fmt(r, o.get("size", size), o.get("bold", bold), o.get("color", color), o.get("font", font), o.get("italic", italic))
        return tb

    def icon(self, s, name, x, y, size, color=NAVY, stroke=2, accent=None):
        pic = s.shapes.add_picture(icon_png(name, color, accent=accent), Inches(x), Inches(y), Inches(size), Inches(size))
        return attach_svg(pic, s, name, color, accent)

    def icon_badge(self, s, name, x, y, d, bg=TEAL, color=WHITE, ratio=0.55):
        self.circle(s, x, y, d, fill=bg)
        isz = d * ratio
        self.icon(s, name, x + (d - isz) / 2, y + (d - isz) / 2, isz, color)

    def line(self, s, x1, y1, x2, y2, color=GOLD, w=1.5, dotted=False):
        c = s.shapes.add_connector(1, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
        c.line.color.rgb = rgb(color); c.line.width = Pt(w)
        if dotted: c.line.dash_style = MSO_LINE.ROUND_DOT
        return c

    def arrow(self, s, x, y, w, h, fill=GOLD):
        return self.rect(s, x, y, w, h, fill=fill, shape=MSO_SHAPE.RIGHT_ARROW)

    def set_notes(self, s, notes):
        s.notes_slide.notes_text_frame.text = notes

    # ------------------------------------------------------------ gabarits
    def header(self, s, kicker, title, chapter=None, dark=False):
        """Bandeau du modèle : bloc plein (bleu nuit / rose en alternance) + bande graphique, titre fort, souligné rose."""
        navy_block = self.count % 2 == 1
        self.fix(s, self.rect(s, 0, 0, 4.9, 0.5, fill=NAVY if navy_block else ROSE))
        self.fix(s, s.shapes.add_picture(DECO[f"strip{self.count % 5}"], Inches(4.9), Inches(0), Inches(8.433), Inches(0.5)))
        self.fix(s, self.text(s, 0.6, 0.09, 4.2, 0.34, kicker.upper(), size=10, color=CREAM if navy_block else NAVY, bold=True, font=TITLE_FONT, anchor="m"))
        t = self.text(s, 0.6, 0.62, 12.2, 0.72, title, size=26, color=WHITE if dark else NAVY, bold=True, font=TITLE_FONT, spacing=1.0)
        b = self.rect(s, 0.64, 1.38, 0.95, 0.07, fill=ROSE)
        self.as_title(s, t, b)

    def footer(self, s, dark=False):
        col = "9C8F8C" if not dark else "B9AFAE"
        self.fix(s, self.text(s, 11.2, 7.04, 1.53, 0.32, str(self.count), size=10.5, color=NAVY if not dark else CREAM, bold=True, font=TITLE_FONT, align="r"))

    def chat_window(self, s, x, y, w, h, title="Assistant IA"):
        self.rrect(s, x, y, w, h, fill=WHITE, line="E3D6C8", lw=1, radius=0.03)
        self.rect(s, x + 0.02, y + 0.02, w - 0.04, 0.42, fill=LIGHT)
        for i, c in enumerate(["E46A5E", "E9B949", "5BB974"]):
            self.circle(s, x + 0.2 + i * 0.22, y + 0.15, 0.13, fill=c)
        self.text(s, x + 0.9, y + 0.08, w - 1.2, 0.3, title, size=10, color=MUTED, bold=True, font=TITLE_FONT)

    def bubble_user(self, s, x, y, w, h, txt, size=11.5):
        self.rrect(s, x, y, w, h, fill=NAVY, radius=0.12)
        self.text(s, x + 0.18, y + 0.1, w - 0.36, h - 0.2, txt, size=size, color=WHITE, anchor="m")

    def bubble_ai(self, s, x, y, w, h, txt, size=11, mono=False):
        self.icon_badge(s, "sparkles", x, y, 0.38, bg=TEAL)
        self.rrect(s, x + 0.5, y, w - 0.5, h, fill=LIGHT, radius=0.06)
        self.text(s, x + 0.68, y + 0.1, w - 0.86, h - 0.2, txt, size=size, color=INK, anchor="t", spacing=1.05)

    # ------------------------------------------------------------ animations
    def save(self, path):
        for s in self.prs.slides:
            apply_motion(s, self.trans.get(s.slide_id, "push"), self.static.get(s.slide_id, set()), self.titles.get(s.slide_id, []))
        self.prs.save(path)


# =====================================================================================
# Transitions entre diapositives et animations d'entrée (XML PresentationML standard)
# =====================================================================================
PNS = "http://schemas.openxmlformats.org/presentationml/2006/main"
TRANSITIONS = {   # type -> (vitesse, élément XML)
    "fade":  ("slow", '<p:fade/>'),
    "push":  ("med",  '<p:push dir="u"/>'),
    "split": ("slow", '<p:split orient="vert" dir="out"/>'),
    "wipe":  ("med",  '<p:wipe dir="r"/>'),
    "cover": ("med",  '<p:cover dir="l"/>'),
}

def _bbox(sh):
    return (sh.left or 0, sh.top or 0, (sh.left or 0) + (sh.width or 0), (sh.top or 0) + (sh.height or 0))

def _overlap(a, b, tol=Inches(0.02)):
    return min(a[2], b[2]) - max(a[0], b[0]) > tol and min(a[3], b[3]) - max(a[1], b[1]) > tol

def motion_groups(slide, static, titles, max_groups=7):
    shapes = [sh for sh in slide.shapes if sh.shape_id not in static and sh.shape_id not in titles]
    # regroupe les formes qui se chevauchent (une carte + son texte + son icône = un bloc)
    parent = list(range(len(shapes)))
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    boxes = [_bbox(sh) for sh in shapes]
    for i in range(len(shapes)):
        for j in range(i + 1, len(shapes)):
            if _overlap(boxes[i], boxes[j]): parent[find(i)] = find(j)
    groups = {}
    for i, sh in enumerate(shapes): groups.setdefault(find(i), []).append(i)
    ordered = sorted(groups.values(), key=lambda g: (round(min(boxes[i][1] for i in g) / Inches(0.35)), min(boxes[i][0] for i in g)))
    ordered = [[shapes[i].shape_id for i in sorted(g)] for g in ordered]
    if len(ordered) > max_groups:   # fusionne en blocs consécutifs pour garder une animation courte
        k = len(ordered); merged = []
        for n in range(max_groups):
            a, b = n * k // max_groups, (n + 1) * k // max_groups
            merged.append([x for g in ordered[a:b] for x in g])
        ordered = merged
    return ordered

class _Ids:
    def __init__(self): self.n = 2
    def __call__(self): self.n += 1; return self.n

def _vis(spid, ids):
    return (f'<p:set><p:cBhvr><p:cTn id="{ids()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
            f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
            f'<p:to><p:strVal val="visible"/></p:to></p:set>')

def _effect(spid, kind, node, ids, grp, dur):
    cid = ids()
    g = ' grpId="0"' if grp else ""
    if kind == "wipe":   # Balayage depuis la gauche
        head = f'<p:cTn id="{cid}" presetID="22" presetClass="entr" presetSubtype="8" fill="hold"{g} nodeType="{node}">'
        body = _vis(spid, ids) + (f'<p:animEffect transition="in" filter="wipe(left)"><p:cBhvr><p:cTn id="{ids()}" dur="{dur}"/>'
                                  f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>')
    else:                # Flottant entrant (fondu + légère montée)
        head = f'<p:cTn id="{cid}" presetID="42" presetClass="entr" presetSubtype="0" fill="hold"{g} nodeType="{node}">'
        body = _vis(spid, ids) + (f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{ids()}" dur="{dur}"/>'
                                  f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>')
        for attr, a, b in (("ppt_x", "#ppt_x", "#ppt_x"), ("ppt_y", "#ppt_y+.06", "#ppt_y")):
            body += (f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{ids()}" dur="{dur}" fill="hold"/>'
                     f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>{attr}</p:attrName></p:attrNameLst></p:cBhvr>'
                     f'<p:tavLst><p:tav tm="0"><p:val><p:strVal val="{a}"/></p:val></p:tav>'
                     f'<p:tav tm="100000"><p:val><p:strVal val="{b}"/></p:val></p:tav></p:tavLst></p:anim>')
    return f'<p:par>{head}<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{body}</p:childTnLst></p:cTn></p:par>'

def apply_motion(slide, trans, static, titles):
    sld = slide._element
    for tag in ("transition", "timing"):
        for el in sld.findall(f"{{{PNS}}}{tag}"): sld.remove(el)
    spd, el = TRANSITIONS[trans]
    sld.append(etree.fromstring(f'<p:transition xmlns:p="{PNS}" spd="{spd}">{el}</p:transition>'))

    kinds = {sh.shape_id: sh._element.tag.split("}")[1] for sh in slide.shapes}
    steps = []
    if titles: steps.append(("wipe", titles, 500))
    steps += [("float", g, 450) for g in motion_groups(slide, static, titles)]
    if not steps: return
    ids = _Ids(); delay = 0; pars = []; animated = []
    for kind, group, dur in steps:
        effs = "".join(_effect(spid, kind, "afterEffect" if k == 0 else "withEffect", ids, kinds[spid] == "sp", dur)
                       for k, spid in enumerate(group))
        pars.append(f'<p:par><p:cTn id="{ids()}" fill="hold"><p:stCondLst><p:cond delay="{delay}"/></p:stCondLst>'
                    f'<p:childTnLst>{effs}</p:childTnLst></p:cTn></p:par>')
        animated += group; delay += dur
    bp = "".join(f'<p:bldP spid="{i}" grpId="0" animBg="1"/>' for i in dict.fromkeys(animated) if kinds[i] == "sp")
    bld = f"<p:bldLst>{bp}</p:bldLst>" if bp else ""
    # les identifiants doivent être croissants dans l'ordre du document : on renumérote
    xml = (f'<p:timing xmlns:p="{PNS}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
           f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
           f'<p:par><p:cTn id="0" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst>'
           f'<p:childTnLst>{"".join(pars)}</p:childTnLst></p:cTn></p:par>'
           f'</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
           f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
           f'</p:childTnLst></p:cTn></p:par></p:tnLst>'
           + bld
           + '</p:timing>')
    tm = etree.fromstring(xml)
    for n, ctn in enumerate(tm.iter(f"{{{PNS}}}cTn"), start=1): ctn.set("id", str(n))
    sld.append(tm)
