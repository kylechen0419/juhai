"""glazed barrel tiles (replaces the old apartment facade layer). python tile.py <assets>"""
import sys, numpy as np
from PIL import Image
n = 1024; rng = np.random.default_rng(4); y, x = np.mgrid[0:n, 0:n] / n; cols, rows = 8, 7
u = x * cols; v = y * rows; cu = (u % 1) - .5; row = np.floor(v).astype(int); fv = v % 1
barrel = np.clip(1 - (cu / .27) ** 2, 0, 1) ** .5; pan = .25 * (np.abs(cu) - .27).clip(0) * -2; h = np.where(np.abs(cu) < .27, barrel, pan) + fv * .28
rnd = rng.random((rows + 1, cols + 1)); k = rnd[row % rows, np.floor(u).astype(int) % cols]
f = sum(np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-((np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2) * n * n / (2 * s * s))))) * s0 for s, s0 in ((6, 1), (30, .4), (120, .15))); f = (f - f.mean()) / f.std()
base = np.array([.30, .42, .47]); alt = np.array([.24, .33, .42]); c = base + (alt - base) * k[..., None]; c = c * (.8 + .34 * k[..., None]) * (.55 + .55 * np.clip(h, 0, 1.2))[..., None]
edge = (fv < .05) * (np.abs(cu) < .3); c = c * (1 - .45 * edge[..., None]); moss = np.clip(f * .5 - .35 + (np.abs(cu) > .27) * .35, 0, 1)[..., None]; c = c * (1 - moss * .75) + np.array([.24, .30, .19]) * moss * .75; c = c * (1 + .06 * f[..., None])
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * n / 110; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * n / 110; N = np.dstack([-gx, gy, np.ones_like(h)]); N /= np.linalg.norm(N, axis=2, keepdims=True)
o = sys.argv[1]; sv = lambda a, s: Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).save(f'{o}/facade_{s}.jpg', quality=88)
sv(c, 'c'); sv(N * .5 + .5, 'n'); sv(np.dstack([np.ones_like(h), np.clip(.42 + moss[..., 0] * .5 + .05 * f, 0, 1), np.full_like(h, .1)]), 'r')
