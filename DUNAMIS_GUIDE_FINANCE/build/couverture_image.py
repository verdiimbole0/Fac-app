"""Prépare l'illustration de bureau de la couverture à partir de l'image fournie par l'auteur :
recadrage de la scène (ordinateur, documents, stylo), bleus passés en rouge, agrandissement et fondu vers le haut."""
import os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures')
src = Image.open(os.path.join(T, 'image_fournie_couverture.jpg')).convert('RGB').crop((228, 962, 934, 1230))
W, H = src.size[0] * 4, src.size[1] * 4
src = src.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2.4, percent=70, threshold=2))
src = ImageEnhance.Contrast(src).enhance(1.06)
hsv = np.asarray(src.convert('HSV')).astype(float)
h, s = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255
bleu = np.clip((s - 0.06) / 0.12, 0, 1) * ((h > 75) & (h < 265))    # zones bleues, turquoise et vert d'eau
hsv[..., 0] = np.where(bleu > 0, 254, hsv[..., 0])                      # teinte rouge
hsv[..., 1] = np.where(bleu > 0, np.clip(hsv[..., 1] * 1.25, 0, 255), hsv[..., 1])
rouge = np.asarray(Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')).astype(float)
orig = np.asarray(src).astype(float)
c = orig * (1 - bleu[..., None]) + rouge * bleu[..., None]
gris = c.mean(-1, keepdims=True)                                      # légère désaturation des gris bleutés restants
c = np.where((bleu[..., None] == 0), gris + (c - gris) * 0.35, c)
y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
alpha = np.clip(y / 0.30, 0, 1) ** 1.4 * np.clip((1 - x) / 0.04, 0, 1) * np.clip(x / 0.02, 0, 1)
out = np.dstack([c, alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(os.path.join(T, 'couverture_bureau_couleur.png'), optimize=True)
print('illustration', W, H)
