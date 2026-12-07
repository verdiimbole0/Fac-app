# -*- coding: utf-8 -*-
"""Rapport d'audit design & pédagogie (PDF court) — 05_Livraison."""
from docparts import *

B = []
B.append('<div style="padding-top:4mm"></div>')
B.append('<div class="kicker" style="color:#' + ROSE + '">Rapport d\'audit · ' + VERIF_DATE + '</div>')
B.append('<h2>Audit design &amp; pédagogie des livrables</h2>')
B.append(P("Ce rapport résume l'audit complet des quatre livrables (diaporama, syllabus, kit, guide du formateur) : les failles relevées, les corrections apportées et les principes qui les justifient. "
           "Objectif fixé : <strong>zéro encombrement, une lecture fluide, l'essentiel retenu</strong>."))

B.append('<h3>Les principes de référence</h3>')
B.append(table(["Principe", "Ce qu'il impose", "Source"], [
    ["<b>Cohérence</b>", "Retirer tout ce qui ne sert pas l'apprentissage : décor superflu, ombres, doublons de texte.", "R. E. Mayer, <i>Multimedia Learning</i>"],
    ["<b>Signalisation</b>", "Rendre visible la structure : titres nets, repères de couleur constants, synthèses en fin de chapitre.", "R. E. Mayer"],
    ["<b>Segmentation</b>", "Une idée par diapositive, des blocs courts, des pauses de consolidation.", "R. E. Mayer"],
    ["<b>Lisibilité projetée</b>", "Corps de texte lisible du fond de la salle ; contraste élevé ; marges généreuses.", "Usages de conception de supports de formation"],
    ["<b>Récupération active</b>", "Faire reformuler et tester (quiz, « redites avec vos mots ») plutôt que relire.", "Recherche sur l'effet de test (testing effect)"],
], ["22%", "54%", "24%"]))

B.append('<h3>Failles relevées et corrections</h3>')
B.append(table(["Faille constatée", "Correction apportée"], [
    ["Pictogrammes au trait fin, peu expressifs, rendus en image matricielle", "<b>Vraies icônes vectorielles</b> Phosphor (style duotone, 2 tons marine/rose) intégrées en SVG dans le PowerPoint (avec image de secours) et dans les PDF : nettes à toutes les tailles."],
    ["Ombres portées et effets sur les cartes : bruit visuel", "Formes à plat, sans ombre ni contour superflu (principe de cohérence)."],
    ["Textes de 9 à 10 pt sur plusieurs diapositives (quiz, démos, corrigés) : illisibles en projection", "Échelle typographique relevée sur tout le diaporama ; diapositives denses réorganisées (cas métiers, démos, quiz, corrigés)."],
    ["Démonstration 3/3 : prompt tronqué en haut de la bulle", "Bulle agrandie, réponse de l'IA raccourcie à l'essentiel (le texte intégral reste dans le guide)."],
    ["Notation par étoiles peu distincte (3 étoiles identiques)", "Étoiles pleines rose / étoiles vides claires : le niveau 1, 2, 3 se lit d'un coup d'œil."],
    ["PDF : intertitres surlignés, lus comme du texte barré", "Intertitres avec simple filet rose vertical : structure visible, sans gêne de lecture."],
    ["PDF : corps de texte à 9,6 pt, interlignage serré", "Corps à 10,2 pt, interligne 1,65, espacement entre paragraphes : lecture plus reposante."],
    ["Syllabus : pas de point d'ancrage en fin de chapitre", "Ajout d'une page <b>« L'essentiel : trois idées à garder en tête »</b> par chapitre, avec invitation à reformuler (récupération active)."],
    ["Kit : fiches outils compactes et serrées", "Fiches aérées : texte agrandi, marges intérieures accrues, coins harmonisés avec le reste de la charte."],
    ["Pages quasi vides ou orphelines", "Contrôle automatique page par page ; ruptures de page corrigées."],
], ["40%", "60%"]))

B.append(box("key", P("Ce qui n'a pas changé : le contenu validé (méthode PILOTE, quiz, scénario Nova Distribution, sources officielles) et la durée de 60 minutes. Les améliorations portent sur la forme, au service de la mémorisation.")))
B.append(P('<span class="small">Icônes : Phosphor Icons (phosphoricons.com), licence MIT — fichier de licence inclus dans les sources.</span>'))

html = "".join(B)
out = os.path.join(HERE, "..", "05_Livraison", "Rapport_Audit_Design.pdf")
render(wrap(html), out, "RAPPORT D'AUDIT · IA &amp; PROMPT ENGINEERING", DECO["stripA4_3"])
os.remove(out.replace(".pdf", ".html"))
print("audit", len(PdfReader(out).pages), "pages")
