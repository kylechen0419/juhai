# The title and every name as the badge on a machine: heavy letters cut from plate, sliced once across, bevelled, bolted on a coloured backing.
# python3 -I tools/mark.py <heavy.ttf> <assets dir> [name...]
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as N
ttf, OUT = sys.argv[1:3]; only = sys.argv[3:]
NAMES = dict(sun='燭陽', bone='白葬', dragon='青鱗', king='無相王', flame='刑燼', lion='霜吼', moth='月繭', mount='負嶽', abyss='滄溟', sakura='緋櫻', phoenix='朱羽', asura='千臂')
INK = dict(sun='#f07a10', bone='#c9202c', dragon='#0c9a58', king='#c41a26', flame='#d9480f', lion='#1f86d8', moth='#3f55d8', mount='#e09a00', abyss='#0a938e', sakura='#e0406f', phoenix='#e23a14', asura='#7434d6')
RED = '#e8361c'; W = {'巨骸': ('logo', RED), '開戰': ('fight', RED), 'K.O.': ('ko', RED), '完勝': ('perf', '#e09a00'), '勝利': ('win', RED), '敗北': ('lose', '#4a5a6e'), '第一回合': ('r1', RED), '第二回合': ('r2', RED), '最終回合': ('rf', RED), '時間到': ('time', RED), '練習開始': ('train', '#0c9a8a'), 'VS': ('vs', RED)}
W.update({v: ('n_' + k, INK[k]) for k, v in NAMES.items()})
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); E, S = 230, 2
def word(t, name, ink):
    em = E * S; F = ImageFont.truetype(ttf, em); P = int(em * .3); w = int(F.getlength(t)) + 2 * P; h = int(em * 1.1) + 2 * P; b = F.getbbox(t); m = Image.new('L', (w, h)); D = ImageDraw.Draw(m); x = P
    for c in t: D.text((x, h / 2 - (b[1] + b[3]) / 2), c, font=F, fill=255, stroke_width=int(em * .008)); x += F.getlength(c) * .985
    # wide and low, leaning into the wind
    X = 1.10; W2 = int(w * X) + int(em * .2); sh = .16; m = m.transform((W2, h), Image.AFFINE, (1 / X, sh / X, -sh * h / 2 / X - .0 * em, 0, 1, 0), Image.BICUBIC); A = np.asarray(m, float) / 255; w = W2; yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # one cut across the whole word; what lies under it has slipped
    cut = yy - (h * .555 - (xx - w / 2) * .055); up = A * (cut < -em * .012); lo = N.shift(A, (0, -em * .035), order=1) * (cut > em * .012); A = np.maximum(up, lo); A = np.clip((N.gaussian_filter(A, 1.2) - .5) * 3 + .5, 0, 1); on = A > .5
    out = np.zeros((h, w, 3)); al = np.zeros((h, w)); d = N.distance_transform_edt(~on); full = N.distance_transform_edt(N.binary_closing(on, iterations=int(em * .02)) == 0)
    def lay(c, a):
        nonlocal out, al
        a = np.clip(a, 0, 1)[..., None]; out = out * (1 - a) + c * a; al = al * (1 - a[..., 0]) + a[..., 0]
    ring = lambda r: np.clip(em * r - full + .5, 0, 1); C = rgb(ink)
    lay(np.array([.03, .045, .07]), N.shift(ring(.118), (em * .035, em * .012), order=1)); lay(np.array([.055, .08, .115]), ring(.118)); lay(np.array([.95, .96, .97]), ring(.092))
    k = np.clip((yy - h * .2) / (h * .6), 0, 1)[..., None]; lay(C * (1.12 - .42 * k), ring(.074)); lay(np.array([.04, .06, .09]), np.clip(em * .026 - d + .5, 0, 1))
    # the plate: light from above, a hard horizon, a bevel all round
    ins = N.distance_transform_edt(on); hh = N.gaussian_filter(np.minimum(ins, em * .022), 1.2); gy, gx = np.gradient(hh); v = np.clip((yy - h * .24) / (h * .52), 0, 1); hz = np.clip((cut + em * .012) / 2, 0, 1); base = (1. - .16 * v) * (1 - hz) + (.70 + .30 * np.clip((cut / em) / .42, 0, 1)) * hz; rng = np.random.default_rng(len(t)); br = N.gaussian_filter(rng.normal(size=(h, w)), (.7, 40)); br /= br.std()
    f = np.clip(base + (gy * .50 + gx * .22) + br * .010, 0, 1)[..., None] * np.array([.965, .985, 1.]); lay(f, A)
    K = al > .02; R, Q = np.where(K.any(1))[0], np.where(K.any(0))[0]; p = 4; out, al = out[R[0] - p:R[-1] + p, Q[0] - p:Q[-1] + p], al[R[0] - p:R[-1] + p, Q[0] - p:Q[-1] + p]; H, WW = al.shape
    Image.fromarray((np.dstack([np.clip(out, 0, 1), al]) * 255 + .5).astype('uint8')).resize((WW // S, H // S), Image.LANCZOS).save(f'{OUT}/ui/{name}.webp', quality=88, method=6, alpha_quality=92); return H / em, WW / em
js = '// words cut from plate by tools/mark.py: file, height and width in the size of the letters\nexport const FORGED = {'
for t, (f, ink) in W.items():
    if only and f not in only: continue
    h, w = word(t, f, ink); js += f'\n  "{t}": ["{f}", {h:.3f}, {w:.3f}],'
if not only: open(OUT + '/../js/forged.js', 'w').write(js + '\n};\n')
