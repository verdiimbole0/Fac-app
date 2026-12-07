# -*- coding: utf-8 -*-
"""Icônes vectorielles bicolores (Phosphor « duotone », licence MIT) recolorées aux couleurs de la charte.
Trait principal dans la couleur demandée, aplat secondaire en rose poudré (ou bleu nuit sur fond rose)."""
import os, re
from content import NAVY, ROSE, CREAM

HERE = os.path.dirname(os.path.abspath(__file__))
ICON_DIR = os.path.join(HERE, "assets", "icons_ph")
LIGHTS = {"FFFFFF", CREAM, "EADDD0", "F8F1EA"}

def accent_for(color, accent=None):
    if accent: return accent, 0.9
    c = color.upper()
    if c in (ROSE, "C98A7E", "A35F52"): return NAVY, 0.22
    if c in LIGHTS: return ROSE, 0.9
    return ROSE, 0.55

def svg(name, color=NAVY, size=None, accent=None):
    s = open(os.path.join(ICON_DIR, name + ".svg"), encoding="utf-8").read()
    ac, op = accent_for(color, accent)
    s = s.replace('fill="currentColor"', f'fill="#{color}"')
    s = s.replace('opacity="0.2"', f'fill="#{ac}" opacity="{op}"')
    if size: s = s.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1)
    return s
