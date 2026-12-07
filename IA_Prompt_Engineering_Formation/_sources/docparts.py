# -*- coding: utf-8 -*-
"""Blocs HTML partagés par le syllabus, le kit et le guide du formateur."""
from pdfkit import *
from content import *
from deco import DECO

def P(*paras): return "".join(f"<p>{p}</p>" for p in paras)
def UL(items, cls=""): return f'<ul class="{cls}">' + "".join(f"<li>{i}</li>" for i in items) + "</ul>"
def OL(items): return "<ol>" + "".join(f"<li>{i}</li>" for i in items) + "</ol>"

BOX_META = {"key": ("À retenir", "badge-check"), "warn": ("Erreur à éviter", "triangle-alert"), "tip": ("Conseil du formateur", "lightbulb"),
            "ex": ("Exemple concret", "briefcase"), "ask": ("À vous de jouer", "notebook-pen")}
BOX_COL = {"key": TEAL, "warn": RED, "tip": "A35F52", "ex": NAVY, "ask": TEAL}
def box(kind, inner, title=None):
    t, ic = BOX_META[kind]
    return f'<div class="box {kind}"><div class="bt">{icon(ic, BOX_COL[kind], 13)}{esc(title or t)}</div>{inner}</div>'

def prompt(text, label="Prompt"):
    return f'<div class="prompt"><span class="pl">{esc(label)}</span>{esc(text)}</div>'
def answer(text, label="Réponse de l'IA (exemple)"):
    return f'<div class="answer"><span class="pl">{esc(label)}</span>{esc(text)}</div>'

def table(headers, rows, widths=None):
    cg = "".join(f'<col style="width:{w}">' for w in widths) if widths else ""
    th = "".join(f"<th>{h}</th>" for h in headers)
    tr = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f'<table class="tbl"><colgroup>{cg}</colgroup><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'

ORB = f'<img src="file://{DECO["orbits_dark"]}" style="position:absolute;right:-75mm;top:38mm;width:230mm;">'

def cover(doc_type, title_html, subtitle, bullets, ic="sparkles", edition=f"Édition {VERIF_DATE}"):
    bl = "".join(f'<div style="display:flex;align-items:center;gap:9pt;margin:7pt 0;">{icon(i, ROSE, 16)}<span style="font-size:10.5pt;color:#{CREAM};">{esc(t)}</span></div>' for i, t in bullets)
    return f"""<div class="full navy">{ORB}
  <div style="position:absolute;left:0;top:0;width:78mm;height:9mm;background:#{ROSE}"></div>
  <img src="file://{DECO['stripA4_3']}" style="position:absolute;left:78mm;top:0;width:132mm;height:9mm;object-fit:cover;">
  <div style="position:absolute;left:22mm;top:26mm;right:22mm;display:flex;justify-content:space-between;align-items:center;">
    <div class="kicker" style="font-size:9pt;color:#{ROSE}">{esc(doc_type)}</div>
    <div style="display:flex;align-items:center;gap:10pt;">
      <div style="width:.6mm;height:15mm;background:#{CREAM}"></div>{icon(ic, CREAM, 30, 1.5)}
      <div style="font-family:Montserrat;font-size:8.5pt;letter-spacing:2pt;color:#{CREAM};line-height:1.35;">IA &amp; PROMPT<br>ENGINEERING</div></div>
  </div>
  <div style="position:absolute;left:22mm;top:78mm;right:24mm;">
    <div style="font-family:Montserrat;font-weight:800;font-size:38pt;line-height:1.05;letter-spacing:-.5pt;color:#{CREAM};max-width:140mm;">{title_html}</div>
    <div style="width:28mm;height:1.8mm;background:#{ROSE};margin:10mm 0 7mm 0;"></div>
    <div style="font-size:12.5pt;line-height:1.55;color:#EADDD0;max-width:118mm;">{esc(subtitle)}</div>
  </div>
  <div style="position:absolute;left:22mm;bottom:44mm;">{bl}</div>
  <div style="position:absolute;left:0;bottom:22mm;width:52mm;height:.5mm;background:#{CREAM}"></div>
  <div style="position:absolute;left:57mm;bottom:19.5mm;right:22mm;display:flex;justify-content:space-between;font-family:Montserrat;font-size:8pt;font-weight:500;color:#{CREAM};letter-spacing:1pt;">
    <span>IA &amp; PROMPT ENGINEERING</span><span style="color:#{ROSE};font-weight:700;">{esc(edition.upper())}</span></div>
</div>"""

