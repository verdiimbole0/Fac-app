#!/usr/bin/env python3
"""Variantes « promo » des couvertures, sans nom d'auteur, pour les visuels de vente.
La couverture arrière remplace l'encadré auteur par un encadré « Bonus Excel »."""
import pathlib, re, subprocess
from weasyprint import HTML
import covers

ROOT = covers.ROOT
OUT = ROOT / "08_MARKETING" / "build"
OUT.mkdir(parents=True, exist_ok=True)

def front_promo():
    h = covers.front()
    h = re.sub(r'<div class="abs" style="left:26mm;top:268mm;[^"]*">VERDI IMBOLE</div>', "", h)
    h = h.replace(f'<rect x="20" y="268.6" width="3.2" height="3.2" rx="0.6" fill="{covers.MOUT}"/>', "")
    return h

def back_promo():
    h = covers.back()
    start = h.index('<div class="abs" style="left:22mm;top:248mm;')
    end = h.index("</div>\n</div>", start) + len("</div>\n</div>")
    M, N2, PL = covers.MOUT, covers.NAVY2, covers.PASTL
    bonus = f'''<div class="abs" style="left:22mm;top:248mm;width:156mm;background:{N2};border-radius:3.2mm;border-left:1.6mm solid {M};padding:4.4mm 5.5mm">
 <div style="font:800 10pt Montserrat;letter-spacing:.2em;color:{M}">BONUS INCLUS · 10 MODÈLES EXCEL</div>
 <div style="font:400 9.2pt/1.45 'Source Sans 3';color:#EAF1FA;margin-top:1.5mm;text-align:justify">Inventaire, plan de classement, registre de suivi, fiche de prêt, tableau de gestion, bordereau de versement, procès-verbal de destruction, diagnostic, politique d'archivage et checklist de contrôle interne : <b style="color:white">listes déroulantes, calculs et alertes automatiques, exemple rempli.</b></div>
</div>'''
    return h[:start] + bonus + h[end:]

if __name__ == "__main__":
    for name, fn in (("promo_avant", front_promo), ("promo_arriere", back_promo)):
        h = fn()
        assert "VERDI IMBOLE" not in h and "verdiimbole" not in h, name
        HTML(string=h, base_url=str(ROOT / "06_MISE_EN_PAGE")).write_pdf(OUT / f"{name}.pdf")
        subprocess.run(["pdftoppm", "-r", "300", "-png", "-singlefile", str(OUT / f"{name}.pdf"), str(OUT / name)], check=True)
        print("ok", name)
