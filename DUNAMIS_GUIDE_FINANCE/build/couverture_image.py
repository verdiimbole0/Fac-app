"""Prépare l'illustration de bureau de la couverture à partir de l'image fournie par l'auteur :
recadrage de la scène (ordinateur, documents, stylo), agrandissement et fondu vers le haut."""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
src = Image.open(os.path.join(T, 'image_fournie_couverture.jpg')).convert('RGB').crop((228, 962, 934, 1230))
W, H = src.size[0] * 4, src.size[1] * 4
src = src.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2.4, percent=70, threshold=2))
src = ImageEnhance.Contrast(src).enhance(1.06)
c = np.asarray(src).astype(float)
y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
alpha = np.clip(y / 0.30, 0, 1) ** 1.4 * np.clip((1 - x) / 0.04, 0, 1) * np.clip(x / 0.02, 0, 1)
out = np.dstack([c, alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(os.path.join(T, 'couverture_bureau_couleur.png'), optimize=True)
print('illustration', W, H)
