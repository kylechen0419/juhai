"""Industrial fighting-robot texture set, replaces the bronze-age one. python textures2.py <outdir>
metal   brushed titanium plate: welds, bolt holes, rubbed edges, fight scratches
bronze  heat-treated grille: anti-slip tread bars, temper colours, a worn hazard band
patina  matte race paint: micro grain, a ghost of carbon weave, chips down to primer and steel
bone    matte ceramic composite: heavy white coat, orange peel, rivet rows, oil that ran down"""
from textures import *   # reruns the base set too
from PIL import ImageFilter
yy, xx = np.mgrid[0:N, 0:N]
def stretch(n, k, ax): return (lambda a: (a - a.min()) / np.ptp(a))(sum(np.roll(n, i, ax) for i in range(k)) / k)
def blur(im, r): # wraps round the edge
    a = np.pad(np.asarray(im), 32, mode='wrap'); return np.asarray(Image.fromarray(a).filter(ImageFilter.GaussianBlur(r)))[32:-32, 32:-32] / 255.
def lines(k, seed, lo, hi, ang=1.0, sd=.6, w=1):
    r = np.random.default_rng(seed); im = Image.new('L', (N, N), 0); d = ImageDraw.Draw(im)
    for _ in range(k):
        x, y = r.integers(0, N, 2); a = r.normal(ang, sd); l = r.integers(lo, hi); v = int(r.integers(70, 255)); e = (np.cos(a) * l, np.sin(a) * l)
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): d.line([x + ox, y + oy, x + ox + e[0], y + oy + e[1]], fill=v, width=int(r.integers(1, w + 1)))
    return im
def circ(pts, r0): # periodic distance to the nearest of a few points, 1 inside
    o = np.zeros((N, N))
    for x, y in pts:
        dx = np.abs(xx - x); dy = np.abs(yy - y); o = np.maximum(o, np.clip(r0 + .5 - np.hypot(np.minimum(dx, N - dx), np.minimum(dy, N - dy)), 0, 1))
    return o
brush = stretch(noise(.4, 81, lo=10), 70, 1); brush2 = stretch(noise(.8, 82, lo=6), 160, 1); big, mid, fine = noise(2.8, 83, lo=1), noise(2, 84, lo=4), noise(.7, 85, lo=30)
gouge = blur(lines(46, 5, 60, 340, .7, .35, 3), .8); hair = blur(lines(420, 6, 20, 150, .5, .9), .5)
G3 = lambda v: v[..., None] * np.ones(3)

# ---- metal
seam = np.ones((N, N)); weld = np.zeros((N, N))
for x0, y0, x1, y1 in ((0, 380, N, 384), (612, 0, 616, 380), (300, 384, 304, N)): seam[y0:y1, x0:x1] = 0
t = np.arange(N); bead = .5 + .5 * np.cos(t * 2 * np.pi / 16)
for i in range(-9, 10):
    k = np.sqrt(1 - (i / 9.5) ** 2); weld[(760 + i) % N, :] = np.maximum(weld[(760 + i) % N, :], k * (.6 + .4 * np.roll(bead, abs(i))))
holes = circ([(40 + i * 96, 414) for i in range(3)] + [(340 + i * 128, 414) for i in range(6)] + [(646, 40 + i * 100) for i in range(4)] + [(270, 440 + i * 116) for i in range(3)], 11); rim = circ([(40 + i * 96, 414) for i in range(3)] + [(340 + i * 128, 414) for i in range(6)] + [(646, 40 + i * 100) for i in range(4)] + [(270, 440 + i * 116) for i in range(3)], 16) - holes
heat = np.exp(-((yy - 760) / 46.) ** 2); near = np.clip(blur((seam * 255).astype('u1'), 7) * -1 + 1, 0, 1); rubbed = ss(.05, .3, near) * ss(.42, .6, mid) * seam; dirt = ss(.5, .8, big * .6 + mid * .5)
c = G3(.70 + (brush - .5) * .26 + (brush2 - .5) * .18 + (big - .5) * .16)
c = mix(c, [.44, .37, .36], heat * .5); c = mix(c, [.40, .46, .60], np.exp(-((np.abs(yy - 760) - 40) / 14.) ** 2) * .45); c = mix(c, [.24, .22, .20], dirt * .42); c = mix(c, [.97, .97, .95], np.clip(rubbed * .7 + hair * .35 + gouge * .75 + rim * .5, 0, 1)); c = c * (.22 + .78 * seam)[..., None] * (1 - holes * .82)[..., None] * (1 - weld * .12)[..., None]
save('metal_c', c); save('metal_n', normal(seam * 2.4 - holes * 3 + rim * .6 + weld * 3 + brush * .9 - gouge * 1.8 - hair * .5 + mid * .8, 1.05), 90)
save('metal_r', np.dstack([seam * .5 + .5, np.clip(.40 + (brush - .5) * .42 + (mid - .5) * .34 + dirt * .28 - rubbed * .18 - gouge * .12, .16, 1), np.clip(.96 - dirt * .42, 0, 1)]))

# ---- bronze: tread plate and grille
C = 128; tr = np.zeros((N, N)); gx, gy = xx % C, yy % C
for cx, cy, s in ((32, 32, 1), (96, 96, 1), (96, 32, -1), (32, 96, -1)):
    u, v = ((gx - cx) + s * (gy - cy)) / 2 ** .5, ((gx - cx) - s * (gy - cy)) / 2 ** .5; tr = np.maximum(tr, ss(1.0, .55, np.sqrt((u / 34) ** 2 + (v / 9.5) ** 2)))
