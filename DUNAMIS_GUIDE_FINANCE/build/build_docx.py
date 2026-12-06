"""Version Word du livre : pandoc + document de référence stylé, table des matières automatique."""
import glob, os, re, subprocess, sys, copy
sys.path.insert(0, os.path.dirname(__file__))
from build_book import PARTIES, LABELS, SRC, BUILD, OUT, SOUS
from docx import Document
from docx.shared import Pt, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

REF_IN = sys.argv[1]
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
shade_style('Encadre', 'F3F5F8', 'C7A34F')
s = shade_style('EncadreTitre', 'F3F5F8', 'C7A34F'); s.font.bold = True; s.font.color.rgb = RGBColor(0x0A, 0x1E, 0x3F); s.font.size = Pt(9)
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

parts = [f'---\ntitle: "Ne sois plus jamais le candidat qui échoue"\nsubtitle: "{SOUS}"\nauthor: "Collection DUNAMIS · dunamis578@gmail.com"\nlang: fr-FR\n---\n']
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
open(os.path.join(BUILD, 'livre_docx.md'), 'w').write(md)
subprocess.run(['pandoc', os.path.join(BUILD, 'livre_docx.md'), '-f', 'markdown+fenced_divs+pipe_tables', '-o', os.path.join(OUT, 'Livre_DUNAMIS_Finance.docx'),
                '--reference-doc', ref_path, '--toc', '--toc-depth=2', '-M', 'toc-title=Table des matières'], check=True)
print('docx ok')

# remplace les puces en tiret ajoutées par pandoc par des puces rondes
import zipfile, shutil
src = os.path.join(OUT, 'Livre_DUNAMIS_Finance.docx'); tmp = src + '.tmp'
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zo:
    for it in zi.infolist():
        data = zi.read(it.filename)
        if it.filename == 'word/numbering.xml':
            data = data.decode('utf-8').replace('w:val="–"', 'w:val="◦"').replace('w:val="—"', 'w:val="▪"').encode('utf-8')
        zo.writestr(it, data)
shutil.move(tmp, src)
print('puces ok')
