"""Assemble le livre DUNAMIS : Markdown -> HTML (pandoc) -> PDF (WeasyPrint)."""
import glob, html, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sources')
BUILD = os.path.join(ROOT, 'build')
OUT = os.path.join(ROOT, '01_LIVRE_PRINCIPAL')
os.makedirs(OUT, exist_ok=True)

PARTIES = [
    ("I", "Comprendre le monde de la finance avant de chercher un emploi", "partie1",
     ["Mesurer l'écart entre le diplôme et les attentes des recruteurs", "Préparer dès maintenant passeport, compte bancaire et anglais", "Choisir un métier cible et une trajectoire réaliste"]),
    ("II", "Maîtriser les connaissances techniques qui font la différence", "partie2",
     ["Lire et analyser des états financiers", "Maîtriser les bases de la banque, de l'audit, du contrôle de gestion, de l'assurance et des marchés", "S'entraîner sur des exercices et des cas corrigés"]),
    ("III", "Réussir les tests de recrutement", "partie3",
     ["Comprendre la logique et les familles de tests", "S'entraîner sur plus de 130 questions corrigées", "Traiter une étude de cas avec méthode"]),
    ("IV", "Réussir les entretiens et convaincre les recruteurs", "partie4",
     ["Préparer ses réponses avec la méthode STAR", "Répondre aux questions FIT et techniques de son métier", "Réussir un entretien en anglais"]),
    ("V", "Devenir un professionnel qui se distingue", "partie5",
     ["Parler la langue de la finance en anglais", "Maîtriser Excel comme un professionnel", "Construire un CV, un profil LinkedIn et une marque personnelle crédibles"]),
    ("VI", "L'intelligence artificielle, nouvel allié du professionnel de la finance", "partie6",
     ["Utiliser l'IA pour s'entraîner efficacement", "Respecter la confidentialité et vérifier les informations", "Comprendre l'évolution des métiers"]),
    ("VII", "Passer à l'action", "partie7",
     ["Organiser sa préparation sur 90 jours", "Rebondir après un échec", "Réussir ses premiers mois en poste"]),
]

LABELS = {'retenir': 'À retenir', 'conseil': 'Le conseil du professionnel', 'piege': 'Attention au piège',
          'terrain': 'Dans la réalité du terrain', 'vocabulaire': 'Le vocabulaire à connaître',
          'challenge': 'Challenge-toi', 'recruteur': 'Ce que le recruteur veut vraiment savoir'}


def pandoc(md, prefix):
    md = md.replace('- [ ] ', '- <span class="check">☐</span> ')
    r = subprocess.run(['pandoc', '-f', 'markdown+fenced_divs+pipe_tables+raw_html',
                        '-t', 'html5', '--id-prefix=' + prefix, '--wrap=none'], input=md, capture_output=True, text=True, check=True)
    return r.stdout


def boxes(h):
    def rep(m):
        cls, body = m.group(1), m.group(2)
        lab = LABELS[cls]
        mm = re.match(r'\s*<p><strong>([^<]*)</strong>\s*', body)
        if mm and mm.group(1).rstrip('. ').startswith(lab.split()[0]) and (lab.lower()[:8] in mm.group(1).lower()):
            extra = mm.group(1).strip()
            extra = extra[len(lab):].strip(' .') if extra.lower().startswith(lab.lower()) else ''
            label = lab + ((' ' + extra) if extra else '')
            body = '<p>' + body[mm.end():]
        else:
            label = lab
        return f'<div class="encadre {cls}"><p class="label">{label}</p>{body}</div>'
    return re.sub(r'<div class="(retenir|conseil|piege|terrain|vocabulaire|challenge|recruteur)">(.*?)</div>', rep, h, flags=re.S)


