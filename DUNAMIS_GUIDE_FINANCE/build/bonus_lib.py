"""Outils communs pour produire les PDF du Kit du candidat avec la charte DUNAMIS."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from build_book import pandoc, boxes, typo, BUILD, FORME, TRAIT

EXTRA_CSS = """
@page :left { @top-left { content: "Collection DUNAMIS · Kit du candidat"; } }
@page :right { @top-right { content: string(doc); } }
.bonus-cover { page: couverture; width: 210mm; height: 297mm; position: relative; overflow: hidden; break-after: page; background: url(textures/papier_couverture.jpg); background-size: 210mm 297mm; }
.bonus-cover svg.forme { position: absolute; left: 0; top: 0; width: 210mm; height: 297mm; }
.bonus-cover .b { position: absolute; top: 17mm; right: 15mm; font-family: Cinzel; font-weight: 700; font-size: 10pt; letter-spacing: 3.2pt; color: #1B1B1B; }
.bonus-cover .n { position: absolute; top: 52mm; right: 15mm; font-family: Oswald; font-weight: 600; font-size: 16pt; letter-spacing: 4pt; color: #C4161C; }
.bonus-cover .t { position: absolute; top: 66mm; right: 14mm; width: 135mm; text-align: right; font-family: Oswald; font-weight: 700; font-size: 40pt; line-height: 1.02; text-transform: uppercase; color: #1B1B1B; hyphens: none; }
.bonus-cover svg.trait { position: absolute; top: 150mm; right: 14mm; width: 80mm; }
.bonus-cover .s { position: absolute; top: 166mm; right: 15mm; width: 112mm; text-align: right; font-family: 'Source Serif 4'; font-size: 13pt; line-height: 1.38; color: #1B1B1B; hyphens: none; }
.bonus-cover .p { position: absolute; bottom: 17mm; right: 15mm; text-align: right; font-family: Oswald; font-weight: 500; font-size: 9pt; letter-spacing: 1.6pt; color: #C4161C; }
.bonus-cover .p span { display: block; font-family: Cinzel; font-weight: 700; font-size: 16pt; letter-spacing: 3.4pt; color: #1B1B1B; margin-top: 2mm; }
h1.doc { string-set: doc content(text); font-size: 20pt; font-weight: 700; text-transform: uppercase; border-bottom: .8pt solid #1B1B1B; padding-bottom: 3.5mm; margin: 0 0 5mm 0; break-before: page; bookmark-level: 1; position: relative; }
h1.doc::after { content: ""; position: absolute; left: 0; bottom: -2.2pt; width: 28mm; height: 3.6pt; background: #C4161C; }
.fiche { break-before: page; }
.saut { break-before: page; }
"""


def md_to_pdf(md_text, out_path, numero, titre, sous_titre, doc_label=None):
    from weasyprint import HTML, CSS
    h = pandoc(md_text, 'b-')
    h = re.sub(r'<h1([^>]*)>', r'<h1 class="doc"\1>', h)
    h = re.sub(r'<table style="[^"]*">', '<table>', h)
    h = re.sub(r'<colgroup>.*?</colgroup>', '', h, flags=re.S)
    h = h.replace('<td>☐</td>', '<td class="check">☐</td>')
    h = typo(boxes(h))
    cover = (f'<div class="bonus-cover">{FORME}<div class="b">LE KIT DU CANDIDAT</div>'
             f'<div class="n">{numero}</div><div class="t">{titre}</div>{TRAIT}<div class="s">{sous_titre}</div>'
             f'<div class="p">NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE · dunamis578@gmail.com<span>COLLECTION DUNAMIS</span></div></div>')
    doc = (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{titre}</title><meta name="author" content="Collection DUNAMIS">'
           f'<link rel="stylesheet" href="{os.path.join(BUILD, "livre.css")}"></head><body>'
           f'{cover}<div style="string-set: doc \'{(doc_label or titre).replace(chr(39), chr(8217))}\'"></div>{h}</body></html>')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    pdf = HTML(string=doc, base_url=BUILD).render(stylesheets=[CSS(string=EXTRA_CSS)])
    pdf.write_pdf(out_path)
    return len(pdf.pages)
