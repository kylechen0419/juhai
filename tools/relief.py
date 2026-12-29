# Everything of the interface that has a body: the pictures of the skills, the great words, the rims and plates of the buttons.
# A drawing becomes a height, the height a surface, and the surface is lit like metal in a dark hall: one soft lamp above, a cold rim from below, brushed grain.
# python3 -I tools/relief.py <drawings.png from emblem.js> <serif.ttf> <assets dir> [arts|words|parts]
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as N
src, ttf, OUT = sys.argv[1:4]; what = sys.argv[4:] or ['arts', 'words', 'parts']
rng = np.random.default_rng(7)
g = lambda a, s: N.gaussian_filter(a, s, mode='nearest')
def grain(h, w, k=1.0):
    "brushed steel with wear: long fine lines, a few scratches, broad stains"
    a = g(rng.normal(size=(h, w)), (.55, 16)); a /= a.std(); b = g(rng.normal(size=(h, w)), 26); b /= b.std() + 1e-9; c = g(rng.normal(size=(h, w)), 1.1); c /= c.std()
    return 1 + k * (.05 * a + .055 * b + .035 * c)
def env(nx, ny, nz):
    "what a mirror in the hall would see: a wide lamp overhead, its narrow twin at the left, a dim floor, a cold line at the horizon"
    ry = 2 * nz * ny; rx = 2 * nz * nx; rz = 2 * nz * nz - 1
    lamp = np.exp(-((ry - .72) / .26) ** 2) * (.55 + .45 * np.exp(-(rx / .7) ** 2)); side = np.exp(-((rx + .74) / .2) ** 2) * np.exp(-((ry - .2) / .5) ** 2); rim = np.exp(-((ry + .78) / .16) ** 2)
    return .16 + .22 * np.clip(rz, 0, 1) + 1.35 * lamp + .75 * side, rim
def light(H, alb, rough=1.0, scale=1.0):
    gy, gx = np.gradient(g(H, rough)); nx, ny = -gx * scale, gy * scale; l = np.sqrt(nx * nx + ny * ny + 1); e, rim = env(nx / l, ny / l, 1 / l)
    ao = np.clip(1 - .055 * np.clip(g(H, 7) - H, 0, 9), .35, 1)[..., None]
    return alb * (e * grain(*H.shape))[..., None] * ao + rim[..., None] * np.array([.10, .15, .22])
tone = lambda c: (lambda v: v * v * (3 - 2 * v) * .55 + v * .45)(np.clip(c * (1 + c / 6.) / (1 + c * .62), 0, 1) ** (1 / 2.2))
def save(rgb, a, f, q=88):
    Image.fromarray((np.dstack([tone(rgb), np.clip(a, 0, 1)]) * 255 + .5).astype('uint8')).save(f, quality=q, method=6, alpha_quality=92)
