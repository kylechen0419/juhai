# The great words and the names, sprayed. White face, halftone in the paint of the machine, a black key line, two colours slipped out of register behind it, drips and overspray.
# python3 -I tools/spray.py <reggae.ttf> <assets dir> [name...]
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as N
ttf, OUT = sys.argv[1:3]; only = sys.argv[3:]
NAMES = dict(sun='燭陽', bone='白葬', dragon='青鱗', king='無相王', flame='刑燼', lion='霜吼', moth='月繭', mount='負嶽', abyss='滄溟', sakura='緋櫻', phoenix='朱羽', asura='千臂')
# first the halftone on the face, then the two that slip: near and far
INK = dict(sun=('#ff8a00', '#ff2d6f', '#ffd400'), bone=('#ff1f3d', '#ff1f3d', '#19e0ff'), dragon=('#12d977', '#12d977', '#ffe600'), king=('#ff1f3d', '#ff1f5a', '#ffc400'), flame=('#ff5a00', '#ff3d00', '#ffd400'), lion=('#17b6ff', '#17b6ff', '#b14bff'), moth=('#5b6bff', '#5b5bff', '#21f0e0'), mount=('#ffb400', '#ff9d00', '#19d3ff'), abyss=('#00d5c8', '#00d5c8', '#ff5ab4'), sakura=('#ff4f9a', '#ff2f8f', '#b7ff2a'), phoenix=('#ff3b12', '#ff2f3a', '#ffcf00'), asura=('#a24bff', '#a03bff', '#ffcf2e'))
HOT = ('#ff1f7a', '#ff1f7a', '#19e0ff'); W = {'巨骸': ('logo', HOT), '開戰': ('fight', HOT), 'K.O.': ('ko', ('#ff1f5a', '#ff1f5a', '#ffe600')), '完勝': ('perf', ('#ffb400', '#ff1f7a', '#ffe600')), '勝利': ('win', ('#ffb400', '#ff1f7a', '#ffe600')), '敗北': ('lose', ('#4a5bd8', '#3b46c8', '#8b3bff')), '第一回合': ('r1', HOT), '第二回合': ('r2', HOT), '最終回合': ('rf', ('#ff3b12', '#ff1f3d', '#ffe600')), '時間到': ('time', HOT), '練習開始': ('train', ('#12d977', '#12d977', '#19e0ff')), 'VS': ('vs', HOT)}
W.update({v: ('n_' + k, INK[k]) for k, v in NAMES.items()})
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); g = lambda a, s: N.gaussian_filter(a, s, mode='constant')
E = 230; S = 2
def word(t, name, ink):
    rng = np.random.default_rng(sum(map(ord, t))); em = E * S; P = int(em * .34); glyphs = []; X = 0
    for i, c in enumerate(t):
        k = 1 + rng.uniform(-.05, .09) + (.10 if i == 0 and len(t) < 4 else 0); F = ImageFont.truetype(ttf, int(em * k)); b = F.getbbox(c); im = Image.new('L', (b[2] - b[0] + 60, b[3] - b[1] + 60)); ImageDraw.Draw(im).text((30 - b[0], 30 - b[1]), c, font=F, fill=255)
        im = im.rotate(rng.uniform(-3.2, 3.2), Image.BICUBIC, expand=True); glyphs.append((im, X, rng.uniform(-.03, .03) * em)); X += int((im.width - 60) * .955 + (em * .03 if t.isascii() else 0))
    w = X + 2 * P + 40; h = int(em * 1.25) + 2 * P; m = Image.new('L', (w, h))
    for im, x, dy in glyphs: y = int(P + em * .6 - im.height / 2 + dy); q = Image.new('L', (w, h)); q.paste(im, (P + x, y)); m = Image.fromarray(np.maximum(np.asarray(m), np.asarray(q)))
    # it leans and climbs, as a hand writes on a wall
    sh, up = .13, -.045; m = m.transform((w, h), Image.AFFINE, (1, sh, -sh * h / 2, -up, 1, up * w / 2), Image.BICUBIC); A = np.asarray(m, float) / 255
    # the edge of a cap is never quite clean
    n = g(rng.normal(size=A.shape), 3); n /= n.std(); A = np.clip((g(A, 1.6) - .5 + .05 * n) * 3.2 + .5, 0, 1); yy, xx = np.mgrid[0:h, 0:w]
    # what runs down
    D = np.zeros_like(A); col = np.where((A > .5).any(0))[0]; low = h - 1 - np.argmax((A > .5)[::-1], 0)
    for x in rng.choice(col, max(3, len(t) * 2), replace=False):
        L = rng.uniform(.06, .26) * em; r = rng.uniform(2.4, 5.2) * S / 2; y0 = low[x] - 8; e = np.clip((yy - y0) / L, 0, 1); rr = r * (1 - .35 * e) ; bulb = np.hypot(xx - x, (yy - y0 - L) * .8) < r * 1.35; D = np.maximum(D, ((np.abs(xx - x) < rr) & (yy > y0) & (yy < y0 + L)) | bulb)
    D = g(D, 1.1); fat = lambda a, r: 1 - np.clip(N.distance_transform_edt(a < .5) - r, 0, 1); key = fat(np.maximum(A, D * .0), 8 * S / 2 + 3); near = np.zeros_like(A); far = np.zeros_like(A)
    for i in range(1, 9): near = np.maximum(near, N.shift(key, (i * 1.5 * S / 2, i * 1.7 * S / 2), order=1))
    far = N.shift(key, (17 * S / 2 , -13 * S / 2), order=1); far = np.maximum(far, N.shift(D, (17 * S / 2, -13 * S / 2), order=1)); near = np.maximum(near, D)
    # overspray: dust round the word and a few fat drops
    dust = g(key, 26 * S / 2) ** 1.25 * .5; grain = rng.random(A.shape); fog = np.clip(dust * (.35 + 1.3 * (g(grain, .8) > .5)), 0, 1) * .62; drop = np.zeros_like(A)
    for _ in range(46): a, r = rng.uniform(0, 2 * math.pi), abs(rng.normal()) ; cx, cy = w / 2 + math.cos(a) * w * .46 * min(1.02, .7 + r * .3), h / 2 + math.sin(a) * em * (.62 + .1 * r); q = rng.uniform(1.2, 6.5) * S / 2 * (1 if rng.random() > .14 else 1.9); drop = np.maximum(drop, np.clip(q - np.hypot(xx - cx, yy - cy) + .5, 0, 1))
    c0, c1, c2 = map(hexc, ink); out = np.zeros((h, w, 3)); al = np.zeros((h, w))
    def lay(c, a):
        nonlocal out, al
        a = np.clip(a, 0, 1)[..., None]; out = out * (1 - a) + c * a; al = al * (1 - a[..., 0]) + a[..., 0]
    lay(c1, fog); lay(c2, drop); lay(c2, far); lay(c1, near); lay(np.array([.03, .02, .05]), key)
    # the face: bone white, dots of the paint swelling towards the foot, a streak where the can was close
    a = math.radians(24); u = (xx * math.cos(a) + yy * math.sin(a)) / (8.4 * S / 2); v = (-xx * math.sin(a) + yy * math.cos(a)) / (8.4 * S / 2); ys = np.where((A > .5).any(1))[0]; q = np.clip((yy - ys[0]) / (ys[-1] - ys[0]), 0, 1); rad = np.clip((q - .40) * 1.25, 0, .8); dots = np.clip((rad - np.hypot(u % 1 - .5, v % 1 - .5)) * 6 + .5, 0, 1) * (rad > .03)
    lay(np.array([1., .985, .96]), A); lay(c0, A * dots)
    keep = al > .02; R, C = np.where(keep.any(1))[0], np.where(keep.any(0))[0]; # the box is the word itself with a little air; the dust fades inside it
    K = np.where((key > .5).any(1))[0], np.where((key > .5).any(0))[0]; pad = int(.15 * em); y0, y1, x0, x1 = max(0, K[0][0] - pad), min(h, K[0][-1] + pad + int(.05 * em)), max(0, K[1][0] - pad), min(w, K[1][-1] + pad); out, al = out[y0:y1, x0:x1], al[y0:y1, x0:x1]; hh, ww = al.shape
    ed = np.minimum(np.minimum.outer(np.minimum(np.arange(hh), np.arange(hh)[::-1]), np.full(ww, 9e9)), np.minimum(np.arange(ww), np.arange(ww)[::-1])[None]) / (.10 * em); al = al * np.clip(ed, 0, 1) ** .6
    rgb = Image.fromarray((np.dstack([np.clip(out / np.maximum(np.where(al[..., None] > 0, 1, 1), 1e-3), 0, 1), al]) * 255 + .5).astype('uint8')); rgb = rgb.resize((ww // S, hh // S), Image.LANCZOS); rgb.save(f'{OUT}/ui/{name}.webp', quality=86, method=6, alpha_quality=88); return hh / em, ww / em
js = '// words sprayed by tools/spray.py: file, height and width in the size of the letters\nexport const FORGED = {'
for t, (f, ink) in W.items():
    if only and f not in only: continue
    h, w = word(t, f, ink); js += f'\n  "{t}": ["{f}", {h:.3f}, {w:.3f}],'
if not only: open(OUT + '/../js/forged.js', 'w').write(js + '\n};\n')
