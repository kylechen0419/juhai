# The mural on the shutters of the garage: one wide sheet of paint, with alpha, laid on the steel by blender/garage.py
# python3 -I tools/mural.py <dela.ttf> <reggae.ttf> <out.png>
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as N
dela, reg, out = sys.argv[1:4]; W, H = 6400, 1160; rng = np.random.default_rng(6); sheet = Image.new('RGBA', (W, H)); 
def tint(a, c, k=1.): v = np.zeros((*a.shape, 4), np.uint8); v[..., :3] = c; v[..., 3] = np.clip(a * k, 0, 1) * 255; return Image.fromarray(v)
def put(im, x, y): sheet.alpha_composite(im, (max(0, int(x)), max(0, int(y))), (max(0, -int(x)), max(0, -int(y))))
yy, xx = np.mgrid[0:900, 0:1500]
def cloud(x, y, r, c, k=.8):
    "one pass of a fat cap: soft, grainy at the rim"
    n = int(r * 3); Y, X = np.mgrid[0:n, 0:n]; d = np.hypot(X - n / 2, (Y - n / 2) * 1.25) / r; a = np.exp(-d ** 2 * 1.9); a = a * (.55 + .9 * (rng.random((n, n)) < a * 1.6)); put(tint(a, c, k), x - n / 2, y - n / 2)
def splat(x, y, r, c, k=1.):
    n = int(r * 5); Y, X = np.mgrid[0:n, 0:n]; th = np.arctan2(Y - n / 2, X - n / 2); d = np.hypot(X - n / 2, Y - n / 2); R = np.full(th.shape, r * .8)
    for _ in range(17): a, w, l = rng.uniform(-math.pi, math.pi), rng.uniform(.05, .16), r * rng.uniform(.2, 1.35); q = np.abs((th - a + math.pi) % (2 * math.pi) - math.pi); R += l * np.exp(-(q / w) ** 2)
    a = np.clip(R - d + .5, 0, 1)
    for _ in range(26): t, u, q = rng.uniform(0, 6.3), r * rng.uniform(1.3, 2.4), r * rng.uniform(.02, .1); a = np.maximum(a, np.clip(q - np.hypot(X - n / 2 - math.cos(t) * u, Y - n / 2 - math.sin(t) * u) + .5, 0, 1))
    put(tint(a, c, k), x - n / 2, y - n / 2)
def stroke(P, w, c, k=1., drip=0):
    "a line drawn with a cap: thick where the hand is slow"
    P = np.array(P, float); t = np.linspace(0, len(P) - 1, 60 * len(P)); X = N.map_coordinates(P[:, 0], [t], order=3, mode='nearest'); Y = N.map_coordinates(P[:, 1], [t], order=3, mode='nearest'); im = Image.new('L', (W, H)); D = ImageDraw.Draw(im)
    for i in range(len(X)): r = w * (.75 + .25 * math.sin(i * .05)); D.ellipse((X[i] - r, Y[i] - r, X[i] + r, Y[i] + r), fill=255)
    for _ in range(drip): i = rng.integers(len(X)); L = rng.uniform(40, 190); D.line((X[i], Y[i], X[i], Y[i] + L), fill=255, width=int(w * .5)); D.ellipse((X[i] - w * .35, Y[i] + L - w * .4, X[i] + w * .35, Y[i] + L + w * .5), fill=255)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)), float) / 255; put(tint(a, c, k), 0, 0)
