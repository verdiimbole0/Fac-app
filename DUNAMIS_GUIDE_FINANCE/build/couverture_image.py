"""Prépare l'illustration de bureau de la couverture à partir de l'image fournie par l'auteur.
Recadrage de la scène (ordinateur, documents, stylo), recoloration rouge et noir, fondu sur le papier."""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
im = Image.open(os.path.join(T, 'image_fournie_couverture.jpg')).convert('RGB')
im = im.crop((228, 962, 934, 1230))
W, H = im.size[0] * 4, im.size[1] * 4
im = im.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2.4, percent=70, threshold=2))
a = np.asarray(im).astype(float) / 255
L = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2])
L = np.clip((L - 0.30) / 0.68, 0, 1) ** 1.35            # contraste
mx, mn = a.max(-1), a.min(-1)
S = np.clip(((mx - mn) / np.maximum(mx, 1e-3) - 0.16) / 0.32, 0, 1)   # zones colorées (graphiques)
ink, paper, red = np.array([27, 27, 27]), np.array([244, 241, 236]), np.array([196, 22, 28])
base = ink + (paper - ink) * L[..., None]
tint = red * (1 - L[..., None]) * 1.0 + paper * L[..., None]
tint = red + (paper - red) * np.clip(L * 1.15, 0, 1)[..., None]
rgb = base * (1 - S[..., None]) + tint * S[..., None]
# fondu : haut, gauche et droite
y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
alpha = np.clip(y / 0.38, 0, 1) ** 1.6 * np.clip(x / 0.16, 0, 1) * np.clip((1 - x) / 0.06, 0, 1) * np.clip((1 - y) / 0.05, 0, 1)
out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(os.path.join(T, 'couverture_bureau.png'), optimize=True)
print('illustration', W, H)
