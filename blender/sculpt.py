"""Volume sculpting: bones as smooth unions of tapered capsules, eroded with 3D noise, meshed by marching cubes."""
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

def _vol(beta, seed, n=96, lo=2):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n
    k = np.sqrt(sum(a * a for a in np.meshgrid(f, f, f))); k[0, 0, 0] = 1; a = k ** (-beta / 2); a[k < lo] = 0
    v = np.fft.ifftn(np.fft.fftn(r.standard_normal((n, n, n))) * a).real
    return (v / v.std()).astype('f4')
SOFT, FINE = _vol(4, 1), _vol(3, 2, lo=4)
def sample(vol, P, scale): return map_coordinates(vol, [c / scale * vol.shape[0] % vol.shape[0] for c in P], order=1, mode='wrap')

class Sculpt:
    def __init__(s, lo, hi, vox=.45):
        s.lo, s.vox = np.array(lo, 'f4'), vox; n = np.ceil((np.array(hi) - lo) / vox).astype(int) + 1
        s.ax = [s.lo[i] + np.arange(n[i], dtype='f4') * vox for i in range(3)]; s.d = np.full(n, 9., 'f4')
    def _win(s, lo, hi, pad):
        w = []
        for i in range(3):
            a = int(np.clip((lo[i] - pad - s.lo[i]) / s.vox, 0, s.d.shape[i])); b = int(np.clip((hi[i] + pad - s.lo[i]) / s.vox + 2, 0, s.d.shape[i])); w.append(slice(a, b))
        return tuple(w), np.meshgrid(*[s.ax[i][w[i]] for i in range(3)], indexing='ij', sparse=True)
    def _put(s, w, d, k, cut):
        o = s.d[w]
        if cut: h = np.clip(.5 - .5 * (o + d) / k, 0, 1); s.d[w] = o * (1 - h) - d * h + k * h * (1 - h)
        else: h = np.clip(.5 + .5 * (o - d) / k, 0, 1); s.d[w] = o * (1 - h) + d * h - k * h * (1 - h)
    def cone(s, a, b, r1, r2=None, k=.8, cut=False, flat=None):
        """tapered capsule a->b; flat=(axis,scale) squashes the section along a world axis"""
        a, b = np.array(a, 'f4'), np.array(b, 'f4'); r2 = r1 if r2 is None else r2; m = max(r1, r2) * (1 if not flat else max(1, flat[1]))
        w, (X, Y, Z) = s._win(np.minimum(a, b) - m, np.maximum(a, b) + m, k + 1.5); v = b - a; L = max(float(v @ v), 1e-6)
        t = np.clip(((X - a[0]) * v[0] + (Y - a[1]) * v[1] + (Z - a[2]) * v[2]) / L, 0, 1)
        q = [X - a[0] - t * v[0], Y - a[1] - t * v[1], Z - a[2] - t * v[2]]
        if flat: q[flat[0]] = q[flat[0]] / flat[1]
        s._put(w, np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) - (r1 + (r2 - r1) * t), k, cut); return s
    def chain(s, pts, rs, k=.8, cut=False, flat=None):
        for i in range(len(pts) - 1): s.cone(pts[i], pts[i + 1], rs[i], rs[i + 1], k, cut, flat)
        return s
    def ell(s, c, r, k=.8, cut=False, rx=0, ry=0, rz=0):
        c, r = np.array(c, 'f4'), np.array(r, 'f4'); m = r.max(); w, (X, Y, Z) = s._win(c - m, c + m, k + 1.5); p = [X - c[0], Y - c[1], Z - c[2]]
        for ang, i, j in ((rx, 1, 2), (ry, 2, 0), (rz, 0, 1)):
            if ang: co, si = np.cos(np.radians(ang)), np.sin(np.radians(ang)); p[i], p[j] = co * p[i] + si * p[j], -si * p[i] + co * p[j]
        n = np.sqrt(sum((p[i] / r[i]) ** 2 for i in range(3))); s._put(w, (n - 1) * r.min(), k, cut); return s
    def poly(s, planes, k=.8, cut=False):
        """convex block from (normal, point) half-spaces, edges rounded by k"""
        w, P = s._win(s.lo, s.lo + np.array(s.d.shape) * s.vox, 0); D = None
        for n, p in planes:
            n = np.array(n, 'f4'); n /= np.linalg.norm(n); q = sum(n[i] * (P[i] - p[i]) for i in range(3))
            if D is None: D = q
            else: h = np.clip(.5 + .5 * (q - D) / k, 0, 1); D = D * (1 - h) + q * h + k * h * (1 - h)
        s._put(w, np.broadcast_to(D, s.d.shape), k, cut); return s
    def mesh(s, rough=.35, crack=.5, fine=.12, seed=0):
        """erode, then return verts (world), faces"""
        near = np.argwhere(np.abs(s.d) < 2.5).T; P = [s.lo[i] + near[i] * s.vox + seed * 13.7 for i in range(3)]; t = tuple(near)
        big = sample(SOFT, P, 60); mid = sample(FINE, P, 26); d = s.d[t] + big * rough * .6 + mid * fine
        ridge = np.abs(sample(SOFT, [P[1], P[2], P[0]], 46)); d += crack * np.clip(1 - ridge / .09, 0, 1) * np.clip(big + .6, 0, 1)
        D = s.d.copy(); D[t] = d; D[[0, -1]] = 9; D[:, [0, -1]] = 9; D[:, :, [0, -1]] = 9
        V, F, _, _ = marching_cubes(D, 0, spacing=(s.vox,) * 3); return V + s.lo, F