def typo(h):
    """Espaces insécables françaises, hors balises et hors code."""
    parts = re.split(r'(<code>.*?</code>|<[^>]+>)', h, flags=re.S)
    for i, p in enumerate(parts):
        if not p or p.startswith('<'):
            continue
        p = re.sub(r' ([;!?])', '\u202f\\1', p)
        p = re.sub(r' :', '\u00a0:', p)
        p = re.sub(r'« ', '«\u00a0', p)
        p = re.sub(r' »', '\u00a0»', p)
        p = re.sub(r'(\d) (\d{3})', '\\1\u202f\\2', p)
        p = re.sub(r'(\d) (\d{3})', '\\1\u202f\\2', p)
        p = re.sub(r'(\d) (%|USD|CDF|jours|ans|mois)', '\\1\u00a0\\2', p)
        parts[i] = p
    return ''.join(parts)


toc = []  # (classe, texte, ancre)


def chapter_html(path, n):
    md = open(path, encoding='utf-8').read()
    h = pandoc(md, f'c{n}-')
    def h1(m):
        attrs, txt = m.group(1), m.group(2)
        idm = re.search(r'id="([^"]+)"', attrs)
        mm = re.match(r'Chapitre (\d+)\. (.*)', txt)
        anchor = f'chap{n}'
        if mm:
            toc.append(('toc-ch', f'{mm.group(1)}. {html.unescape(mm.group(2))}', anchor))
            return f'<h1 class="chapitre" id="{anchor}"><span class="num">Chapitre {mm.group(1)}</span><span class="t">{mm.group(2)}</span></h1>'
        return m.group(0)
    h = re.sub(r'<h1([^>]*)>(.*?)</h1>', h1, h, count=1)
    h = re.sub(r'<h2([^>]*)>(Corrigés du chapitre[^<]*)</h2>', r'<h2 class="corriges"\1>\2</h2>', h)
    h = re.sub(r'<h2([^>]*)>(\d+\.\d+\.)\s', r'<h2\1><span class="n">\2</span>', h)
    # liens énoncé <-> corrigé
    h = re.sub(r'<strong>Exercice (\d+\.\d+)\.</strong>', lambda m: f'<strong id="ex{m.group(1)}"><a href="#co{m.group(1)}">Exercice {m.group(1)}.</a></strong>', h)
    h = re.sub(r'<strong>Corrigé (\d+\.\d+)\.</strong>', lambda m: f'<strong id="co{m.group(1)}"><a href="#ex{m.group(1)}">Corrigé {m.group(1)}.</a></strong>', h)
    return h


def liminaire_html(path, prefix):
    h = pandoc(open(path, encoding='utf-8').read(), prefix)
    def h1(m):
        txt = m.group(2); idm = re.search(r'id="([^"]+)"', m.group(1))
        anc = idm.group(1)
        toc.append(('toc-lim', html.unescape(re.sub('<[^>]+>', '', txt)), anc))
        return f'<h1 class="liminaire" id="{anc}">{txt}</h1>'
    h = re.sub(r'<h1([^>]*)>(.*?)</h1>', h1, h)
    return h


def figures_paths(h):
    return h.replace('src="figures/', 'src="' + os.path.join(BUILD, 'figures') + '/')

FORME = ('<svg class="forme" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">'
         '<defs><pattern id="rg" patternUnits="userSpaceOnUse" width="210" height="297">'
         '<image href="textures/rouge.jpg" x="0" y="0" width="210" height="297" preserveAspectRatio="none"/></pattern></defs>'
         '<polygon points="0,0 70,0 34,297 0,297" fill="url(#rg)"/><polygon points="74,0 79,0 43,297 38,297" fill="#C4161C"/></svg>')
FORME_PARTIE = FORME.replace('70,0 34,297', '62,0 30,297').replace('74,0 79,0 43,297 38,297', '66,0 70,0 38,297 34,297')
TRAIT = ('<svg class="trait" viewBox="0 0 120 22" xmlns="http://www.w3.org/2000/svg">'
         '<path d="M4 15 C 18 6, 26 4, 30 9 C 33 13, 26 18, 22 14 C 30 6, 44 4, 52 10 C 58 14, 66 9, 74 8 C 86 7, 100 9, 116 6" '
         'stroke="#C4161C" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
         '<path d="M40 18 L 112 14" stroke="#C4161C" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>')
