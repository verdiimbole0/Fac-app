"""Version Word du livre : pandoc + document de référence stylé, table des matières automatique."""
import glob, os, re, subprocess, sys, copy
sys.path.insert(0, os.path.dirname(__file__))
import build_book as BB
from build_book import LABELS, BUILD, OUT, SOUS
from docx import Document
from docx.shared import Pt, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

REF_IN = sys.argv[1]
TOMES_A_FAIRE = [int(a) for a in sys.argv[2:]] or [1, 2]
ref = Document(REF_IN)
st = ref.styles
def shade_style(name, fill, border):
    try:
        s = st[name]
    except KeyError:
        s = st.add_style(name, 1); s.base_style = st['Normal']
    pPr = s.element.get_or_add_pPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), fill); pPr.append(shd)
    bdr = OxmlElement('w:pBdr')
    for side in ('top', 'left', 'bottom', 'right'):
        b = OxmlElement(f'w:{side}'); b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), '8'); b.set(qn('w:space'), '4'); b.set(qn('w:color'), border); bdr.append(b)
    pPr.append(bdr)
    s.paragraph_format.left_indent = Pt(6); s.paragraph_format.right_indent = Pt(6)
    return s
shade_style('Encadre', 'F4F1EC', 'C4161C')
s = shade_style('EncadreTitre', 'F4F1EC', 'C4161C'); s.font.bold = True; s.font.color.rgb = RGBColor(0xC4, 0x16, 0x1C); s.font.size = Pt(9)
for nm, col, sz in (('Heading 1', (0x1B, 0x1B, 0x1B), 20), ('Heading 2', (0xC4, 0x16, 0x1C), 15), ('Heading 3', (0x1B, 0x1B, 0x1B), 12.5), ('Heading 4', (0x8E, 0x10, 0x14), 11), ('Title', (0x1B, 0x1B, 0x1B), 28)):
    try:
        hs = st[nm]; hs.font.color.rgb = RGBColor(*col); hs.font.size = Pt(sz); hs.font.name = 'Oswald'
        rpr = hs.element.get_or_add_rPr(); rf = rpr.find(qn('w:rFonts'))
        if rf is None: rf = OxmlElement('w:rFonts'); rpr.append(rf)
        for a in ('w:ascii', 'w:hAnsi', 'w:cs'): rf.set(qn(a), 'Oswald')
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:cstheme'):
            if rf.get(qn(a)) is not None: del rf.attrib[qn(a)]
    except KeyError:
        pass
for nm in ('Normal', 'Body Text', 'First Paragraph', 'Compact'):
    try:
        bs = st[nm]; bs.font.name = 'Source Serif 4'
        rpr = bs.element.get_or_add_rPr(); rf = rpr.find(qn('w:rFonts'))
        if rf is None: rf = OxmlElement('w:rFonts'); rpr.append(rf)
        for a in ('w:ascii', 'w:hAnsi', 'w:cs'): rf.set(qn(a), 'Source Serif 4')
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:cstheme'):
            if rf.get(qn(a)) is not None: del rf.attrib[qn(a)]
    except KeyError:
        pass
ref_path = os.path.join(BUILD, 'ref_dunamis.docx'); ref.save(ref_path)

def conv(md):
    md = md.replace('](figures/', '](' + os.path.join(BUILD, 'png') + '/').replace('.svg)', '.png)')
    def box(m):
        cls = m.group(1); body = m.group(2).strip()
        lab = LABELS.get(cls)
        if not lab:
            return body
        return f'::: {{custom-style="EncadreTitre"}}\n{lab.upper()}\n:::\n\n::: {{custom-style="Encadre"}}\n{body}\n:::'
    md = re.sub(r'^::: \{\.(\w+)\}\n(.*?)\n:::$', box, md, flags=re.S | re.M)
    md = md.replace('- [ ] ', '- ☐ ')
    return md

import zipfile, shutil

def faire(n):
    BB.set_tome(n)
    SRC, PARTIES, T = BB.SRC, BB.PARTIES, BB.TOME
    nom = f'Livre_DUNAMIS_Finance_Tome{n}.docx'
    parts = [f'---\ntitle: "Ne sois plus jamais le candidat qui échoue. {T["nom"]} : {T["theme"]}"\nsubtitle: "{SOUS}"\nauthor: "Collection DUNAMIS · dunamis578@gmail.com"\nlang: fr-FR\n---\n']
    parts.append(conv(open(os.path.join(SRC, '00_liminaires.md')).read()))
    parts.append(conv(open(os.path.join(SRC, '01_introduction.md')).read()))
    for num, titre, d, objs in PARTIES:
        parts.append(f'# Partie {num}. {titre} {{.unnumbered}}\n\n**Dans cette partie, tu vas :**\n\n' + '\n'.join(f'- {o}' for o in objs) + '\n')
        for f in sorted(glob.glob(os.path.join(SRC, d, 'ch*.md'))):
            md = open(f).read()
            md = re.sub(r'^# (Chapitre .*)$', r'## \1', md, count=1, flags=re.M)
            md = re.sub(r'^(#{2,5}) ', lambda m: '#' * min(6, len(m.group(1)) + 1) + ' ', md.split('\n', 1)[1] if False else md, flags=re.M) if False else md
            # décale les niveaux internes d'un cran
            lines = []
            first = True
            for l in md.split('\n'):
                if l.startswith('## Chapitre') and first:
                    lines.append(l); first = False; continue
                m = re.match(r'^(#{2,5}) (.*)', l)
                lines.append('#' + l if m else l)
            parts.append(conv('\n'.join(lines)))
    parts.append(conv(open(os.path.join(SRC, '99_fin.md')).read()))
    md = '\n\n'.join(parts)
    open(os.path.join(BUILD, f'livre_docx_tome{n}.md'), 'w').write(md)
    subprocess.run(['pandoc', os.path.join(BUILD, f'livre_docx_tome{n}.md'), '-f', 'markdown+fenced_divs+pipe_tables', '-o', os.path.join(OUT, nom),
                    '--reference-doc', ref_path, '--toc', '--toc-depth=2', '-M', 'toc-title=Table des matières'], check=True)
    print('docx ok')

    # remplace les puces en tiret ajoutées par pandoc par des puces rondes
    src = os.path.join(OUT, nom); tmp = src + '.tmp'
    with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zo:
        for it in zi.infolist():
            data = zi.read(it.filename)
            if it.filename == 'word/numbering.xml':
                data = data.decode('utf-8').replace('w:val="\u2013"', 'w:val="◦"').replace('w:val="\u2014"', 'w:val="▪"').encode('utf-8')
            zo.writestr(it, data)
    shutil.move(tmp, src)
    print('puces ok')


for n in TOMES_A_FAIRE:
    faire(n)
