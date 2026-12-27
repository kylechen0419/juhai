"""Tileable PBR textures for 巨骸, generated from periodic noise. Run: python textures.py <outdir>"""
import sys, numpy as np
from PIL import Image, ImageDraw
OUT = sys.argv[1]
N = 1024
rng = np.random.default_rng(7)

def noise(beta, seed, n=N, lo=1):
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1
    amp = k ** (-beta / 2); amp[k < lo] = 0
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * amp).real
    a -= a.min(); return a / a.max()

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * .5 + .5

def save(name, a, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(f'{OUT}/{name}.jpg', quality=q)

def mix(a, b, t):
    return a + (np.asarray(b) - a) * t[..., None]

# ---- metal plating: irregular panels, seams, rivets, rust, streaks, scratches
img = Image.new('L', (N, N), 255); d = ImageDraw.Draw(img)
tone = Image.new('L', (N, N), 128); dt = ImageDraw.Draw(tone)
riv = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(riv)
def split(x0, y0, x1, y1, depth):
    w, h = x1 - x0, y1 - y0
    if depth == 0 or (min(w, h) < 150 and rng.random() < .6) or min(w, h) < 80:
        dt.rectangle([x0, y0, x1, y1], fill=int(rng.integers(92, 164)))
        d.rectangle([x0, y0, x1, y1], outline=0, width=3)
        if rng.random() < .6:
            for x in range(x0 + 14, x1 - 8, 34):
                for y in (y0 + 13, y1 - 13): dr.ellipse([x - 3, y - 3, x + 3, y + 3], fill=255)
        if rng.random() < .22 and w > 100 and h > 100:
            for i in range(5):
                y = y0 + h * .3 + i * 11
                d.rectangle([x0 + w * .25, y, x0 + w * .75, y + 4], fill=20)
        return
    if w > h:
        m = int(x0 + w * rng.choice([.33, .5, .62])); split(x0, y0, m, y1, depth - 1); split(m, y0, x1, y1, depth - 1)
    else:
        m = int(y0 + h * rng.choice([.36, .5, .66])); split(x0, y0, x1, m, depth - 1); split(x0, m, x1, y1, depth - 1)
split(0, 0, N, N, 6)
seam = np.asarray(img) / 255.; tn = np.asarray(tone) / 255.; rv = np.asarray(riv) / 255.
n1, n2, n3 = noise(2.2, 1, lo=2), noise(1.4, 2, lo=6), noise(3, 3)
streak = noise(1.2, 4, lo=4)
streak = sum(np.roll(streak, i, 0) for i in range(0, 90, 3)) / 30
streak = (streak - streak.min()) / np.ptp(streak)
rust = ss(.52, .68, n1 * .6 + n2 * .25 + streak * .3 + (1 - seam) * .1)
edge = np.clip(sum(np.roll(1 - seam, s, a) for s in (-3, -2, 2, 3) for a in (0, 1)), 0, 1)
chip = edge * ss(.5, .6, n2)
scr = Image.new('L', (N, N), 0); ds = ImageDraw.Draw(scr)
for _ in range(260):
    x, y = rng.integers(0, N, 2); a = rng.normal(1.1, .5); l = rng.integers(10, 80)
    ds.line([x, y, x + np.cos(a) * l, y + np.sin(a) * l], fill=int(rng.integers(60, 200)), width=1)
scr = np.asarray(scr) / 255.
base = (.72 + (tn - .5) * .5 + (n2 - .5) * .22 - (streak - .5) * .4)[..., None] * np.ones(3)
base = mix(base, [.38, .21, .12], rust * .85)
base = mix(base, [.92, .9, .86], np.clip(chip * .7 + scr * .35, 0, 1))
base *= (.35 + .65 * seam)[..., None]
save('metal_c', base)
h = seam * 2.2 + rv * 1.2 + (tn - .5) * .8 + n2 * .5 + rust * n2 * 1.2 - scr * .3
save('metal_n', normal(h, 1.1), 90)
rough = np.clip(.5 + (n2 - .5) * .5 + rust * .4 - chip * .25 - scr * .2, .15, 1)
met = np.clip(.75 - rust * .7 + chip * .25, 0, 1)
save('metal_r', np.dstack([seam * .5 + .5, rough, met]))

# ---- ground: wind ripples + grit
yy, xx = np.mgrid[0:N, 0:N] / N
warp = noise(3, 11) * 1.3 + noise(2.4, 12, lo=4) * .35
rip = np.sin((yy * 22 + warp * 5) * 2 * np.pi) * .5 + .5
rip = rip ** 1.5 * ss(.3, .6, noise(3, 13))
grit = noise(.6, 14, lo=20)
h = rip * 3 + noise(2, 15, lo=3) * 5 + grit * 1.6
save('sand_n', normal(h, .9), 88)
v = .74 + (rip - .5) * .14 + (noise(2, 16) - .5) * .5 + (grit - .5) * .35
save('sand_c', v[..., None] * np.array([1, .985, .96]))

# ---- facade: 8x8 storeys of windows, some lit (alpha handled as separate emissive map)
C = 128
con = .55 + (noise(2, 21) - .5) * .5 - (streak - .5) * .35
f = con[..., None] * np.array([1, .97, .92]); e = np.zeros((N, N, 3)); hh = np.ones((N, N)); ro = np.full((N, N), .85)
for r in range(8):
    f[r * C:r * C + 12] *= .72; hh[r * C:r * C + 12] = 1.6
    for c in range(8):
        y0, x0 = r * C + 34, c * C + 18
        s = np.s_[y0:y0 + 72, x0:x0 + 92]
        g = rng.random()
        hh[s] = -.6; ro[s] = .15
        f[s] = np.array([.07, .09, .11]) * (1 + rng.random())
        if g < .25: f[s] = .025; ro[s] = .95
        elif g < .37:
            col = np.array([1, .62, .28]) if rng.random() < .8 else np.array([.4, .85, 1])
            grad = np.linspace(1, .45, 72)[:, None, None]
            e[s] = col * grad * (.5 + .5 * rng.random()); f[s] = col * .3
        f[y0:y0 + 72, x0 + 44:x0 + 48] = .2; e[y0:y0 + 72, x0 + 44:x0 + 48] = 0
        if g > .9: f[y0 + 72:y0 + 100, x0 + 10:x0 + 80] *= .6
save('facade_c', f); save('facade_e', e); save('facade_n', normal(hh + n2 * .3, 1.2), 88)
save('facade_r', np.dstack([np.ones((N, N)), ro, np.zeros((N, N))]), 80)

# ---- soft smoke puff atlas (2x2), alpha in luminance
S = 256; a = np.zeros((512, 512))
gy, gx = np.mgrid[0:S, 0:S] / S * 2 - 1
for i in range(4):
    r = np.hypot(gx, gy); m = noise(2.6, 30 + i, S, 2)
    p = ss(1, .15, r + (m - .5) * 1.5) * ss(1, .8, r) * (.45 + .75 * noise(2.2, 40 + i, S, 3))
    a[i // 2 * S:i // 2 * S + S, i % 2 * S:i % 2 * S + S] = p
save('puff', a, 90)
# ---- cloud/noise lookup
save('noise', np.dstack([noise(2.6, 50, 512, 2), noise(2, 51, 512, 6), noise(3.2, 52, 512, 1)]), 92)
