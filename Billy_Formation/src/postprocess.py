"""Post-traitement du PPTX généré par pptxgenjs.

Ajoute ce que pptxgenjs ne sait pas écrire :
  1. de vrais liens internes (clic sur une forme -> saut vers une diapositive) pour toute forme
     dont le nom commence par  nav_<numéro de diapositive>_ ;
  2. des animations PowerPoint natives :
       - séquences interactives (déclencheur = clic sur une forme précise) : apparition en fondu,
         zoom ou balayage, et disparition des autres réponses (quiz, diagnostic, décision, 100 USD) ;
       - séquence principale « au clic » (parcours d'une commande, étape par étape) ;
  3. une transition en fondu sur chaque diapositive ;
  4. la langue française (fr-FR) sur tous les textes, pour la vérification orthographique.

Usage : python3 postprocess.py entree.pptx anims.json sortie.pptx
Le XML est modifié en texte (pas de réécriture ElementTree, qui corromprait les espaces de noms).
"""
import json
import re
import sys
import zipfile

SRC, ANIMS, DST = sys.argv[1], sys.argv[2], sys.argv[3]
anims = json.load(open(ANIMS, encoding="utf-8"))

zin = zipfile.ZipFile(SRC)
files = {n: zin.read(n) for n in zin.namelist()}
infos = {i.filename: i for i in zin.infolist()}
zin.close()

slide_names = sorted([n for n in files if re.match(r"ppt/slides/slide\d+\.xml$", n)], key=lambda s: int(re.findall(r"\d+", s)[0]))
report = {"links": 0, "interactive": 0, "main_clicks": 0, "slides": len(slide_names)}


def shape_ids(xml):
    """nom de forme -> (id, est_une_forme_texte)"""
    out = {}
    for m in re.finditer(r'<p:(sp|pic)>\s*<p:nv(?:Sp|Pic)Pr>\s*<p:cNvPr id="(\d+)" name="([^"]+)"', xml):
        out[m.group(3)] = (m.group(2), m.group(1) == "sp")
    return out


