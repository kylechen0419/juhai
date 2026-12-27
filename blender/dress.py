"""Hard-surface workshop for the fighting robots: chamfered plates with real panel gaps, rams, roll cages, louvres, bolts.
Everything is written for the left side; inside `with m.side(-1)` the same call lands mirrored on the right."""
import math, contextlib
def setup(G):
    V3, X, Y, Z, bmesh, Matrix, Euler, Hero, Model = (G[k] for k in ('V3', 'X', 'Y', 'Z', 'bmesh', 'Matrix', 'Euler', 'Hero', 'Model')); sin, cos, pi = math.sin, math.cos, math.pi
    LIMB = ('thigh', 'shin', 'foot', 'uarm', 'farm', 'hand')
    raw_add, raw_obb = Model._add, Model._obb
    def name(s, p): return p[:-1] + 'R' if s.flip and p[:-1] in LIMB else p
    def _add(s, p, m, bm, mat):
        bm.transform(mat)
        if s.flip:
            for v in bm.verts: v.co.x = -v.co.x
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        raw_add(s, name(s, p), m, bm, Matrix())
    def _obb(s, p, c, h, rot):
        c = V3(c); R = rot.to_3x3() if hasattr(rot, 'to_3x3') else rot
        if s.flip: c.x = -c.x; F = Matrix(((-1, 0, 0), (0, 1, 0), (0, 0, 1))); R = F @ R @ F
        raw_obb(s, name(s, p), c, h, R)
    @contextlib.contextmanager
    def side(s, x): old = s.flip; s.flip = x < 0; yield s; s.flip = old
    Hero.flip = False; Hero.edge = 'frame'; Hero._add = _add; Hero._obb = _obb; Hero.side = side

    def inset(P, d):
        """move every edge of a polygon inwards by d (true offset, so every chamfer has one width)"""
        n = len(P); A = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); sg = 1 if A > 0 else -1; E = []
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; E.append((-(b[1] - a[1]) / L * sg, (b[0] - a[0]) / L * sg))
        R = []
        for i in range(n):
            u, v = E[i - 1], E[i]; k = 1 + u[0] * v[0] + u[1] * v[1]; k = max(k, .35); R.append((P[i][0] + (u[0] + v[0]) * d / k, P[i][1] + (u[1] + v[1]) * d / k))
        return R
    def rings(s, p, mt, L, cap0=True, cap1=True, bv=0):
        bm = bmesh.new(); R = [[bm.verts.new(q) for q in l] for l in L]; N = len(R[0])
        if cap0: bm.faces.new(R[0][::-1])
        if cap1: bm.faces.new(R[-1])
        for a, b in zip(R, R[1:]):
            for i in range(N): bm.faces.new((a[i], a[(i + 1) % N], b[(i + 1) % N], b[i]))
        if cap0 and cap1: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bv: s._bev(bm, bv)
        s._add(p, mt, bm, Matrix())

    def plate(s, p, m, c, u, v, pts, th=1, bv=.4, back=.7, groove=0, fill=None, under='', bolts=0, bend=0, col=False):
        """armour plate: dark backing, chamfered edge, optional panel gap (groove = distance from the rim) or a second material let into it (fill)"""
        c, u, v = V3(c), V3(u).normalized(), V3(v); u0 = u; n = u.cross(v).normalized(); v = n.cross(u).normalized(); at = lambda q, h: [c + u * a + v * b + n * (h - bend * a * a) for a, b in q]
        L = [at(pts, -back), at(pts, th - bv), at(inset(pts, bv * .85), th)]
        if groove or fill:
            g = groove or bv * .85 + .55; L.append(at(inset(pts, g), th)); d = .42 if fill else .3; L.append(at(inset(pts, g + .1), th - d))
            if not fill: L += [at(inset(pts, g + .32), th - d), at(inset(pts, g + .44), th - .02)]
        rings(s, p, m, L)
        if fill: rings(s, p, fill, [at(inset(pts, g + .06), th - .5), at(inset(pts, g + .1), th - .2), at(inset(pts, g + .3), th - .08)])
        if under == '': under = s.edge
        if under: o = inset(pts, -.32); rings(s, p, under, [at(inset(pts, .5), -back - .45), at(o, -back - .1), at(o, -back + .32)])
        if bolts:
            q = inset(pts, bv + .62); idx = range(0, len(q), 1 if bolts == 1 else 2)
            for i in idx: o = at([q[i]], th)[0]; s.cyl(p, 'steel', o - n * .05, o + n * .2, .3, .22, 6, bv=0)
        if col:
            A = [q[0] for q in pts]; B = [q[1] for q in pts]; w = u * ((min(A) + max(A)) / 2) + v * ((min(B) + max(B)) / 2); s._obb(p, c + w + n * (th - back) / 2, ((max(A) - min(A)) / 2 * .88, (max(B) - min(B)) / 2 * .9, (th + back) / 2), Matrix((u, v, n)).transposed())
        return lambda a, b, h=0: c + u * a + v * b + n * (th + h - bend * a * a)
    def shell(s, p, m, secs, bv=.35, o=(0, 0, 0), r=(0, 0, 0), col=False):
        """faceted body: chamfered rectangles stacked along z. secs (z, cx, cy, rx, ry, chamfer)"""
        R = Euler([math.radians(a) for a in r]).to_matrix(); o = V3(o); L = []
        for z, x, y, a, b, k in secs: k = min(k, a * .8, b * .8); L.append([o + R @ V3((x + e, y + f, z)) for e, f in ((k - a, -b), (a - k, -b), (a, k - b), (a, b - k), (a - k, b), (k - a, b), (-a, b - k), (-a, k - b))])
        rings(s, p, m, L, bv=bv)
        if col: av = lambda i: sum(q[i] for q in secs) / len(secs); z0, z1 = secs[0][0], secs[-1][0]; s._obb(p, o + R @ V3((av(1), av(2), (z0 + z1) / 2)), (av(3) * .95, av(4) * .95, abs(z1 - z0) / 2), R)
    def hull(s, p, m, secs, bv=.25, col=None):
        """symmetric body from half outlines: secs (z, [(x, y) front to back, x >= 0])"""
        L = []
        for z, h in secs: L.append([V3((x, y, z if len(q) < 1 else z + q[0])) for x, y, *q in h] + [V3((-x, y, z if len(q) < 1 else z + q[0])) for x, y, *q in reversed(h) if x > 1e-4])
        rings(s, p, m, L, bv=bv)
        if col: s._obb(p, V3(col[0]), col[1], Matrix.Identity(3))
    def keel(s, p, m, prof, cx=0, bv=.25, o=(0, 0, 0), r=(0, 0, 0), col=False):
        """solid from a side view: prof (y, z, half width)"""
        R = Euler([math.radians(a) for a in r]).to_matrix(); o = V3(o); rings(s, p, m, [[o + R @ V3((cx + e * w, y, z)) for y, z, w in prof] for e in (-1, 1)], bv=bv)
        if col: A = [q[0] for q in prof]; B = [q[1] for q in prof]; W = max(q[2] for q in prof); s._obb(p, o + R @ V3((cx, (min(A) + max(A)) / 2, (min(B) + max(B)) / 2)), (W * .85, (max(A) - min(A)) / 2 * .85, (max(B) - min(B)) / 2 * .85), R)
    def tube(s, p, m, pts, r, seg=8, n=5, ribs=0, m2=None):
        """round bar or ribbed hose through the points; r a number or one per point"""
        P = [V3(q) for q in pts]; K = len(P); W = r if isinstance(r, (list, tuple)) else [r] * K; Q, RR = [], []
        if K > 2:
            for i in range(K - 1):
                a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, K - 1)]
                for j in range(n): t = j / n; Q.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) / 2); RR.append(W[i] + (W[i + 1] - W[i]) * t)
            Q.append(P[-1]); RR.append(W[-1])
        else: Q, RR = P, W
        if ribs:       # rings every so often along the hose
            q2, r2 = [], []
            for i in range(len(Q) - 1):
                k = max(1, round((Q[i + 1] - Q[i]).length / ribs))
                for j in range(k):
                    for f, w in ((0, 1), (.28, 1.24), (.62, 1.24)): t = (j + f) / k; q2.append(Q[i].lerp(Q[i + 1], t)); r2.append((RR[i] + (RR[i + 1] - RR[i]) * t) * w)
            Q, RR = q2 + [Q[-1]], r2 + [RR[-1]]
        d0 = (Q[1] - Q[0]).normalized(); u = d0.orthogonal().normalized(); L = []
        for i, q in enumerate(Q):
            d = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); u = (u - d * u.dot(d)).normalized(); w = d.cross(u); L.append([q + (u * cos(2 * pi * j / seg) + w * sin(2 * pi * j / seg)) * RR[i] for j in range(seg)])
        rings(s, p, m, L)
        if m2: [s.cyl(p, m2, a, b, w * 1.45, seg=8, bv=0) for a, b, w in ((Q[0], Q[0] + d0 * 1.1, RR[0]), (Q[-1], Q[-1] - (Q[-1] - Q[-2]).normalized() * 1.1, RR[-1]))]
    def ram(s, p, a, b, r=.8, k=.56, m='gunm', cap='steel'):
        """hydraulic ram: barrel, gland, chrome rod, clevis at both ends"""
        a, b = V3(a), V3(b); d = b - a; e = d.normalized(); s.cyl(p, m, a, a + d * k, r, seg=12, bv=0); s.cyl(p, 'chrome', a + d * k, b, r * .56, seg=10, bv=0); s.cyl(p, cap, a + d * k - e * r * .7, a + d * k + e * r * .35, r * 1.22, seg=12, bv=.08); s.cyl(p, cap, a - e * r * .3, a + e * r * .5, r * 1.16, seg=12, bv=0)
        q = e.orthogonal().normalized(); s.cyl(p, 'frame', b - q * r * 1.1, b + q * r * 1.1, r * .92, seg=10, bv=0)
    def drum(s, p, c, ax, r, w, m='gunm', cap='steel', hub='frame'):
        """axle drum with a bolted face on both ends"""
        c, ax = V3(c), V3(ax).normalized(); s.cyl(p, m, c - ax * w / 2, c + ax * w / 2, r, seg=20, bv=.2, col=True)
        for e in (-1, 1):
            f = c + ax * e * w / 2; s.cyl(p, cap, f, f + ax * e * .45, r * .8, r * .72, 20, bv=0); s.cyl(p, hub, f + ax * e * .3, f + ax * e * .75, r * .36, r * .3, 6, bv=0)
    def louvre(s, p, c, u, v, w, h, n=4, m='frame', fin='steel', d=.6):
        """recessed box with slanted slats"""
        c, u, v = V3(c), V3(u).normalized(), V3(v).normalized(); k = u.cross(v); a, b = w / 2, h / 2; at = lambda x, y, z: c + u * x + v * y + k * z
        rings(s, p, m, [[at(x * f, y * f, z) for x, y in ((-a, -b), (a, -b), (a, b), (-a, b))] for f, z in ((1.12, -.2), (1.12, .35), (1.0, .35), (.97, -d))])
        for i in range(n): y = -b + (i + .5) * h / n; t = h / n * .5; rings(s, p, fin, [[at(e * a * .97, y - t, -d * .7), at(e * a * .97, y - t * .7, -d * .8), at(e * a * .97, y + t * .8, .22), at(e * a * .97, y + t * .45, .3)] for e in (-1, 1)])
    def bolt(s, p, pts, n, r=.34, m='steel'):
        n = V3(n).normalized()
        for q in pts: q = V3(q); s.cyl(p, m, q - n * .05, q + n * .24, r, r * .8, 6, bv=0)
    def lamp(s, p, pts, n, w=.6, t=.5, m='glow', rim='frame', e=.55):
        """light strip sunk in a dark channel; pts run along it"""
        n = V3(n).normalized(); P = [V3(q) for q in pts]
        if rim: s.sweep(p, rim, [q - n * t * .35 for q in P], n, w + e * 2 if not isinstance(w, list) else [x + e * 2 for x in w], t * 1.1)
        s.sweep(p, m, [q + n * t * .16 for q in P], n, w, t)
    def flat(s, p, m, polys):
        """decals: single faces laid just above a surface"""
        bm = bmesh.new()
        for q in polys: bm.faces.new([bm.verts.new(V3(z)) for z in q])
        s._add(p, m, bm, Matrix())
    def hazard(s, p, c, u, v, w, h, n=5, m='yellow', base='black'):
        c, u, v = V3(c), V3(u).normalized(), V3(v).normalized(); k = u.cross(v); at = lambda x, y, z=.05: c + u * x + v * y + k * z; q = w / n
        flat(s, p, base, [[at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)]])
        P = []
        for i in range(n):
            a = -w / 2 + i * q; sl = min(h * .8, q); P.append([at(a, -h / 2, .1), at(a + q * .5, -h / 2, .1), at(min(a + q * .5 + sl * .5, w / 2), h / 2, .1), at(a + sl * .5, h / 2, .1)])
        flat(s, p, m, P)
    SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
    def number(s, p, c, u, v, h, txt, m='white'):
        """stencilled racing number. Text must not be mirrored, so it undoes the side flip itself"""
        c, u, v = V3(c), V3(u).normalized(), V3(v).normalized(); k = u.cross(v)
        if s.flip: u = -u
        w = h * .52; t = h * .17; g = h * .025; W = len(txt) * w + (len(txt) - 1) * h * .16; P = []
        for i, ch in enumerate(txt):
            x0 = -W / 2 + i * (w + h * .16); r = lambda a, b, d, e: P.append([c + u * (x0 + q) + v * (z - h / 2) + k * .09 for q, z in ((a + t * .3, b), (d, b), (d, e - t * .3), (d - t * .3, e), (a, e), (a, b + t * .3))])
            for q in SEG[ch]: r(*{'a': (g, h - t, w - g, h), 'g': (g, h / 2 - t / 2, w - g, h / 2 + t / 2), 'd': (g, 0, w - g, t), 'f': (0, h / 2 + g, t, h - g), 'b': (w - t, h / 2 + g, w, h - g), 'e': (0, g, t, h / 2 - g), 'c': (w - t, g, w, h / 2 - g)}[q])
        if s.flip: P = [q[::-1] for q in P]
        flat(s, p, m, P)
    def nozzle(s, p, c, d, r, L, m='gunm', hot='fire', seg=18):
        """thruster bell with petals and a hot throat"""
        c, d = V3(c), V3(d).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); at = lambda a, k, z: c + (u * cos(a) + w * sin(a)) * k + d * z
        rings(s, p, m, [[at(2 * pi * i / seg, k, z) for i in range(seg)] for k, z in ((r * .7, -L * .5), (r * .95, -L * .2), (r * .92, L * .1), (r * 1.12, L * .5), (r * 1.04, L * .5), (r * .74, 0))]); s.cyl(p, hot, at(0, 0, .02), at(0, 0, .3), r * .72, r * .5, seg, bv=0); s.cyl(p, 'steel', at(0, 0, -L * .22), at(0, 0, -L * .1), r * 1.06, seg=seg, bv=0)
    def cut(s, p, m, prof, x, t, bv=.3, edge=None, k=.5):
        """machined blade in the plane x = const, outline (y, z); edge = second material on a thin inner core that shows along the rim"""
        bm = bmesh.new(); n = len(prof); I = inset(prof, k); L = [[V3((x - t / 2, *q)) for q in I], [V3((x - t * .12, *q)) for q in prof], [V3((x + t * .12, *q)) for q in prof], [V3((x + t / 2, *q)) for q in I]]; bm.free(); rings(s, p, m, L)
        if edge: o = inset(prof, -.16); rings(s, p, edge, [[V3((x - t * .06, *q)) for q in o], [V3((x + t * .06, *q)) for q in o]])
    for k, f in list(locals().items()):
        if k in ('plate', 'shell', 'hull', 'keel', 'tube', 'ram', 'drum', 'louvre', 'bolt', 'lamp', 'flat', 'hazard', 'number', 'nozzle', 'cut', 'rings'): setattr(Hero, k, f)
    G['inset'] = inset
