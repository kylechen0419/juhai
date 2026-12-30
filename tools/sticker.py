# The skills as stickers, and the strokes of paint the interface lies on.
# python3 -I tools/sticker.py <em.png: 5 x 12 drawings by tools/emblem.js> <assets>
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
E, A = sys.argv[1:3]; C = 256; rng = np.random.default_rng(3); src = Image.open(E).convert('RGBA'); out = Image.new('RGBA', (5 * C, 12 * C))
for r in range(12):
    for c in range(5):
        q = src.crop((c * 384, r * 384, c * 384 + 384, r * 384 + 384)); b = q.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox(); q = q.crop(b); k = 206 / max(q.size); q = q.resize((round(q.width * k), round(q.height * k)), Image.LANCZOS); t = Image.new('RGBA', (C, C)); t.alpha_composite(q, ((C - q.width) // 2, (C - q.height) // 2)); a = np.asarray(t, float) / 255
        d = N.distance_transform_edt(a[..., 3] < .3); w = np.clip(8.5 - d, 0, 1); dk = np.clip(12.5 - N.shift(d, (3, 0), order=1, cval=99), 0, 1) * .8   # cut out along a white rim, a shadow under it
        o = np.zeros((C, C, 4)); al = np.maximum(w, dk); o[..., :3] = w[..., None]; o[..., 3] = al; p = a[..., 3:]; o[..., :3] = o[..., :3] * (1 - p) + a[..., :3] * p; o[..., 3:] = np.maximum(o[..., 3:], p); out.paste(Image.fromarray((o * 255).astype('uint8')), (c * C, r * C))
out.save(f'{A}/arts.webp', quality=84, method=6)
def swipe(name, w, h, seed, q=70):
    "one pull of a wide brush, dry at the end: only the alpha matters, the page gives the colour"
    g = np.random.default_rng(seed); Y, X = np.mgrid[0:h, 0:w]; u, v = X / w, Y / h; hair = N.gaussian_filter1d(g.normal(size=(h, 1)), 1.6, axis=0); hair = hair / hair.std(); long = N.gaussian_filter(g.normal(size=(h, w)), (1.1, 60)); long /= long.std(); lo = N.gaussian_filter1d(g.normal(size=(1, w)), 40, axis=1); lo /= lo.std(); hi = N.gaussian_filter1d(g.normal(size=(1, w)), 40, axis=1); hi /= hi.std()
    start, end = .025 + .012 * hair, .93 + .035 * hair; dry = np.clip((u - .5) / .5, 0, 1) ** 1.6
    a = np.clip((u - start) * w / 3, 0, 1) * np.clip((end - u) * w / 5, 0, 1) * np.clip((v - .07 - .022 * lo) * h / 2.5, 0, 1) * np.clip((.93 + .022 * hi - v) * h / 2.5, 0, 1); a *= np.clip(1.6 - dry * 2.1 - long * .62 * (.25 + dry), 0, 1)
    for _ in range(40): x, y, r = g.uniform(0, w), g.uniform(0, h), g.exponential(2.2) + .8; a = np.maximum(a, np.clip(r - np.hypot(X - x, Y - y) + .5, 0, 1) * (u > .3))
    im = np.full((h, w, 4), 255, np.uint8); im[..., 3] = a * 255; Image.fromarray(im).save(f'{A}/ui/{name}.webp', quality=q, alpha_quality=80, method=6)
swipe('swipe', 900, 190, 5); swipe('swipe2', 900, 190, 9)