COURBE = TRAIT  # compatibilité avec les anciens appels
TITRE = 'Ne sois plus<br/><span class="r">jamais</span><br/>le candidat<br/>qui <span class="r">échoue</span>'
TITRE_LIGNE = 'Ne sois plus <span class="r">jamais</span><br/>le candidat qui <span class="r">échoue</span>'
SOUS = "Le guide pratique pour réussir les tests, maîtriser les entretiens et conquérir les opportunités dans les métiers de la finance."


def couverture():
    return (f'<div class="couverture">{FORME}<div class="bandeau">LE GUIDE DU CANDIDAT EN FINANCE</div>'
            f'<div class="titre">{TITRE}</div>{TRAIT}<div class="sous">{SOUS[:-1]}</div>'
            '<div class="kit">+ LE KIT DU CANDIDAT : CV, EXCEL, ENTRETIENS, IA, 90 JOURS</div>'
            '<div class="domaines">FINANCE · BANQUE · AUDIT · ASSURANCE · CONSEIL</div>'
            '<div class="auteur">COLLECTION DUNAMIS</div></div>')


def quatrieme():
    return ('<div class="couverture quatrieme"><div class="panneau">'
            '<h2>Tu as le diplôme.<br/><span>Il te manque la méthode.</span></h2>'
            + TRAIT.replace('class="trait" ', '') +
            "<p>Tu te reconnais peut-être dans l'une de ces situations :</p><ul>"
            "<li>tu possèdes un diplôme, mais tu ne sais pas comment convaincre un recruteur ;</li>"
            "<li>tu envoies des CV, mais tu obtiens peu de retours ;</li>"
            "<li>tu es convoqué à un test et tu ne sais pas à quoi t'attendre ;</li>"
            "<li>tu connais la théorie, mais tu manques de pratique ;</li>"
            "<li>tu échoues à des entretiens sans comprendre pourquoi ;</li>"
            "<li>tu ne sais pas quelles compétences développer pour intégrer une banque, un cabinet d'audit ou une compagnie d'assurance.</li></ul>"
            "<p>Ce guide t'accompagne pas à pas, de la découverte des métiers jusqu'à tes premiers mois en poste : "
            "<strong>27 chapitres</strong>, des <strong>centaines de questions et d'exercices corrigés</strong>, des études de cas réalistes, "
            "les questions que posent réellement les recruteurs, l'anglais de la finance, Excel, le CV, LinkedIn, "
            "l'usage responsable de l'intelligence artificielle et un programme de préparation de 90 jours.</p>"
            "<p>Pensé pour les candidats d'Afrique francophone et de la République démocratique du Congo, il prépare aussi aux standards des employeurs internationaux. "
            "Il ne promet pas un emploi : aucun livre ne le peut. Il te donne ce qui fait la différence le jour de l'épreuve, <strong>une préparation sérieuse</strong>.</p>"
            '<div class="encart"><strong>Rejoins la démarche DUNAMIS :</strong> prépare-toi comme un professionnel avant même de le devenir. '
            "Contact : <strong>dunamis578@gmail.com</strong></div></div>"
            '<div class="bas"><div class="a">COLLECTION DUNAMIS</div><div class="d">FINANCE · BANQUE · AUDIT · ASSURANCE · CONSEIL</div></div></div>')


def page_titre():
    return (f'<div class="page-titre"><div class="coll">COLLECTION DUNAMIS</div><div class="t">{TITRE_LIGNE}</div>'
            f'{TRAIT.replace("class=" + chr(34) + "trait" + chr(34) + " ", "")}<div class="st">{SOUS}</div>'
            '<div class="contact">COLLECTION DUNAMIS · PUBLICATION INDÉPENDANTE<br/>dunamis578@gmail.com</div></div>')


