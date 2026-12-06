"""Outils communs pour produire les PDF du Kit du candidat avec la charte DUNAMIS."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from build_book import pandoc, boxes, typo, BUILD, COURBE

EXTRA_CSS = """
@page { @top-right { content: string(doc); font-family: Montserrat; font-size: 7.5pt; color: #293548; vertical-align: bottom; padding-bottom: 3mm; border-bottom: .6pt solid #C7A34F; }
        @top-left { content: "Collection DUNAMIS · Kit du candidat"; font-family: Montserrat; font-size: 7.5pt; color: #293548; vertical-align: bottom; padding-bottom: 3mm; border-bottom: .6pt solid #C7A34F; } }
.bonus-cover { page: couverture; height: 297mm; position: relative; color: #fff; break-after: page; }
.bonus-cover .b { position: absolute; top: 22mm; left: 22mm; right: 22mm; font-family: Montserrat; font-size: 9pt; letter-spacing: 4pt; color: #C7A34F; font-weight: 700; border-bottom: .8pt solid #C7A34F; padding-bottom: 3mm; }
.bonus-cover .n { position: absolute; top: 60mm; left: 22mm; font-family: Montserrat; font-weight: 900; font-size: 15pt; color: #C7A34F; letter-spacing: 3pt; }
.bonus-cover .t { position: absolute; top: 74mm; left: 22mm; right: 22mm; font-family: Montserrat; font-weight: 800; font-size: 30pt; line-height: 1.1; text-align: left; hyphens: none; }
.bonus-cover .s { position: absolute; top: 140mm; left: 22mm; right: 30mm; font-size: 13pt; color: #E6EAF2; text-align: left; line-height: 1.4; }
.bonus-cover .courbe { position: absolute; bottom: 38mm; left: 0; width: 210mm; }
.bonus-cover .p { position: absolute; bottom: 16mm; left: 22mm; right: 22mm; font-family: Montserrat; font-size: 8.5pt; color: #C7A34F; letter-spacing: 1.5pt; }
h1.doc { string-set: doc content(text); font-size: 18pt; font-weight: 800; border-bottom: 1.2pt solid #C7A34F; padding-bottom: 4mm; margin: 0 0 5mm 0; break-before: page; bookmark-level: 1; }
h1.doc:first-of-type { break-before: auto; }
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
    cover = (f'<div class="bonus-cover"><div class="b">COLLECTION DUNAMIS · KIT DU CANDIDAT</div>'
             f'<div class="n">{numero}</div><div class="t">{titre}</div><div class="s">{sous_titre}</div>{COURBE}'
             f'<div class="p">NE SOIS PLUS JAMAIS LE CANDIDAT QUI ÉCHOUE · dunamis578@gmail.com</div></div>')
    doc = (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>{titre}</title><meta name="author" content="Collection DUNAMIS">'
           f'<link rel="stylesheet" href="{os.path.join(BUILD, "livre.css")}"></head><body>'
           f'{cover}<div style="string-set: doc \'{(doc_label or titre).replace(chr(39), chr(8217))}\'"></div>{h}</body></html>')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    pdf = HTML(string=doc, base_url=BUILD).render(stylesheets=[CSS(string=EXTRA_CSS)])
    pdf.write_pdf(out_path)
    return len(pdf.pages)
