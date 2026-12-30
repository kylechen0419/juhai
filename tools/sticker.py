# The skills as decals: a thin white film round each drawing.
# python3 -I tools/sticker.py <em.png: 5 x 12 drawings by tools/emblem.js> <assets>
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
E, A = sys.argv[1:3]; C = 256; rng = np.random.default_rng(3); src = Image.open(E).convert('RGBA'); out = Image.new('RGBA', (5 * C, 12 * C))
for r in range(12):
    for c in range(5):
        q = src.crop((c * 384, r * 384, c * 384 + 384, r * 384 + 384)); b = q.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox(); q = q.crop(b); k = 222 / max(q.size); q = q.resize((round(q.width * k), round(q.height * k)), Image.LANCZOS); t = Image.new('RGBA', (C, C)); t.alpha_composite(q, ((C - q.width) // 2, (C - q.height) // 2)); a = np.asarray(t, float) / 255
        d = N.distance_transform_edt(a[..., 3] < .3); w = np.clip(6 - d, 0, 1); dk = np.clip(8.5 - d, 0, 1) * .85   # a white film, a dark line round it
        o = np.zeros((C, C, 4)); al = np.maximum(w, dk); o[..., :3] = w[..., None]; o[..., 3] = al; p = a[..., 3:]; o[..., :3] = o[..., :3] * (1 - p) + a[..., :3] * p; o[..., 3:] = np.maximum(o[..., 3:], p); out.paste(Image.fromarray((o * 255).astype('uint8')), (c * C, r * C))
out.save(f'{A}/arts.webp', quality=84, method=6)