def back_cover(line1="Merci, et bonne pratique !", line2="Vous êtes le PILOTE, l'IA est votre copilote."):
    return f"""<div class="full navy">{ORB}
  <div style="position:absolute;left:22mm;top:95mm;right:30mm;">
    <div style="font-family:Montserrat;font-weight:800;font-size:34pt;line-height:1.08;color:#{CREAM};">{esc(line1)}</div>
    <div style="width:24mm;height:1.6mm;background:#{ROSE};margin:9mm 0 7mm 0;"></div>
    <div style="font-family:Montserrat;font-weight:600;font-size:14pt;color:#{ROSE};">{esc(line2)}</div>
  </div>
  <div style="position:absolute;left:0;bottom:30mm;width:52mm;height:.5mm;background:#{CREAM}"></div>
  <div style="position:absolute;left:57mm;bottom:27.4mm;font-family:Montserrat;font-size:10pt;letter-spacing:1pt;color:#{CREAM};">IA &amp; Prompt Engineering appliqués aux entreprises · {esc(VERIF_DATE)}</div>
</div>"""

def page_band(k=0, rose=False):
    """Bandeau de tête du modèle (bloc plein + bande graphique), à placer en haut d'une section."""
    return (f'<div style="display:flex;height:13mm;margin:0 0 9mm 0;border-radius:0;overflow:hidden;">'
            f'<div style="width:37%;background:#{ROSE if rose else NAVY};"></div>'
            f'<img src="file://{DECO[f"stripA4_{k % 5}"]}" style="width:63%;height:13mm;object-fit:cover;"></div>')

def chapter_opener(doc, ch, minutes, sections):
    sec = "".join(f'<div style="display:flex;gap:8pt;margin:4.5pt 0;color:#{CREAM};font-size:10pt;">{icon("arrow-right", ROSE, 14)}<span>{esc(s)}</span></div>' for s in sections)
    return f"""<div class="full navy">{doc.mark(f"Chapitre {ch['n']} — {ch['title']}", 1)}{ORB}
  <div style="position:absolute;left:0;top:0;width:78mm;height:9mm;background:#{ROSE if ch['n'] % 2 == 0 else NAVY2}"></div>
  <img src="file://{DECO[f"stripA4_{ch['n'] % 5}"]}" style="position:absolute;left:78mm;top:0;width:132mm;height:9mm;object-fit:cover;">
  <div style="position:absolute;right:22mm;top:30mm;display:flex;align-items:center;gap:10pt;">
    <div style="width:.6mm;height:15mm;background:#{CREAM}"></div>{icon(ch['icon'], CREAM, 30, 1.5)}
    <div style="font-family:Montserrat;font-size:8.5pt;letter-spacing:2pt;color:#{CREAM};line-height:1.35;">CHAPITRE<br>0{ch['n']}</div></div>
  <div style="position:absolute;left:22mm;top:30mm;right:22mm;">
    <div style="font-family:Montserrat;font-weight:800;font-size:96pt;line-height:1;color:#{ROSE};">0{ch['n']}.</div>
    <div class="kicker" style="font-size:9.5pt;margin-top:8mm;color:#{ROSE}">Chapitre {ch['n']} · {minutes} minutes en session</div>
    <div style="font-family:Montserrat;font-weight:800;font-size:27pt;line-height:1.1;color:#{CREAM};margin-top:4mm;max-width:125mm;">{esc(ch['title'])}.</div>
    <div style="width:22mm;height:1.5mm;background:#{ROSE};margin:8mm 0 6mm 0;"></div>
    <div style="font-size:11pt;color:#EADDD0;max-width:112mm;line-height:1.55;"><b style="color:#{ROSE}">Objectif — </b>{esc(ch['objective'])}</div>
  </div>
  <div style="position:absolute;left:22mm;right:22mm;bottom:22mm;">
    <div class="kicker" style="margin-bottom:5pt;color:#{ROSE}">Dans ce chapitre</div>{sec}
    <div style="margin-top:9mm;background:#{ROSE};border-radius:3pt;padding:11pt 14pt;color:#{NAVY};font-family:Montserrat;font-weight:600;font-size:10.5pt;line-height:1.45;">{icon('key-round', NAVY, 15)} &nbsp;Message clé : {esc(ch['message'])}</div>
  </div>
</div>"""