STEEL = np.array([.70, .67, .61]); BONE = np.array([.92, .84, .70]); GUN = np.array([.105, .108, .115])
if 'arts' in what:
    im = np.asarray(Image.open(src).convert('RGBA'), float) / 255; Z = 384; R, C = im.shape[0] // Z, im.shape[1] // Z; sheet = np.zeros((R * 192, C * 192, 3))
    y, x = np.mgrid[-1:1:Z * 1j, -1:1:Z * 1j]; r = np.hypot(x, y); th = np.arctan2(y, x)
    for i in range(R):
        for j in range(C):
            t = im[i * Z:(i + 1) * Z, j * Z:(j + 1) * Z]; a = t[..., 3]; c = t[..., :3] ** 2.2; lum = t[..., :3] @ [.3, .59, .11]; sat = t[..., :3].max(2) - t[..., :3].min(2)
            body = (a > .5) & (lum > .085); d = N.distance_transform_edt(body); b = 13.; bev = np.sqrt(np.clip(1 - (1 - np.clip(d / b, 0, 1)) ** 2, 0, 1)) * b * .62
            H = bev + g(np.where(body, lum, 0), 1.6) * 5; cov = g(((a > .5) & (lum > .085)).astype(float), .8)
            # neutral parts are bare steel; what was painted keeps a little of its paint, like worn enamel
            m = (np.clip(sat * 1.7 - .1, 0, .85))[..., None]; gr = c @ [.3, .59, .11]; paint = (c * .72 + gr[..., None] * .28) * .62 + .01
            alb = STEEL * (.42 + .6 * lum[..., None]) * (1 - m) + paint * m; met = light(H, alb * np.array([2.7, 2.65, 2.5]), 1.2, 1.15)
            # the dish it lies in: turned gunmetal, darker towards the middle, with the shadow of the relief on it
            dish = (GUN * (.12 + .26 * np.clip(r, 0, 1)[..., None] ** 2)) * (1 + .5 * np.cos(2 * (th + .9)) ** 6 * np.clip(r, 0, 1) ** .7)[..., None] * (1 + .06 * np.sin(r * 190))[..., None] * grain(Z, Z, .5)[..., None]
            if j == 4: q = (paint * a[..., None]).sum((0, 1)) / a.sum(); dish += np.exp(-(r / .62) ** 2)[..., None] * q * .2
            sh = np.roll(g(cov, 7), (9, 3), (0, 1)) * .75; dish *= (1 - sh)[..., None]
            o = dish * (1 - cov[..., None]) + met * cov[..., None]; o *= np.clip(1.25 - .55 * r ** 3, .3, 1)[..., None]
            v = tone(o); sheet[i * 192:(i + 1) * 192, j * 192:(j + 1) * 192] = v.reshape(192, 2, 192, 2, 3).mean((1, 3))
    Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype('uint8')).save(OUT + '/arts.webp', quality=88, method=6)
