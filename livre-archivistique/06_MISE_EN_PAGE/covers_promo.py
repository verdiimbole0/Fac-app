#!/usr/bin/env python3
"""Variantes des couvertures pour les visuels promotionnels : sans le nom de l'auteur.
La quatrième de couverture remplace l'encadré auteur par l'annonce du bonus Excel."""
import re, subprocess, pathlib
from weasyprint import HTML
import covers as C

OUT = C.ROOT / "08_MARKETING" / "build"
OUT.mkdir(parents=True, exist_ok=True)

front = C.front()
front = re.sub(r"<rect x=\"20\" y=\"268\.6\"[^>]*/>", "", front)
front = re.sub(r'<div class="abs" style="left:26mm;top:268mm[^>]*>VERDI IMBOLE</div>', "", front)
assert "VERDI IMBOLE" not in front

back = C.back()
a = back.index('<div class="abs" style="left:22mm;top:248mm')
b = back.index('<div class="abs" style="left:22mm;top:286.5mm')
bonus = f'''<div class="abs" style="left:22mm;top:249mm;width:156mm;background:{C.NAVY2};border-radius:3.2mm;border-left:1.6mm solid {C.MOUT};padding:4.6mm 5.5mm">
 <div style="font:800 10pt Montserrat;letter-spacing:.2em;color:{C.MOUT}">BONUS INCLUS</div>
 <div style="font:600 11pt/1.4 Montserrat;color:white;margin-top:1.6mm">10 modèles Excel prêts à l'emploi</div>
 <div style="font:400 9pt/1.45 'Source Sans 3';color:#EAF1FA;margin-top:1.2mm">Inventaire, plan de classement, registre de suivi, prêts, tableau de gestion, bordereau, procès-verbal, diagnostic, politique d'archivage et checklist de contrôle interne : listes déroulantes, calculs et alertes automatiques.</div>
</div>
'''
back = back[:a] + bonus + back[b:]
assert "VERDI IMBOLE" not in back and "verdiimbole0" not in back

for name, h in (("recto_promo", front), ("verso_promo", back)):
    HTML(string=h, base_url=str(C.ROOT / "06_MISE_EN_PAGE")).write_pdf(OUT / f"{name}.pdf")
    subprocess.run(["pdftoppm", "-r", "300", "-png", "-singlefile", str(OUT / f"{name}.pdf"), str(OUT / name)], check=True)
    print("ok", name)