def quiz_html(n, with_marker_doc=None):
    q = QUIZZES[n]
    out = []
    if with_marker_doc: out.append(with_marker_doc.mark(f"Quiz du chapitre {n}", 2))
    out.append(f'<h2>Quiz du chapitre {n}</h2><p class="lead">{esc(q["thanks"])}</p>')
    for i, it in enumerate(q["questions"]):
        opts = "".join(f'<div class="opt"><span class="ol">{"ABCD"[j]}</span><span>{esc(o)}</span></div>' for j, o in enumerate(it["options"]))
        out.append(f'<div class="quiz-q"><div class="qt"><span class="qn">Q{i+1}</span><span>{esc(it["q"])}</span></div>{opts}</div>')
    return "".join(out)

def corr_html(n, with_marker_doc=None):
    q = QUIZZES[n]; out = []
    if with_marker_doc: out.append(with_marker_doc.mark(f"Corrigé du quiz {n}", 2))
    out.append(f'<h2>Corrigé du quiz {n}</h2>')
    for i, it in enumerate(q["questions"]):
        L = "ABCD"[it["answer"]]
        wrong = [f"<b>{'ABCD'[j]}</b> : {esc(o)}" for j, o in enumerate(it["options"]) if j != it["answer"]]
        out.append(f'<div class="corr"><div class="small" style="font-family:Montserrat;font-weight:700;">QUESTION {i+1} — {esc(it["q"])}</div>'
                   f'<div class="good">Bonne réponse : {L} — {esc(it["options"][it["answer"]])}</div>'
                   f'<p style="margin:3pt 0;"><b>Pourquoi ?</b> {esc(it["why"])}</p>'
                   f'<p class="small" style="margin:3pt 0;">Les autres propositions sont écartées : ' + " ; ".join(wrong) + '.</p>'
                   f'<p style="margin:3pt 0;color:#A35F52;font-weight:600;">{icon("lightbulb", GOLD, 12)} Astuce mémo : {esc(it["tip"])}</p></div>')
    return "".join(out)

def pilote_cards():
    cards = "".join(f'<div class="card" style="background:#{NAVY if i%2==0 else NAVY2};color:#fff;text-align:center;padding:10pt 6pt;">'
                    f'<div style="font-family:Montserrat;font-weight:800;font-size:28pt;color:#{GOLD};line-height:1;">{L}</div>'
                    f'<div style="font-family:Montserrat;font-weight:700;font-size:9.5pt;margin:4pt 0 3pt 0;">{w}</div>'
                    f'<div style="font-size:7.8pt;color:#EADDD0;line-height:1.35;">{esc(d)}</div></div>'
                    for i, (L, w, d, ex, ic) in enumerate(PILOTE))
    return f'<div class="grid" style="grid-template-columns:repeat(6,1fr);gap:5pt;">{cards}</div>'

def section_title(doc, title, level=1, first=False, kicker=None):
    k = f'<div class="kicker" style="margin-bottom:3pt;">{esc(kicker)}</div>' if kicker else ""
    return f'{doc.mark(title, level)}{k}<h2 class="{"first" if first else ""}">{esc(title)}</h2>'


def essentiel(ideas, n):
    """Page de synthèse en fin de chapitre : 3 idées, une phrase chacune (signalisation + pause de consolidation)."""
    rows = "".join(
        f'<div style="display:flex;gap:16pt;align-items:flex-start;margin:0 0 20pt 0;">'
        f'<div style="flex:none;width:30pt;height:30pt;border-radius:50%;background:#{ROSE};color:#{NAVY};font-family:Montserrat;font-weight:800;font-size:13pt;display:flex;align-items:center;justify-content:center;">{i+1}</div>'
        f'<div style="color:#{NAVY};font-size:13pt;line-height:1.55;padding-top:3pt;">{t}</div></div>'
        for i, t in enumerate(ideas))
    return (f'<div style="break-before:page;break-inside:avoid;padding-top:28mm;">'
            f'<div style="display:flex;align-items:center;gap:9pt;font-family:Montserrat;font-weight:800;font-size:9pt;letter-spacing:2pt;color:#{ROSE};">'
            f'{icon("sparkles", ROSE, 18)} CHAPITRE {n} · L\'ESSENTIEL</div>'
            f'<div style="font-family:Montserrat;font-weight:800;font-size:24pt;color:#{NAVY};margin:8pt 0 4pt 0;line-height:1.15;">Trois idées à garder en tête.</div>'
            f'<div style="width:15mm;height:1.5mm;background:#{ROSE};margin:10pt 0 26pt 0;"></div>{rows}'
            f'<div style="margin-top:22pt;border-top:1pt dotted #{ROSE};padding-top:12pt;font-size:10.5pt;color:#6B7280;font-style:italic;">'
            f'Fermez le document un instant et redites ces trois idées avec vos propres mots : c\'est ainsi qu\'elles s\'ancrent.</div></div>')