if 'words' in what:
    names = dict(sun='燭陽', bone='白葬', dragon='青鱗', king='無相王', flame='刑燼', lion='霜吼', moth='月繭', mount='負嶽', abyss='滄溟', sakura='緋櫻', phoenix='朱羽', asura='千臂')
    W = {'巨骸': 'logo', '開戰': 'fight', 'K.O.': 'ko', '完勝': 'perf', '勝利': 'win', '敗北': 'lose', '第一回合': 'r1', '第二回合': 'r2', '最終回合': 'rf', '時間到': 'time', '練習開始': 'train', 'VS': 'vs'}; W.update({v: 'n_' + k for k, v in names.items()})
    E = 260; js = '// words cast in metal by tools/relief.py: file, height and width in the size of the letters\nexport const FORGED = {'; S2 = 2
    for t, f in W.items():
        F = ImageFont.truetype(ttf, E * S2); gap = int(E * S2 * (.02 if t.isascii() else .06)); ws = [int(F.getlength(c)) for c in t]; w = sum(ws) + gap * (len(t) - 1) + 80; h = int(E * S2 * 1.5); m = Image.new('L', (w, h)); D = ImageDraw.Draw(m); X = 40
        for c, k in zip(t, ws): D.text((X, 20), c, font=F, fill=255); X += k + gap
        A = np.asarray(m, float) / 255; ys, xs = np.where(A > .1); A = A[ys.min() - 12:ys.max() + 13, xs.min() - 12:xs.max() + 13]; A = np.pad(A, ((0, A.shape[0] % 2), (0, A.shape[1] % 2)))
        # a flat worn face with one fine edge that catches the lamp; bright at the head, going into the dark at the foot
        d = N.distance_transform_edt(A > .5); H = np.minimum(d, 6) * .8; wear = g(rng.normal(size=A.shape), 9); wear = np.clip(wear / wear.std() * .5 + .1, 0, 1); pit = g(rng.normal(size=A.shape), 1.6); H -= np.clip(pit / pit.std() - 1.7, 0, 1.2) * 2.2 * wear
        cool = dict(lose=.55).get(f, 1); alb = (BONE if f in ('logo', 'win', 'perf', 'fight', 'ko') else STEEL * 1.12) * cool * (1 - .22 * wear[..., None]); o = light(H, alb * 1.5, 1.1, 1.); yy = np.linspace(1.75, .5, A.shape[0])[:, None, None]; o = o * yy
        v = np.dstack([tone(o), A]); q = v.reshape(v.shape[0] // 2, 2, v.shape[1] // 2, 2, 4); al = q[..., 3:]; rgb = (q[..., :3] * al).sum((1, 3)) / np.maximum(al.sum((1, 3)), 1e-3); Image.fromarray((np.clip(np.dstack([rgb, al.mean((1, 3))]), 0, 1) * 255 + .5).astype('uint8')).save(f'{OUT}/ui/{f}.webp', quality=88, method=6)
        js += f'\n  "{t}": ["{f}", {A.shape[0] / 2 / E:.3f}, {A.shape[1] / 2 / E:.3f}],'
    open(OUT + '/../js/forged.js', 'w').write(js + '\n};\n')
if 'parts' in what:
    Z = 512; y, x = np.mgrid[-1:1:Z * 1j, -1:1:Z * 1j]; r = np.hypot(x, y); th = np.arctan2(y, x); aa = 2.2 / Z * 2
    step = lambda e0, e1, v: np.clip((v - e0) / (e1 - e0), 0, 1) ** 2 * (3 - 2 * np.clip((v - e0) / (e1 - e0), 0, 1)); disc = lambda R: 1 - step(R - aa, R, r)
    def turned(H, alb, k=1.):
        "metal cut on a lathe: grain runs round, so the light falls in two opposite fans"
        fan = .55 + 1.05 * np.abs(np.cos(th + 1.02)) ** 7 + .5 * np.abs(np.cos(th - .62)) ** 16; o = light(H * Z / 2, alb, 1.2, 1.); line = g(rng.normal(size=1400), 1.); line = line / line.std(); return o * (1 + k * (fan - 1))[..., None] * (1 + .05 * line[np.clip((r * 900).astype(int), 0, 1399)])[..., None]
    # the rim round a button: a chamfer, a flat, a groove, a chamfer going down
    H = .05 * (1 - step(.93, .995, r)) - .05 * (1 - step(.80, .85, r)) - .012 * np.exp(-((r - .895) / .008) ** 2); a = disc(.995) * step(.795, .81, r); save(turned(H, GUN * 3.1), a, OUT + '/ui/rim.webp')
    # a cap one can press: shallow dish
    H = .055 * (1 - step(.9, .995, r)) + .03 * r ** 2; save(turned(H, GUN * 1.7, .8), disc(.995), OUT + '/ui/cap.webp')
    # the stick: the well it moves in, and its head
    H = .045 * (1 - step(.94, .995, r)) - .045 * (1 - step(.84, .89, r)); a = disc(.995) * (step(.83, .85, r) * .92 + .34 * (1 - step(.83, .85, r))); o = turned(H, GUN * 2.4); o[r < .84] = [.012, .013, .016]
    for k in range(4): d = np.abs((th - k * np.pi / 2 + np.pi) % (2 * np.pi) - np.pi); o[(d < .013) & (r > .905) & (r < .945)] = BONE * .8
    save(o, a, OUT + '/ui/well.webp')
    H = .10 * (1 - step(.78, .995, r)) + .05 * r ** 2 * (r < .78) - .02 * np.exp(-((r - .78) / .012) ** 2); save(turned(H, GUN * 3.6, .9), disc(.995), OUT + '/ui/knob.webp')
    # plates for what one presses in the pages: nine slices of 40
    for f, alb in (('plate', GUN * 1.5), ('gold', np.array([.40, .265, .115]))):
        h, w = 200, 640; yy, xx = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)).astype(float); H = np.minimum(d, 7) * .55 - 1.6 * np.exp(-((d - 13) / 1.5) ** 2); o = light(H, np.broadcast_to(alb, (h, w, 3)), .9, 1.) * np.linspace(1.35, .75, h)[:, None, None]; Image.fromarray((tone(o) * 255 + .5).astype('uint8')).save(OUT + f'/ui/{f}.webp', quality=88, method=6)