band = (yy >= 384) & (yy < 640); sl = np.clip((np.abs((xx % 64) - 32) - 12) / 4, 0, 1) * 1.; edge = np.clip(np.minimum(np.abs(yy - 384), np.abs(yy - 640)) / 6, 0, 1); gr = np.where(band, np.where((yy > 404) & (yy < 620), sl, 1), 0)
hz = ((xx + yy) % 128 < 64) & (yy >= 896); hzb = yy >= 896; h = np.where(band, gr * 1.0, np.where(hzb, .55, tr)); worn = ss(.45, .7, mid * .7 + big * .4)
c = G3(.40 + (mid - .5) * .24 + (fine - .5) * .1); c = mix(c, [.56, .42, .27], ss(.35, .7, big) * .65); c = mix(c, [.30, .34, .46], ss(.62, .8, big) * .55); c = mix(c, [.88, .85, .8], np.where(band, gr * .25, tr) * (.35 + .55 * worn) * (~hzb)); c = np.where(band[..., None], c * (.14 + .86 * gr)[..., None], c)
c = np.where(hzb[..., None], mix(np.where(hz[..., None], np.array([.92, .66, .08]), np.array([.07, .07, .075])) * (.8 + .4 * mid)[..., None], [.5, .48, .45], worn * .75), c) * (.35 + .65 * edge)[..., None]
save('bronze_c', c); save('bronze_n', normal(h * 5 + mid * 1.2 - gouge * 1.2 + edge * 1.4, 1), 90)
save('bronze_r', np.dstack([np.where(band, .4 + .6 * gr, 1), np.clip(.62 - tr * worn * .3 + (mid - .5) * .36, .2, 1), np.where(hzb, .2 + worn * .6, np.where(band, .55 + .4 * gr, .92))]))

# ---- patina: paint over primer over steel
w = 16; ov = ((xx // w + yy // w) % 4) < 2; fx, fy = (xx % w) / w - .5, (yy % w) / w - .5; weave = np.where(ov, np.cos(fx * np.pi), np.cos(fy * np.pi)) * np.where(ov, 1, .82)
spot = noise(1.5, 91, lo=9); where = ss(.52, .7, noise(2.6, 92, lo=2)); c1 = ss(.64, .67, spot + where * .13); c2 = ss(.69, .72, spot + where * .13); c1 = np.maximum(c1, ss(.35, .6, gouge) * .9); c2 = np.maximum(c2, ss(.6, .85, gouge) * .9); grime = ss(.45, .85, stretch(noise(1.2, 93, lo=5), 110, 0) * .6 + big * .45); swirl = hair
c = G3(.80 + (weave - .6) * .035 + (mid - .5) * .10 + (fine - .5) * .05 + (big - .5) * .10); c = mix(c, [.36, .33, .30], grime * .34); c = mix(c, [.94, .94, .94], swirl * .22); c = mix(c, [.24, .23, .23], c1 * .85); c = mix(c, [.80, .79, .77], c2 * .9)
save('patina_c', c); save('patina_n', normal(weave * .2 - c1 * 1.3 - c2 * .7 + fine * .5 + mid * .4 - gouge * .8, 1), 90)
save('patina_r', np.dstack([np.ones((N, N)), np.clip(.50 + (weave - .6) * .08 + (mid - .5) * .30 + grime * .28 - swirl * .1 + c1 * .22 - c2 * .3, .18, 1), np.clip(.12 + c2 * .85 + c1 * .25, 0, 1)]))

# ---- bone: ceramic white coat
peel = noise(.9, 101, lo=26); rv = [(64 + i * 128, 150) for i in range(8)] + [(64 + i * 128, 670) for i in range(8)]; riv = circ(rv, 9); ring = circ(rv, 13) - riv; sm = np.ones((N, N)); sm[120:123] = 0; sm[700:703] = 0; sm[123:700, 510:513] = 0
run = sum(np.roll(riv + ring, i, 0) * np.exp(-i / 60.) for i in range(4, 200, 2)) / 9; oil = ss(.5, .85, stretch(noise(1.3, 102, lo=6), 130, 0) * .65 + noise(2.4, 103, lo=2) * .45); ch = ss(.735, .755, noise(1.6, 104, lo=6) + ss(.55, .7, noise(2.6, 105, lo=2)) * .1)
c = np.ones((N, N, 1)) * np.array([.86, .865, .87]) + ((mid - .5) * .10 + (big - .5) * .08)[..., None]; c = mix(c, [.42, .38, .33], np.clip(oil * .42 + run * .55, 0, .75)); c = mix(c, [.20, .19, .19], np.maximum(ch * .9, ss(.45, .7, gouge) * .75)); c = mix(c, [.5, .5, .5], hair * .22); c = mix(c, [.62, .62, .62], riv * .6); c = c * (.25 + .75 * sm)[..., None] * (1 - ring * .5)[..., None]
save('bone_c', c); save('bone_n', normal(sm * 1.8 + riv * 2 - ring * .8 + peel * .5 - ch * 1.2 - gouge + mid * .4, 1), 88)