def partie_page(num, titre, objs, chaps, idx):
    lis = ''.join(f'<li>{o}</li>' for o in objs)
    return (f'<div class="partie" id="partie{idx}" data-titre="Partie {num}. {titre}" data-signet="Partie {num}. {titre}">{FORME_PARTIE}'
            f'<div class="etiquette">PARTIE</div><div class="numero">{num}</div><div class="titre">{titre}</div>{TRAIT}'
            f'<div class="objectifs"><div class="h">DANS CETTE PARTIE, TU VAS</div><ul>{lis}</ul></div>'
            f'<div class="chap">{chaps}</div></div>')


def build(mode='pdf'):
    toc.clear()
    body = []
    if mode == 'pdf':
        body.append(couverture())
    body.append(page_titre())
    lim = liminaire_html(os.path.join(SRC, '00_liminaires.md'), 'lim-')
    lim = re.sub(r'<div class="droits">', '<div class="droits">', lim)
    body.append(lim)
    body.append('@@SOMMAIRE@@')
    body.append(liminaire_html(os.path.join(SRC, '01_introduction.md'), 'intro-'))
    for idx, (num, titre, d, objs) in enumerate(PARTIES, 1):
        files = sorted(glob.glob(os.path.join(SRC, d, 'ch*.md')))
        nums = [int(re.search(r'ch(\d+)', f).group(1)) for f in files]
        chaps = 'Chapitres ' + (f'{nums[0]} à {nums[-1]}' if len(nums) > 1 else str(nums[0]))
        toc.append(('toc-partie', f'Partie {num}. {titre}', f'partie{idx}'))
        body.append(partie_page(num, titre, objs, chaps, idx))
        for f, n in zip(files, nums):
            body.append(chapter_html(f, n).replace('<h1 class="chapitre"', f'<h1 class="chapitre" data-partie="Partie {num}. {titre}"', 1))
    body.append(liminaire_html(os.path.join(SRC, '99_fin.md'), 'fin-'))
    if mode == 'pdf':
        body.append(quatrieme())
    # sommaire
    items = []
    for cls, t, a in toc:
        items.append(f'<li class="{cls}"><a href="#{a}">{html.escape(t)}</a></li>')
    som = '<div class="sommaire"><h1 id="sommaire">Sommaire</h1><ul>' + ''.join(items) + '</ul></div>'
    h = '\n'.join(body).replace('@@SOMMAIRE@@', som)
    h = re.sub(r'<colgroup>.*?</colgroup>', '', h, flags=re.S)
    h = re.sub(r'<table style="[^"]*">', '<table>', h)
    h = boxes(h)
    h = typo(h)
    h = figures_paths(h)
    doc = ('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Ne sois plus jamais le candidat qui échoue</title>'
           '<meta name="author" content="Collection DUNAMIS"><meta name="description" content="' + SOUS + '">'
           '<meta name="keywords" content="finance, recrutement, banque, audit, assurance, entretien, tests">'
           f'<link rel="stylesheet" href="{os.path.join(BUILD, "livre.css")}"></head><body>' + h + '</body></html>')
    return doc


if __name__ == '__main__':
    from weasyprint import HTML
    doc = build('pdf')
    open(os.path.join(BUILD, 'livre.html'), 'w', encoding='utf-8').write(doc)
    pdf = HTML(string=doc, base_url=BUILD).render()
    print('pages:', len(pdf.pages))
    pdf.write_pdf(os.path.join(OUT, 'Livre_DUNAMIS_Finance.pdf'))
    css = f'<link rel="stylesheet" href="{os.path.join(BUILD, "livre.css")}">'
    for name, frag in (('Couverture_Front.pdf', couverture()), ('Quatrieme_de_couverture.pdf', quatrieme())):
        HTML(string=f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">{css}</head><body>{typo(frag)}</body></html>', base_url=BUILD).write_pdf(os.path.join(OUT, name))