class Timing:
    def __init__(self, ids):
        self.n = 2  # 1 = racine
        self.ids = ids
        self.grp = {}
        self.bld = []

    def nid(self):
        self.n += 1
        return self.n

    def grp_for(self, spid, is_sp):
        g = self.grp.get(spid, -1) + 1
        self.grp[spid] = g
        if is_sp:
            self.bld.append((spid, g))
        return g

    def sp(self, name):
        if name not in self.ids:
            raise KeyError(f"forme introuvable : {name}")
        return self.ids[name]

    def set_vis(self, spid, val):
        return (f'<p:set><p:cBhvr><p:cTn id="{self.nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
                f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:to><p:strVal val="{val}"/></p:to></p:set>')

    def anim_scale(self, spid, attr):
        return (f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{self.nid()}" dur="450" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'
                f'<p:attrNameLst><p:attrName>{attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst>'
                f'<p:tav tm="0"><p:val><p:strVal val="#{attr}*0.85"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#{attr}"/></p:val></p:tav></p:tavLst></p:anim>')

    def effect(self, name, kind, node_type):
        spid, is_sp = self.sp(name)
        g = self.grp_for(spid, is_sp)
        if kind == "hide":
            body = self.set_vis(spid, "hidden")
            return (f'<p:par><p:cTn id="{self.nid()}" presetID="1" presetClass="exit" presetSubtype="0" fill="hold" grpId="{g}" nodeType="{node_type}">'
                    f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{body}</p:childTnLst></p:cTn></p:par>')
        cid = self.nid()
        if kind == "wipe":
            preset, sub = 22, 8
            body = self.set_vis(spid, "visible") + f'<p:animEffect transition="in" filter="wipe(left)"><p:cBhvr><p:cTn id="{self.nid()}" dur="600"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
        elif kind == "zoom":
            preset, sub = 53, 16
            body = (self.set_vis(spid, "visible") + self.anim_scale(spid, "ppt_w") + self.anim_scale(spid, "ppt_h")
                    + f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{self.nid()}" dur="450"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>')
        else:  # fade
            preset, sub = 10, 0
            body = self.set_vis(spid, "visible") + f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{self.nid()}" dur="500"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
        return (f'<p:par><p:cTn id="{cid}" presetID="{preset}" presetClass="entr" presetSubtype="{sub}" fill="hold" grpId="{g}" nodeType="{node_type}">'
                f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{body}</p:childTnLst></p:cTn></p:par>')

    def group(self, effects_xml, start_conds='<p:cond delay="0"/>'):
        a, b = self.nid(), self.nid()
        return (f'<p:par><p:cTn id="{a}" fill="hold"><p:stCondLst>{start_conds}</p:stCondLst><p:childTnLst>'
                f'<p:par><p:cTn id="{b}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{effects_xml}</p:childTnLst></p:cTn></p:par>'
                f'</p:childTnLst></p:cTn></p:par>')


def build_timing(spec, ids):
    t = Timing(ids)
    main_groups = []
    # Formes qui seront masquées/affichées par plusieurs déclencheurs : on les masque toutes dès l'ouverture
    # (effet « après la précédente » au début de la séquence principale) pour un état initial sans ambiguïté.
    auto_hide = []
    for tr in spec.get("triggers", []):
        if tr.get("hide"):
            for n in tr["show"]:
                if n not in auto_hide and not n.startswith("seg_"):
                    auto_hide.append(n)
    if auto_hide:
        eff = "".join(t.effect(n, "hide", "afterEffect" if i == 0 else "withEffect") for i, n in enumerate(auto_hide))
        main_groups.append(t.group(eff, '<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'))
    for step in spec.get("main", []):
        eff = "".join(t.effect(n, "fade", "clickEffect" if i == 0 else "withEffect") for i, n in enumerate(step))
        main_groups.append(t.group(eff, '<p:cond delay="indefinite"/>'))
        report["main_clicks"] += 1
    main_xml = ""
    if main_groups:
        main_xml = (f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>{"".join(main_groups)}</p:childTnLst></p:cTn>'
                    '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
                    '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>')
    inter = []
    for tr in spec.get("triggers", []):
        for trig in tr["trigger"]:
            tid, _ = t.sp(trig)
            effs = []
            first = True
            for n in tr["show"]:
                kind = (tr.get("showEffects") or {}).get(n, tr.get("effect", "fade"))
                effs.append(t.effect(n, kind, "clickEffect" if first else "withEffect"))
                first = False
            for n in tr.get("hide", []):
                effs.append(t.effect(n, "hide", "withEffect"))
            seq_id = t.nid()
            inter.append(
                f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="{seq_id}" restart="whenNotActive" fill="hold" evtFilter="cancelBubble" nodeType="interactiveSeq">'
                f'<p:stCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="{tid}"/></p:tgtEl></p:cond></p:stCondLst>'
                f'<p:endSync evt="end" delay="0"><p:rtn val="all"/></p:endSync><p:childTnLst>{t.group("".join(effs))}</p:childTnLst></p:cTn>'
                f'<p:nextCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="{tid}"/></p:tgtEl></p:cond></p:nextCondLst></p:seq>')
            report["interactive"] += 1
    if not main_xml and not inter:
        return ""
    bld = "".join(f'<p:bldP spid="{s}" grpId="{g}" animBg="1"/>' for s, g in t.bld)
    return (f'<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>{main_xml}{"".join(inter)}</p:childTnLst></p:cTn></p:par></p:tnLst>'
            + (f"<p:bldLst>{bld}</p:bldLst>" if bld else "") + "</p:timing>")


for sn in slide_names:
    num = int(re.findall(r"\d+", sn)[0])
    xml = files[sn].decode("utf-8")
    rels_name = sn.replace("slides/", "slides/_rels/") + ".rels"
    rels = files[rels_name].decode("utf-8")
    rid_n = max([int(x) for x in re.findall(r'Id="rId(\d+)"', rels)] + [0])

    # 1. Liens internes
    def add_link(m):
        global rid_n, rels
        target = int(m.group(3))
        if not (1 <= target <= len(slide_names)):
            raise ValueError(f"cible de lien invalide {target} sur {sn}")
        rid_n += 1
        rid = f"rId{rid_n}"
        rels = rels.replace("</Relationships>", f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slide{target}.xml"/></Relationships>')
        report["links"] += 1
        link = f'<a:hlinkClick r:id="{rid}" action="ppaction://hlinksldjump" tooltip="Aller à la diapositive {target}"/>'
        if m.group(4) == "/>":
            return f"{m.group(1)}{m.group(2)}>{link}</p:cNvPr>"
        return f"{m.group(1)}{m.group(2)}>{link}"

    xml = re.sub(r'(<p:cNvPr id="\d+" )(name="nav_(\d+)_[^"]*"[^>]*?)(/?>)', add_link, xml)

    # 2. Animations
    spec = anims.get(str(num))
    timing = build_timing(spec, shape_ids(xml)) if spec else ""

    # 3. Transition en fondu + 4. langue française
    transition = '<p:transition spd="med"><p:fade/></p:transition>'
    xml = xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + transition + timing, 1)
    xml = xml.replace('lang="en-US"', 'lang="fr-FR"')
    if 'xmlns:r=' not in xml[:600]:
        raise RuntimeError("espace de noms r manquant")
    files[sn] = xml.encode("utf-8")
    files[rels_name] = rels.encode("utf-8")

for n in list(files):
    if n.startswith("ppt/") and n.endswith(".xml") and ("slideLayout" in n or "slideMaster" in n or "notesSlide" in n):
        files[n] = files[n].replace(b'lang="en-US"', b'lang="fr-FR"')

with zipfile.ZipFile(DST, "w", zipfile.ZIP_DEFLATED) as zout:
    for n, data in files.items():
        zout.writestr(infos[n], data, compress_type=zipfile.ZIP_DEFLATED)
print(json.dumps(report, ensure_ascii=False))