def piece(t, x, y, em, f, fill, ex, line, ang=0, shear=.1):
    "a whole piece: letters pushed into each other, a block behind them, a white halo"
    F = ImageFont.truetype(f, em); w = int(F.getlength(t) * 1.05) + em; h = int(em * 2.1); m = Image.new('L', (w, h)); X = em * .4
    for i, c in enumerate(t): q = Image.new('L', (w, h)); FF = ImageFont.truetype(f, int(em * rng.uniform(.92, 1.14))); ImageDraw.Draw(q).text((X, em * .3 + rng.uniform(-.06, .06) * em), c, font=FF, fill=255); q = q.rotate(rng.uniform(-5, 5), Image.BICUBIC, center=(X + em / 2, h / 2)); m = Image.fromarray(np.maximum(np.asarray(m), np.asarray(q))); X += F.getlength(c) * .93
    m = m.transform((w, h), Image.AFFINE, (1, shear, -shear * h / 2, 0, 1, 0), Image.BICUBIC).rotate(ang, Image.BICUBIC); A = (g := N.gaussian_filter(np.asarray(m, float) / 255, 2)) > .5; dist = N.distance_transform_edt(~A); e = em * .035; key = dist < e; blk = np.zeros_like(A)
    for i in range(0, int(em * .13), 3): blk |= np.roll(key, (i, -i), (0, 1))
    halo = N.distance_transform_edt(~blk) < e * .9; o = np.zeros((h, w, 4)); 
    def lay(a, c): a = np.asarray(a, float)[..., None]; o[..., :3] = o[..., :3] * (1 - a) + np.array(c)[None, None] / 255 * a; o[..., 3:] = np.maximum(o[..., 3:], a)
    lay(halo, line); lay(blk, ex); lay(key, (10, 8, 16)); Y = np.linspace(0, 1, h)[:, None]; mix = np.clip((Y - .25) * 2 + N.gaussian_filter(rng.normal(size=A.shape), 40) * 14, 0, 1)[..., None]; body = np.array(fill[0]) * (1 - mix) + np.array(fill[1]) * mix
    a = A.astype(float)[..., None]; o[..., :3] = o[..., :3] * (1 - a) + body / 255 * a; hi = A & ~np.roll(A, (int(e * .8), int(e * .8)), (0, 1)); lay(hi, (255, 255, 255)); inn = N.distance_transform_edt(A)
    for _ in range(int(9 * len(t))): cx, cy = rng.uniform(0, w), rng.uniform(h * .2, h * .8); r = rng.uniform(4, 15) * em / 400; b = (np.hypot(np.arange(w)[None] - cx, np.arange(h)[:, None] - cy) < r) & (inn > r); lay(b, (255, 255, 255))
    cols = np.where(blk.any(0))[0]; low = h - 1 - np.argmax(blk[::-1], 0)
    for q in rng.choice(cols, 5 * len(t)): L, r = rng.uniform(.05, .3) * em, rng.uniform(3, 8) * em / 400; lay((np.abs(np.arange(w)[None] - q) < r) & (np.arange(h)[:, None] > low[q] - 9) & (np.arange(h)[:, None] < low[q] + L), ex)
    put(Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8')), x, y)
MG, CY, LI, OR, PU, WH, YE, RE = (255, 30, 122), (25, 220, 255), (190, 255, 40), (255, 122, 20), (130, 60, 255), (240, 238, 232), (255, 214, 0), (235, 30, 50)
for _ in range(34): cloud(rng.uniform(0, W), rng.uniform(100, H), rng.uniform(120, 380), [MG, CY, PU, OR, LI, RE][rng.integers(6)], .55)
for _ in range(10): splat(rng.uniform(0, W), rng.uniform(100, 900), rng.uniform(40, 120), [MG, CY, LI, YE, PU][rng.integers(5)], .95)
# old tags underneath, then the pieces, then what somebody wrote over them last night
for t, x, y, e, c in (('全力', 80, 700, 190, WH), ('鐵', 1500, 80, 260, CY), ('格鬥', 2020, 760, 170, WH), ('街頭', 4150, 60, 200, WH), ('魂', 4880, 700, 240, LI), ('VS', 6020, 160, 220, WH)):
    F = ImageFont.truetype(reg, e); im = Image.new('L', (int(F.getlength(t)) + 80, int(e * 1.6))); ImageDraw.Draw(im).text((40, 20), t, font=F, fill=255); im = im.rotate(rng.uniform(-8, 10), Image.BICUBIC); put(tint(np.asarray(im, float) / 255, c, .8), x, y)
piece('全力', 330, 190, 470, dela, (YE, OR), RE, WH, 4); piece('巨骸', 2430, 60, 700, reg, (WH, (120, 220, 255)), PU, WH, 3, .13); piece('鐵拳'[0] + '魂', 1260, 330, 420, reg, (CY, PU), (20, 30, 120), WH, -4); piece('開戰', 4130, 260, 480, dela, (LI, (0, 180, 120)), (0, 70, 90), WH, 3); piece('街頭', 5230, 210, 440, reg, (MG, OR), (110, 0, 80), WH, -3)
stroke([(300, 960), (800, 1010), (1250, 900), (1700, 990), (2200, 900)], 9, WH, .9, 5); stroke([(3800, 1000), (4400, 930), (5000, 1030), (5900, 930)], 10, YE, .9, 6)
for x, y, c in ((2300, 200, WH), (3990, 300, CY)): # a star in one go, five straight lines
    Q = [(x + 95 + 95 * math.sin(i * 2.513), y + 100 - 100 * math.cos(i * 2.513)) for i in range(6)]
    for i in range(5): stroke([Q[i], ((Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2), Q[i + 1]], 7, c, 1, 1 if i % 2 else 0)
stroke([(1080, 170), (1160, 120), (1230, 190), (1150, 260), (1070, 200), (1120, 160)], 8, LI, 1, 2); stroke([(5000, 180), (5090, 250), (5000, 320)], 10, CY, 1); stroke([(5070, 180), (5160, 250), (5070, 320)], 10, CY, 1)
for _ in range(9): splat(rng.uniform(0, W), rng.uniform(60, 1000), rng.uniform(14, 46), [MG, CY, LI, YE][rng.integers(4)])
# paint on steel that is opened every day: scratched, thin at the slats
a = np.asarray(sheet).copy(); n = N.gaussian_filter(rng.normal(size=(H, W)), (1.2, 14)); n /= n.std(); m = N.gaussian_filter(rng.normal(size=(H, W)), 60); m /= m.std(); a[..., 3] = (a[..., 3] * np.clip(1.08 - np.clip(n - 1.9 + m * .5, 0, 1.4), .1, 1)).astype('uint8'); Image.fromarray(a).save(out)
