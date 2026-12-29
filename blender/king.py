"""無相王, the faceless king. Nothing here is shared with the other eleven: every plate is a curved sheet lofted through its own control points,
lapped over the next one, with a rolled rim. Black steel first, dried-blood red second, old gold only where a rim catches light, one bright thing: a blank face."""
import math
def setup(G):
    V3, X, Y, Z, bmesh, Matrix, pair, eye, jack, link = (G[k] for k in ('V3', 'X', 'Y', 'Z', 'bmesh', 'Matrix', 'pair', 'eye', 'jack', 'king_link')); horn, wpn = G['horn'], G['wpn']; sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians; I3 = Matrix.Identity(3)
    S, F, RB, GM, C = 'cast', 'frame', 'rubber', 'gunm', 'chrome'; K, R, T, E = 'paintO', 'paintX', 'paintT', 'blade'; H, Q, P = 'head', 'torso', 'pelvis'
    # ------------------------------------------------ surfaces
    def cr(L, t):
        """a smooth line through every point of L, straight on past both ends"""
        n = len(L) - 1; t = min(max(t, 0), 1) * n; i = min(int(t), n - 1); u = t - i; b, c = L[i], L[i + 1]; a = L[i - 1] if i else b * 2 - c; d = L[i + 2] if i + 2 <= n else c * 2 - b
        return (b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * u * u + (b * 3 - a - c * 3 + d) * u ** 3) / 2
    def ln(L, t): n = len(L) - 1; t = min(max(t, 0), 1) * n; i = min(int(t), n - 1); return L[i] + (L[i + 1] - L[i]) * (t - i)
    def patch(rows, sym=None, hard=True, up=False):
        """rows of control points, u along a row, v from row to row. sym: the rows run from the keel outwards and are mirrored about x = sym, the keel stays sharp"""
        W = [[V3(q) for q in r] for r in rows]; n = len(rows[0]) - 1; cx = ln if hard else cr; cv = ln if up else cr
        def f(u, v):
            if sym is None: return cv([cx(r, u) for r in W], v)
            a = abs(2 * u - 1); q = cv([cx(r, a) for r in W], v)
            if u < .5: q = V3((2 * sym - q.x, q.y, q.z))
            return q
        if up: f.kv = [i / (len(rows) - 1) for i in range(len(rows))]
        if hard: f.kn = [i / n for i in range(n + 1)] if sym is None else [i / n / 2 for i in range(2 * n + 1)]
        return f
    def sub(f, u0, u1, v0, v1, taper=None):
        """a window cut in a surface; taper(v) narrows it towards its own middle"""
        def g(u, v): k = taper(v) if taper else 1; m = (u0 + u1) / 2; return f(m + (u - .5) * (u1 - u0) * k, v0 + (v1 - v0) * v)
        if hasattr(f, 'kn') and not taper: g.kn = [0] + [(k - u0) / (u1 - u0) for k in f.kn if u0 + .02 < k < u1 - .02] + [1]
        return g
    spear = lambda b=.35: lambda v: min(1, (v / b) ** .7) if v < b else ((1 - v) / (1 - b)) ** .75
    def sheet(m, p, mt, f, nu, nv, th=.8, lift=0, o=None, back=True, e=.045, soft=.42):
        """a real plate: outer skin, rolled edge, thickness, inner skin. o: a point behind it"""
        cut = lambda n: [0, e] + [i / n for i in range(1, n) if e * 1.4 < i / n < 1 - e * 1.4] + [1 - e, 1]
        us, vs = cut(nu), cut(nv)
        if hasattr(f, 'kn'): k = max(1, round(nu / (len(f.kn) - 1) * .6)); us = sorted({0, e, 1 - e, 1} | {q for a, b in zip(f.kn, f.kn[1:]) for q in [a + (b - a) * i / k for i in range(k)] if e * 1.3 < q < 1 - e * 1.3})
        if hasattr(f, 'kv'): k = max(1, round(nv / (len(f.kv) - 1) * .6)); vs = sorted({0, e, 1 - e, 1} | {q for a, b in zip(f.kv, f.kv[1:]) for q in [a + (b - a) * i / k for i in range(k)] if e * 1.3 < q < 1 - e * 1.3})
        bm = bmesh.new(); g = [[bm.verts.new(f(u, v)) for u in us] for v in vs]; rim = {g[j][i] for j in range(len(vs)) for i in range(len(us)) if i in (0, len(us) - 1) or j in (0, len(vs) - 1)}
        for a, b in zip(g, g[1:]):
            for i in range(len(us) - 1):
                try: bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
                except ValueError: pass
        lay = bm.verts.layers.float.new('w')
        for v in bm.verts: v[lay] = 1. if v in rim else 0.
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.03); bm.normal_update(); O = V3(o) if o is not None else None
        if O is not None and sum(q.normal.dot(q.calc_center_median() - O) * q.calc_area() for q in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.normal_update(); top = bm.verts[:]; N = {v: v.normal.copy() for v in top}; B = {v: v.co.copy() for v in top}; fs = bm.faces[:]; be = [(l.vert, l.link_loop_next.vert) for q in bm.edges if q.is_boundary for l in q.link_loops]; edge = {v for q in be for v in q}
        for v in top: v.co = B[v] + N[v] * (lift + th * (soft if v in edge else 1))
        low = {}
        for v in (top if back else edge): q = low[v] = bm.verts.new(B[v] + N[v] * lift); q[lay] = .6 if v in edge else 0
        if back:
            for q in fs: bm.faces.new([low[v] for v in reversed(q.verts)])
        for a, b in be: bm.faces.new((b, a, low[a], low[b]))
        m._add(p, mt, bm, Matrix())
    def size(f): d = lambda a, b: sum((f(a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8) - f(a[0] + (b[0] - a[0]) * (i + 1) / 8, a[1] + (b[1] - a[1]) * (i + 1) / 8)).length for i in range(8)); return d((0, .5), (1, .5)) or 1, d((.5, 0), (.5, 1)) or 1
    def hem(m, p, f, n, o, edges='v', w=.8, th=.5, lift=.5, mt=T):
        """a rolled band along an edge: u, U the two sides, v, V bottom and top"""
        a, b = size(f)
        for q in edges: k = w / (a if q in 'uU' else b); g = {'u': sub(f, 0, k, 0, 1), 'U': sub(f, 1 - k, 1, 0, 1), 'v': sub(f, 0, 1, 0, k), 'V': sub(f, 0, 1, 1 - k, 1)}[q]; sheet(m, p, mt, g, *((1, n) if q in 'uU' else (n, 1)), th, lift, o, False, .2)
    def trace(m, p, f, pts, o, w=.45, th=.22, lift=.8, mt=T, n=10):
        """an inlaid line drawn on a plate, thick in the middle, gone at the ends"""
        a, b = size(f); L = [V3((u * a, v * b, 0)) for u, v in pts]
        def g(s, t):
            q = cr(L, t); d = (cr(L, min(1, t + .02)) - cr(L, max(0, t - .02))); d = d.normalized() if d.length > 1e-6 else V3((0, 1, 0)); q = q + V3((-d.y, d.x, 0)) * (s - .5) * w * (.16 + .84 * sin(pi * min(1, t * 1.02)) ** .6); return f(min(1, max(0, q.x / a)), min(1, max(0, q.y / b)))
        sheet(m, p, mt, g, 1, n, th, lift, o, False, .12)
    def seam(m, p, f, pts, o, lift=1.0, w=.2):
        a, b = size(f)
        for (u0, v0), (u1, v1) in zip(pts, pts[1:]): d = V3(((u1 - u0) * a, (v1 - v0) * b, 0)); n = V3((-d.y, d.x, 0)).normalized() * w * .5; g = lambda s, t, n=n, u0=u0, v0=v0, u1=u1, v1=v1: f(min(1, max(0, u0 + (u1 - u0) * t + n.x / a * (2 * s - 1))), min(1, max(0, v0 + (v1 - v0) * t + n.y / b * (2 * s - 1)))); sheet(m, p, F, g, 1, max(2, int(d.length / 1.6)), .05, lift + .01, o, False, .1, 1)
    def studs(m, p, f, pts, o, r=.38, lift=.8, mt=T):
        for u, v in pts: q = f(u, v); a, b = f(min(1, u + .02), v) - f(max(0, u - .02), v), f(u, min(1, v + .02)) - f(u, max(0, v - .02)); n = a.cross(b).normalized(); n = n if n.dot(q - V3(o)) > 0 else -n; m.cyl(p, mt, q + n * (lift - .15), q + n * (lift + .22), r, r * .6, 8, bv=0)
    def fin(m, p, mt, pts, w, t, n, edge=None):
        """a forged blade along a curve: diamond section, ground edge, true point"""
        L = [V3(q) for q in pts]; n = V3(n).normalized(); M = len(L) * 3; A, B = [], []
        for i in range(M + 1):
            s = i / M; q = cr(L, s); d = (cr(L, min(1, s + .02)) - cr(L, max(0, s - .02))).normalized(); u = d.cross(n).normalized(); h = u.cross(d); k = w * (min(1, .62 + s * 2.6) if s < .16 else 1 - ((s - .16) / .84) ** 1.9) * .5 + .015; z = t * (1 - s ** 2.2) * .5 + .01
            A.append([q + u * k * a + h * z * b for a, b in ((.66, .52), (0, 1), (-.62, .46), (-.62, -.46), (0, -1), (.66, -.52))]); B.append([q + u * k * a + h * z * b for a, b in ((1, 0), (.60, .60), (.60, -.60))])
        m.rings(p, mt, A); m.rings(p, edge or T, B)
        if edge: m.rings(p, edge, [[q + u for q, u in ((r[0], V3()), (r[1], V3()), (r[2], V3()))] for r in B])
    disc = lambda m, p, c, ax, r, mt=T, d=1.: (m.cyl(p, mt, V3(c), V3(c) + V3(ax).normalized() * d, r, r * .94, 24, bv=.16), m.cyl(p, F, V3(c) + V3(ax).normalized() * (d - .02), V3(c) + V3(ax).normalized() * (d + .06), r * .74, seg=24, bv=0), m.cyl(p, S, V3(c) + V3(ax).normalized() * d, V3(c) + V3(ax).normalized() * (d + .42), r * .56, r * .4, 20, bv=.08), m.cyl(p, GM, V3(c) + V3(ax).normalized() * (d + .4), V3(c) + V3(ax).normalized() * (d + .72), r * .22, seg=6, bv=0))
    # ------------------------------------------------ legs
    def leg(m):
        t, s, f = 'thighL', 'shinL', 'footL'; c = 7.7
        eye(m, t, (6.5, 0, 58), X, 3.6, 7, GM); m.shell(t, GM, [(37, 7.6, .2, 2.4, 2.8, .7), (47, 7, .1, 3, 3.5, .9), (57, 6.6, 0, 2.7, 3.1, .8)], bv=.25, col=True); [jack(m, t, (x, 3.4, 55), (x + .8, 3.6, 39), .95) for x in (4.6, 8.8)]; m.tube(t, RB, [(3.6, -.4, 55), (3.2, -1, 47), (4.6, -.4, 39)], .6, 6, 4)
        o = (7, 0, 48); A = patch([[(4.2, -3.2, 39.4), (7.2, -6, 38.2), (10.2, -3.6, 39.6), (11, .8, 40.4), (9.6, 3.8, 41)], [(3.1, -4.2, 45.4), (6.9, -7.6, 45), (11.8, -4.9, 45), (13.4, .6, 45), (10.8, 5, 45.4)], [(2.8, -4.2, 51), (6.4, -7.2, 51.6), (11, -4.8, 52), (12.4, .4, 52.4), (10.6, 4.8, 52)], [(3.6, -3, 55.4), (6.2, -5.6, 56.6), (9.8, -4, 57.6), (11.2, .2, 58), (9.8, 3.8, 57)]])
        sheet(m, t, K, A, 12, 8, 1, .1, o, False); hem(m, t, A, 12, o, 'v', .75, .4, .9); sheet(m, t, R, sub(A, .5, .84, .22, .86, spear(.5)), 5, 8, .4, 1, o, False); trace(m, t, A, [(.06, .82), (.2, .7), (.26, .4), (.38, .16)], o, .5, .25, 1.05); sheet(m, t, K, sub(A, .12, .42, .3, .9, spear(.6)), 6, 6, .5, 1, o, False)
        sheet(m, t, K, patch([[(4.4, 4.4, 42), (7.6, 5.2, 41), (10, 4.4, 42)], [(3.6, 4.6, 50), (7, 6, 50), (10.4, 5, 50)], [(4.4, 3.6, 55), (6.6, 4.8, 56), (9.4, 4, 55)]]), 5, 4, .7, 0, o); m._obb(t, (7, 0, 48), (4.4, 4.8, 8.4), I3)
        seam(m, t, A, [(.3, .06), (.36, .3), (.46, .36), (.46, .8)], o, 1.12); seam(m, t, A, [(.88, .1), (.88, .6), (.78, .7)], o, 1.12)
        # knee: a tall beak that stands up over the thigh, a lame under it
        o = (c, 2, 36); eye(m, s, (7.7, -.2, 36), X, 3, 8.2, S); disc(m, s, (11.8, -.2, 36), X, 2.7); N = patch([[(c, -9.6, 29), (10, -8, 30), (12, -3.6, 32)], [(c, -11.2, 34), (10.8, -8.8, 34.4), (12.8, -3.4, 35)], [(c, -11, 39), (10.2, -8.8, 39), (12, -4, 38.6)], [(c, -9.8, 44), (9, -8.6, 43), (10.2, -6, 41.6)], [(c, -9.4, 49), (7.8, -9.3, 48.6), (7.9, -9.1, 48)]], c)
        sheet(m, s, K, N, 10, 10, 1, .5, o, False); hem(m, s, N, 10, o, 'uU', .6, .4, 1.35); sheet(m, s, T, sub(N, .34, .66, .12, .9, spear(.3)), 4, 8, .35, 1.4, o, False); sheet(m, s, R, sub(N, .4, .6, .18, .74, spear(.3)), 4, 6, .3, 1.7, o, False)
        L = patch([[(c, -9.6, 25.6), (11, -7.4, 26.4), (12.8, -2, 28)], [(c, -9.6, 30), (10.8, -7.4, 30.4), (12.4, -2, 31.4)]], c); sheet(m, s, K, L, 8, 2, .7, .9, o); hem(m, s, L, 8, o, 'v', .5, .3, 1.5)
        # greave: a keel down the front, a calf that swells and is cut away at the side so the ram shows
        m.shell(s, GM, [(8.6, 7.8, .8, 3.2, 3.6, .9), (20, 7.8, .6, 3, 3.6, .9), (33, 7.7, .2, 2.4, 2.8, .7)], bv=.25, col=True); jack(m, s, (12.2, 1, 30), (11.4, 1, 11), 1.1); o = (c, .6, 20)
        J = patch([[(c, -9.4, 6.4), (11.6, -7.2, 8.4), (13.2, -2, 10.4)], [(c, -7.6, 12), (11, -5.8, 13), (12.6, -1.4, 14)], [(c, -9.6, 21), (12.6, -7.2, 21.6), (15, -.8, 22)], [(c, -10.6, 27.6), (13, -7.4, 28), (15.4, -.6, 28.4)], [(c, -8.8, 33), (11.4, -6, 33), (12.8, -1.4, 33)]], c)
        sheet(m, s, K, J, 14, 12, 1.1, .2, o, False); hem(m, s, J, 14, o, 'v', .9, .5, 1.1); hem(m, s, J, 10, o, 'uU', .7, .4, 1.1)
        for e in (0, 1): z = lambda u: 1 - u if e else u; sheet(m, s, K, sub(J, z(.14), z(.40), .16, .84, spear(.55)), 5, 9, .5, 1.2, o, False); trace(m, s, J, [(z(.46), .1), (z(.36), .16), (z(.2), .12), (z(.12), .26), (z(.2), .34)], o, .6, .28, 1.2); trace(m, s, J, [(z(.44), .3), (z(.42), .56), (z(.33), .8), (z(.2), .9)], o, .45, .25, 1.2)
        seam(m, s, J, [(.02, .5), (.14, .5), (.2, .42), (.4, .42)], o, 1.72); seam(m, s, J, [(.98, .5), (.86, .5), (.8, .42), (.6, .42)], o, 1.72); sheet(m, s, R, sub(J, .45, .55, .1, .74, spear(.25)), 4, 9, .45, 1.2, o, False)
        D = patch([[(c, 7.6, 7), (11, 6.4, 8), (13, 2.8, 9.6)], [(c, 7.8, 13), (11.2, 6.6, 13.6), (12.8, 2.8, 14.6)], [(c, 12.2, 23), (13, 10, 23.4), (15, 3.6, 24)], [(c, 8.4, 32.4), (11.4, 6.6, 32), (12.8, 3, 31)]], c); sheet(m, s, K, D, 12, 9, 1, .1, o, False); hem(m, s, D, 12, o, 'v', .8, .4, 1); hem(m, s, D, 8, o, 'uU', .6, .35, 1)
        for x, z, L0, w in ((c + 5.2, 11, 25, 5.6), (c - 5.2, 11, 25, 5.6)): fin(m, s, K, [(x, 7, z + 4), (x + (x - c) * .3, 13, z + 6 + L0 * .4), (x + (x - c) * .5, 20, z + 6 + L0)], w, 1.3, X)
        for i in range(3): sheet(m, s, F, sub(D, .3, .7, .3 + i * .13, .37 + i * .13), 5, 1, .2, 1, o, False); m.nozzle(s, (c + (i - 1) * 2.7, 8.4, 12), (0, .7, -1), 1.35, 2.6) if i != 1 else 0
        # sabaton: lames that climb the instep, a long beaked toe
        eye(m, f, (7.8, 1.2, 8), X, 2.8, 9, S); m.box(f, GM, (7.8, .6, 4), (7.6, 11, 4.6), bv=.5, col=True); m.box(f, RB, (7.8, -2.6, .4), (8.6, 21, .8), bv=.3)
        def arch(y, w, h, k=0, z0=.9): return [(c + .1, y - k, h), (c + .1 + w * .52, y - k * .5, h * .86 + z0 * .1), (c + .1 + w * .92, y, h * .46 + z0 * .4), (c + .1 + w, y + k * .3, z0)]
        for i, (y0, w0, h0, y1, w1, h1) in enumerate(((-5.4, 5.7, 6.8, .2, 5, 10.6), (-8.8, 5.6, 5.2, -3.8, 5.3, 7.2), (-12, 5, 3.9, -7, 5.3, 5.6))): U = patch([arch(y0, w0, h0, 1.6), arch((y0 + y1) / 2, (w0 + w1) / 2 + .1, (h0 + h1) / 2 + .3, .8), arch(y1, w1, h1)], c + .1); sheet(m, f, K, U, 10, 3, .7, .5 - i * .1, (c, (y0 + y1) / 2, 0)); hem(m, f, U, 10, (c, (y0 + y1) / 2, 0), 'v', .5, .3, 1.1 - i * .1)
        U = patch([[(c + .1, -21, 1), (c + .3, -20.9, .95), (c + .4, -20.8, .9), (c + .5, -20.6, .8)], arch(-16, 2.4, 2.9, 0, .8), arch(-10, 4.8, 4.6, 0, .8)], c + .1); sheet(m, f, K, U, 10, 6, .7, .1, (c, -11, 0)); sheet(m, f, T, sub(U, .42, .58, .04, .8, spear(.3)), 4, 6, .4, .7, (c, -11, 0), False)
        U = patch([arch(10.6, 3.8, 3.2, -1), arch(6.4, 4.8, 7, 0), arch(2, 5, 10, 0)], c + .1); sheet(m, f, K, U, 10, 5, .7, .2, (c, 5, 0)); fin(m, f, T, [(c + .1, 9, 4), (c + .1, 14, 4.8), (c + .1, 19, 8.6)], 2.6, 1.2, X)
    # ------------------------------------------------ hips
    def hips(m):
        m.shell(P, GM, [(54, 0, .4, 3.2, 3.8, .9), (59, 0, .4, 5.4, 4.8, 1.1), (66, 0, .4, 6, 5, 1.1)], bv=.35, col=True); m.cyl(P, S, (-7.4, .2, 59), (7.4, .2, 59), 2.6, seg=22, bv=.2); o = (0, 0, 65)
        B = patch([[(0, -9.8, 61.6), (5.6, -8.6, 62.8), (10.2, -4, 64), (11, 2, 64.4), (8.4, 7.4, 64), (0, 9, 63.4)], [(0, -10.6, 65), (5.8, -9.2, 65.4), (10.4, -4.2, 66.2), (11, 2, 66.6), (8.4, 7.6, 66.4), (0, 9.2, 66)], [(0, -9.4, 68.6), (5.4, -8, 68.4), (9.6, -3.8, 68.8), (10, 2, 69), (7.8, 6.8, 69), (0, 8.2, 68.8)]], 0)
        sheet(m, P, K, B, 28, 5, 1, 0, o, False); hem(m, P, B, 28, o, 'vV', .8, .5, .9); [sheet(m, P, R, sub(B, u - .035, u + .035, .3, .7), 3, 2, .4, .9, o, False) for u in (.28, .36, .64, .72)]
        # the buckle: a blank mask in a gold collar
        m.cyl(P, T, (0, -9.8, 65), (0, -12.4, 65), 5, 4.6, 8, bv=.4); m.cyl(P, F, (0, -12.3, 65), (0, -12.6, 65), 3.9, seg=8, bv=0); M = patch([[(0, -12.2, 61.6), (1, -12.2, 61.9), (1.7, -12, 62.4)], [(0, -14.2, 64.4), (1.9, -13.4, 64.6), (3, -12, 64.8)], [(0, -13.8, 67), (1.8, -13, 67), (2.7, -12, 66.8)], [(0, -12.2, 68.4), (1, -12.2, 68.2), (1.6, -12, 67.9)]], 0); sheet(m, P, S, M, 8, 6, .4, 0, (0, -8, 65)); sheet(m, P, 'glow', sub(M, .46, .54, .1, .9, spear(.5)), 2, 5, .15, .42, (0, -8, 65), False)
        # the long tongue between the legs, five lames
        for i in range(5):
            z, w, y = 61 - i * 6.6, 4.6 - i * .5, -9.6 - i * .75; o = (0, 0, z); A = patch([[(0, y - 1.9, z - (9.4 if i < 4 else 14)), (w * .6, y - .7, z - (7.6 if i < 4 else 8)), (w + .3, y + 1, z - 6)], [(0, y - 1.5, z - 3), (w * .6, y - .6, z - 3), (w, y + .9, z - 2.6)], [(0, y - .7, z + 1), (w * .6, y, z + 1), (w - .3, y + 1.2, z + 1)]], 0); sheet(m, P, (K, R)[i % 2], A, 8, 4, .7, .1, o); hem(m, P, A, 8, o, 'v', .55, .35, .7)
            if i % 2 == 0: trace(m, P, A, [(.5, .24), (.36, .5), (.42, .84)], o, .4, .2, .75); trace(m, P, A, [(.5, .24), (.64, .5), (.58, .84)], o, .4, .2, .75)
        def half():
            # front, side and back skirts: lames that lap downwards and stand further out the lower they hang
            for i in range(3):
                z = 62.6 - i * 6.4; k = i * 1.3; o = (5, 2, z); w = 12 + i * .55; A = patch([[(3.4 + i * .1, -10 - k * 1.2, z - 7.2), (7.6 + i * .1, -11.4 - k * 1.3, z - (8.4 if i < 2 else 13)), (w + .8, -7.6 - k, z - 7)], [(3.2, -9 - k, z - 3), (7.4, -10.2 - k * 1.1, z - 3), (w + .3, -6.8 - k * .9, z - 3)], [(3.2, -8 - k * .8, z + .6), (7, -9 - k * .9, z + .6), (w - .6, -5.8 - k * .8, z + .4)]]); sheet(m, P, K, A, 8, 4, .8, .1, o); hem(m, P, A, 8, o, 'v', .65, .4, .8)
                if i == 2: sheet(m, P, R, sub(A, .28, .74, .2, .92, spear(.4)), 4, 5, .35, .85, o, False)
                studs(m, P, A, [(.16, .5), (.84, .5)], o, .36, .85)
            for i in range(4):
                z = 63 - i * 6.6; k = i * 2.1; o = (4, 0, z); g = lambda x, y, dz: (x + k, y * (1 + i * .07), z + dz); A = patch([[g(12.2, -7.4, -7.6), g(14.8, -3, -8.8), g(16.6, 1.2, -9.8 if i < 3 else -17), g(14.6, 5.2, -8.8), g(11.6, 8.8, -7.6)], [g(11.8, -7, -3), g(14, -3, -3), g(15.6, 1, -3), g(13.8, 5, -3), g(11.2, 8.4, -3)], [g(10.6, -6.4, 1), g(12.6, -2.8, 1.2), g(14, 1, 1.3), g(12.4, 4.6, 1.2), g(10, 7.6, 1)]]); sheet(m, P, K, A, 10, 4, .9, .1, o); hem(m, P, A, 10, o, 'v', .7, .45, .9)
                if i in (1, 3): sheet(m, P, R, sub(A, .32, .68, .2, .86, spear(.4)), 4, 4, .35, .95, o, False)
                seam(m, P, A, [(.08, .5), (.3, .5), (.36, .62), (.64, .62), (.7, .5), (.92, .5)], o, 1)
            for i in range(3):
                z = 62 - i * 7; k = i * .5; o = (4, 0, z); A = patch([[(1.2, 9 + k, z - 8.8), (6, 9.4 + k, z - 9.6), (10.6 + i * .8, 8.6 + k * .8, z - 8)], [(1, 9 + k, z - 3), (5.6, 9.6 + k, z - 3), (9.8 + i * .8, 7.8 + k * .8, z - 3)], [(1, 8 + k * .8, z + 1), (5, 8.6 + k * .8, z + 1), (8.8 + i * .7, 6.8 + k * .7, z + 1)]]); sheet(m, P, K, A, 6, 3, .8, .1, o); hem(m, P, A, 6, o, 'v', .6, .4, .8)
        pair(m, half)
    # ------------------------------------------------ body
    def body(m):
        for i in range(6): z = 65.4 + i * 2.05; m.cyl(Q, (GM, S)[i % 2], (0, .8, z), (0, .8, z + 1.7), 4.3 - .12 * abs(i - 2.5), seg=24, bv=.2)
        pair(m, lambda: jack(m, Q, (5.2, .8, 66), (8, .8, 79), 1.2)); o = (0, 2, 73)
        for i in range(3): z = 68.2 + i * 3.7; w = 5.4 + i * .8; A = patch([[(0, -8.6 - i * .7, z - 1.4), (w * .62, -7 - i * .6, z - .2), (w + .4, -3, z + .8)], [(0, -8.8 - i * .8, z + 2), (w * .62, -7.2 - i * .7, z + 2.6), (w + .6, -3, z + 3.2)], [(0, -8 - i * .7, z + 4.6), (w * .62, -6.6 - i * .6, z + 4.8), (w + .4, -2.8, z + 5)]], 0); sheet(m, Q, K, A, 8, 3, .7, .1, o); hem(m, Q, A, 8, o, 'v', .5, .3, .7)
        m.shell(Q, GM, [(76.4, 0, .6, 6.4, 5, 1.2), (82, 0, .6, 9.4, 6.4, 1.6), (91, 0, .8, 12, 7.2, 2), (98, 0, 1.2, 9, 5.6, 2)], bv=.35, col=True); m.cyl(Q, S, (-14.4, .4, 91), (14.4, .4, 91), 3.3, seg=24, bv=.25); o = (0, 2, 88)
        A = patch([[(0, -8.6, 75), (4.4, -7.2, 76.4), (7.8, -3.6, 78), (8.6, 2.6, 79)], [(0, -13, 82), (5.4, -10, 82.6), (10.6, -5, 83.4), (11.4, 2.6, 84)], [(0, -14, 89.4), (6, -11.4, 89.6), (12.4, -6.4, 89.8), (13.4, 2.6, 90)], [(0, -10.4, 95), (6, -9.4, 95.4), (12, -5.6, 96), (12.8, 2.6, 96)], [(0, -6, 97.6), (5, -5.6, 98.4), (9.6, -3.4, 99), (10.6, 2.6, 99)]], 0, up=True)
        sheet(m, Q, K, A, 20, 14, 1.1, 0, o, False); hem(m, Q, A, 20, o, 'v', .8, .5, 1)
        def half():
            # the breast: a second shell swept up to the shoulder, red under it, gold round it
            U = patch([[(2.6, -12.4, 81.4), (6.4, -11.6, 80.6), (11, -7.6, 83.4), (13.8, -2, 87)], [(3, -14.6, 85.6), (7.6, -13.2, 85.4), (12.4, -8.8, 87.4), (15, -2.6, 90)], [(3.2, -15.2, 90.6), (8.2, -14, 91.4), (13.2, -9.2, 93.2), (15.6, -2.8, 95)], [(3, -8.4, 97), (7, -7.8, 98.4), (11.6, -5.4, 100), (13.6, -2, 101)]], up=True); sheet(m, Q, K, U, 12, 9, 1.1, .4, o, False); hem(m, Q, U, 12, o, 'v', .85, .5, 1.4); hem(m, Q, U, 10, o, 'u', .7, .4, 1.4)
            I = sub(U, .36, .84, .38, .63); sheet(m, Q, F, I, 6, 2, .2, 1.45, o, False); hem(m, Q, I, 6, o, 'uUvV', .5, .4, 1.5); [sheet(m, Q, R, sub(U, .39 + i * .088, .435 + i * .088, .4, .61), 1, 2, .55, 1.5, o, False, .15) for i in range(5)]
            sheet(m, Q, K, sub(U, .1, .9, .72, .95, lambda v: 1 - .3 * v), 6, 2, .45, 1.5, o, False); studs(m, Q, U, [(.16, .8), (.84, .8)], o, .4, 2); trace(m, Q, U, [(.06, .3), (.3, .16), (.62, .2), (.93, .5)], o, .6, .3, 1.5, n=12); seam(m, Q, U, [(.3, .02), (.24, .3), (.3, .36), (.3, .64), (.16, .7)], o, 1.52)
            # ribs: five fangs a side that close over the furnace
            for i in range(4): z = 77.6 + i * 3.9; r = 4.4 + .5 * min(i, 2); fin(m, Q, T, [(r + 2, -9.4 - i * .7, z + 1.4), (r - .2, -13.4 - (i % 3 > 0) * 1.6, z + 1), (1.3, -15 - (i % 3 > 0) * 1.4, z - 1.6)], 2, 1.5, (0, -.3, 1), E if i % 2 else None)
            # back: two shells and a spine
            D = patch([[(1, 7.6, 77), (6, 7.6, 77.6), (10, 3, 79)], [(1, 8.8, 88), (8, 8.6, 88), (13.6, 3.2, 88)], [(1, 7.8, 98), (6, 7.4, 98.6), (10.6, 3, 99)]]); sheet(m, Q, K, D, 8, 8, .9, 0, o, False); hem(m, Q, D, 8, o, 'uv', .7, .4, .9)
            # collar: a wall behind the head, lower and lower to the front
            L = patch([[(0, 7.6, 97.6), (6, 5.6, 97.6), (9, -.6, 97.4), (8.4, -5.6, 96.6)], [(0, 9, 102), (7.8, 6.8, 101.6), (11.2, -.8, 99.4), (10.6, -6.6, 97.6)], [(0, 9.8, 107), (9.6, 8, 106.4), (13.8, -.4, 102.6), (12.8, -7.6, 98.8)]]); o2 = (0, 0, 100); sheet(m, Q, K, L, 12, 5, .8, 0, o2); hem(m, Q, L, 12, o2, 'V', .8, .5, .7); sheet(m, Q, R, sub(L, .04, .96, .1, .86), 10, 4, .3, -.32, o2)
        pair(m, half); sheet(m, Q, F, sub(A, .43, .57, .12, .92, spear(.5)), 4, 10, .3, 1, o, False); sheet(m, Q, 'glow', sub(A, .478, .522, .18, .86, spear(.5)), 2, 10, .3, 1.35, o, False); sheet(m, Q, T, sub(A, .4, .6, .86, .97), 4, 2, .5, 1.1, o, False); [seam(m, Q, A, [(e(.36), .04), (e(.33), .3), (e(.24), .36), (e(.1), .3)], o, 1.12) for e in (lambda q: q, lambda q: 1 - q)]; m.cyl(Q, GM, (0, .4, 95), (0, 0, 100), 2.9, 2.5, 20, bv=.2); m._obb(Q, (0, 0, 87), (13, 9, 10), I3)
    # ------------------------------------------------ arms
    def arm(m):
        u, f, h = 'uarmL', 'farmL', 'handL'; o = (19, .4, 88); eye(m, u, (15.6, .4, 91), X, 4.2, 5, GM); m.cyl(u, S, (16.4, .4, 91), (23, .4, 91), 3.2, seg=24, bv=.2)
        def lame(B, W, drop):
            """one great shoulder lame. B: its spine from the neck outwards, W: half its depth along it, drop: how far the front and back edges fall"""
            L = [V3((x, 0, z)) for x, z in B]; cv = cr if B[-1][1] > 100 else ln
            def g(p, v): s = 2 * p - 1; q = cv(L, v); w = cv([V3((w, 0, 0)) for w in W], v).x; k = cv([V3((w, 0, 0)) for w in drop], v).x; j = abs(s); j = 0 if j < .2 else (j - .2) / .4 * .34 if j < .6 else .34 + (j - .6) / .4 * .66; return V3((q.x - j * k * .3, .4 + w * s, q.z - j * k))
            g.kn = [0, .2, .4, .6, .8, 1]; return g
        SH = ((lame(((19, 87), (25, 83.6), (30.6, 77.6), (39, 69)), (7.6, 9.6, 8, .5), (4.4, 6, 6.4, 2)), 0), (lame(((18, 93), (26.4, 91), (33.6, 86), (45, 78)), (8.8, 11, 9, .5), (4.6, 6.4, 6.8, 2.4)), 0), (lame(((16, 98.4), (26, 98.6), (35.4, 95.6), (50, 88.6)), (9.4, 12.2, 10, .5), (4.6, 6.8, 7, 2.6)), 0), (lame(((12, 102), (22, 105), (32, 106.4), (42, 112), (51, 124)), (7.4, 11, 10.8, 6.4, .2), (2.6, 5.6, 6.8, 5, .2)), 1))
        for i, (g, top) in enumerate(SH):
            sheet(m, u, K, g, 9, 12 if top else 9, 1.2, .1, (16, .4, 60)); hem(m, u, g, 9, (16, .4, 60), 'uU', 1, .6, 1.1); sheet(m, u, GM, sub(g, .06, .94, .04, .94), 10, 6, .3, -.3, (16, .4, 60), False); [seam(m, u, g, [(e(.5), .1), (e(.62), .2), (e(.62), .42), (e(.8), .56), (e(.92), .56)], (16, .4, 60), 1.3) for e in (lambda q: q, lambda q: 1 - q)]; [m.nozzle(u, g(.5 + e * .3, .3) + V3((0, 0, -3)), (.3, e * .4, -1), 1.3, 2.4) for e in ((-1, 1) if i == 2 else ())]
            if not top: sheet(m, u, R if i % 2 else K, sub(g, .26, .74, .44, .9, spear(.3)), 6, 6, .45, 1.2, (16, .4, 60), False); [trace(m, u, g, [(e(.12), .5), (e(.2), .66), (e(.3), .7), (e(.36), .84)], (16, .4, 60), .6, .28, 1.25) for e in (lambda q: q, lambda q: 1 - q)]
            else:
                sheet(m, u, T, sub(g, .43, .57, .08, .92, spear(.2)), 4, 14, .5, 1.2, (16, .4, 60), False); [(trace(m, u, g, [(e(.4), .2), (e(.2), .24), (e(.14), .38), (e(.26), .44), (e(.34), .36)], (16, .4, 60), .75, .3, 1.25, n=18), trace(m, u, g, [(e(.4), .5), (e(.24), .54), (e(.2), .68), (e(.34), .76)], (16, .4, 60), .6, .3, 1.25, n=14), studs(m, u, g, [(e(.1), .16 + j * .11) for j in range(5)], (16, .4, 60), .42, 1.25)) for e in (lambda q: q, lambda q: 1 - q)]
        m._obb(u, (20, .4, 94), (7, 7.6, 8.5), I3); m.cyl(u, GM, (18.4, .4, 88), (19.4, .7, 72), 2.5, 2.2, 18, bv=.15, col=True); jack(m, u, (18.6, 3.9, 86), (19.6, 3.6, 72), .9)
        def wrap(cx, cy, rows, a0, a1, n=5, crest=0):
            """a shell round a limb; rows (z, radius, how far the outside runs down past the rest). Angles from straight out, forward negative"""
            W = []
            for z, r, d in rows: W.append([(cx + cos(rad(a)) * r * (1 + crest * (abs(a) < 1)), cy + sin(rad(a)) * r, z - d * cos(rad(a))) for a in [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]])
            return patch(W)
        A = wrap(19, .5, ((75, 4.7, 2), (80, 5.4, .4), (86, 4.8, 0)), -130, 130, 7); sheet(m, u, K, A, 12, 5, .8, 0, (19, .5, 80)); hem(m, u, A, 12, (19, .5, 80), 'v', .6, .4, .7)
        # elbow, gauntlet, three quills
        eye(m, f, (19.6, .8, 70), X, 3, 7.4, S); disc(m, f, (22.9, .8, 70), X, 2.6); fin(m, f, K, [(20.2, 3, 69), (20.8, 8, 71), (21.6, 13.4, 76)], 4, 2, X); m.cyl(f, GM, (19.6, .7, 67), (20.2, .1, 50.4), 2.7, 3, 18, bv=.2, col=True); m.cyl(f, S, (20.2, .1, 52), (20.2, .1, 50), 4.2, 3.6, 24, bv=.25); o = (20.2, .2, 60)
        A = wrap(20.2, .2, ((52, 7.4, -1), (56, 6.4, 0), (62, 6.6, 0), (68, 5.6, -4.4)), -150, 150, 7, .07); sheet(m, f, K, A, 18, 10, 1, .1, o, False); hem(m, f, A, 18, o, 'vV', .85, .5, 1); sheet(m, f, R, sub(A, .34, .66, .16, .94, spear(.4)), 5, 9, .45, 1.1, o, False); sheet(m, f, T, sub(A, .45, .55, .24, .84, spear(.3)), 3, 7, .3, 1.5, o, False)
        [(trace(m, f, A, [(e(.32), .24), (e(.2), .2), (e(.12), .34), (e(.2), .46), (e(.27), .4)], o, .55, .28, 1.1, n=16), trace(m, f, A, [(e(.3), .6), (e(.2), .66), (e(.14), .8)], o, .45, .25, 1.1)) for e in (lambda q: q, lambda q: 1 - q)]
        for i, (y, L0) in enumerate(((-4.4, 13), (.2, 21), (4.8, 16))): fin(m, f, K, [(26.4 - abs(i - 1) * 1.2, y, 54), (29.6 - abs(i - 1), y * 1.1 + 1, 54 + L0 * .55), (32 - abs(i - 1) * 1.4, y * 1.3 + 4, 54 + L0 * 1.15)], 4.4, 1.3, (0, 1, 0) if 0 else X.cross(Z) + X * .6)
        m._obb(f, (21, 0, 59), (6.8, 7, 9), I3)
        # hand: a black claw. every bone lapped, every finger ends in a talon
        eye(m, h, (20.4, 0, 49), Y, 2.3, 5.6, GM); m.cyl(h, C, (20.4, 0, 49.4), (20.6, 0, 47), 1.6, seg=16, bv=.1); m.rings(h, GM, [[V3((x, y, z)) for x, y in ((21 - a, -b), (21 + a, -b), (21 + a, b), (21 - a, b))] for z, a, b in ((41.6, 1.25, 4.2), (44, 1.5, 4.6), (47.4, 1.3, 3.8))], bv=.3); m._obb(h, (20, 0, 43.6), (3.4, 4.4, 4.4), I3); o = (18, 0, 45)
        for i, (z0, z1) in enumerate(((45.2, 49), (42.6, 46.6))): A = patch([[(22 + i * .3, -5.2, z0 + .6), (23.6 + i * .3, -2.6, z0), (24 + i * .3, 0, z0 - .5), (23.6 + i * .3, 2.6, z0), (22 + i * .3, 5.2, z0 + .6)], [(21.8, -4.6, z1), (23.2, -2.4, z1), (23.5, 0, z1), (23.2, 2.4, z1), (21.8, 4.6, z1)]]); sheet(m, h, K, A, 8, 3, .6, .1, o); hem(m, h, A, 8, o, 'v', .45, .3, .6)
        for i in range(4):
            y = -3.45 + i * 2.28; w = 1.9 if i < 3 else 1.65; r = (1, 1.05, 1.01, .9)[i]; o = V3((19.1, y, 43.4)); q = [o + V3((a * r, 0, b * r)) for a, b in ((3.1, -1.4), (2, -4), (-1.5, -4.2), (-3.2, -1.2))]
            for j in range(3):
                d = (q[j + 1] - q[j]).normalized(); link(m, h, GM, q[j] + d * .2, q[j + 1] - d * .1, w * .8, 1.45, k=.9); n = Y.cross(d).normalized(); n = n if n.dot(q[j] - o) > 0 else -n; a, b = q[j] - d * .3 + n * .7, q[j + 1] + d * .25 + n * .62; mid = (a + b) / 2 + n * .5; A = patch([[a - Y * w * .56 - n * .5, a + n * .2, a + Y * w * .56 - n * .5], [mid - Y * w * .54 - n * .55, mid + n * .2, mid + Y * w * .54 - n * .55], [b - Y * w * .46 - n * .5, b, b + Y * w * .46 - n * .5]]); sheet(m, h, K, A, 4, 3, .36, 0, o, False)
                m.cyl(h, T, q[j] - Y * w * .62, q[j] + Y * w * .62, .5, seg=10, bv=0)
            d = (q[3] - q[2]).normalized(); fin(m, h, S, [q[3] - d * .6, q[3] + d * .9 + V3((.5, 0, 0)), q[3] + d * 1.9 + V3((1.7, 0, 0))], 1.3, 1.1, Y)
        t = [V3(v) for v in ((20.6, -4.8, 46.6), (18.2, -5.9, 45.6), (16.4, -5.1, 43.4), (16.6, -3.3, 41.6))]
        for j in range(3): d = (t[j + 1] - t[j]).normalized(); ax = V3((.3, -.5, 1)).cross(d).cross(d).normalized(); link(m, h, GM, t[j], t[j + 1], 1.7, 1.6, ax, .88); link(m, h, K, t[j] + d * .3 + V3((-.35, -.75, .1)), t[j + 1] - d * .2 + V3((-.35, -.65, .1)), 1.8, .6, ax, .85, .16); m.ball(h, S, t[j], 1.05, 2)
    # ------------------------------------------------ head: no face, only a cut where the eyes would be
    def head(m):
        [m.cyl(H, (GM, S)[i % 2], (0, .3, 96.6 + i * .9), (0, .2, 97.4 + i * .9), 2.3, seg=18, bv=.1) for i in range(4)]; m.hull(H, GM, [(98.6, [(1, -3), (2, -2), (2.4, 1.4), (1.6, 3.2)]), (103, [(1.6, -3.6), (2.8, -2), (3.2, 2), (2, 4.4)]), (108, [(1.4, -2.6), (2.6, -1), (2.8, 2.2), (1.8, 4.4)])], bv=.2, col=((0, 0, 103), (3, 4, 4))); o = (0, 1, 102.6)
        M = patch([[(0, -6, 96), (.6, -5.7, 96.4), (1.1, -5, 97.2), (1.5, -4.2, 98)], [(0, -7.4, 98.6), (1.2, -6.4, 98.8), (2.2, -4.8, 99.6), (2.9, -2.8, 100)], [(0, -7.2, 101), (1.6, -6.2, 101.4), (2.9, -4.5, 102), (3.7, -2, 102.6)], [(0, -6.8, 103), (1.8, -5.9, 103.6), (3, -4.3, 104.4), (3.8, -1.8, 105.2)]], 0); sheet(m, H, S, M, 14, 9, .35, 0, o, False); trace(m, H, M, [(.5, .04), (.5, .5), (.5, .97)], o, .2, .06, .33, F); [sheet(m, H, K, sub(M, *((.0, .26) if e else (.74, 1)), .1, .95), 3, 5, .3, .3, o, False) for e in (0, 1)]; [seam(m, H, M, [(.5 + e * .05, .3), (.5 + e * .16, .42), (.5 + e * .2, .9)], o, .34, .16) for e in (-1, 1)]
        sheet(m, H, F, patch([[(0, -6.2, 102.8), (1.8, -5.4, 103.2), (3.4, -2.6, 104)], [(0, -6, 106), (1.8, -5.2, 106.4), (3.4, -2.4, 107)]], 0), 6, 2, .1, 0, o)
        def slit(): sheet(m, H, 'glow', patch([[(.7, -6.6, 103.1), (2, -5.85, 103.7), (3.8, -3.2, 105.2)], [(.7, -6.6, 103.3), (2, -5.75, 104.5), (3.9, -3.1, 106)]]), 5, 1, .22, .05, o, False)
        pair(m, slit)
        D = patch([[(0, -8.2, 104), (2.6, -6.7, 105.5), (4.7, -2.4, 107), (4.9, 2, 105.8), (3, 5.6, 104.8), (0, 6.6, 104.4)], [(0, -7.6, 107), (2.6, -6.2, 107.4), (4.7, -2, 107.8), (4.9, 2, 107.6), (3, 5.6, 107), (0, 6.6, 106.8)], [(0, -5, 110), (1.8, -4, 110.1), (3.3, -1, 110.2), (3.4, 2, 110), (2, 4.4, 109.6), (0, 5, 109.4)], [(0, -.4, 111.6), (.2, -.2, 111.6), (.3, .1, 111.6), (.3, .5, 111.6), (.2, .8, 111.6), (0, .9, 111.6)]], 0); sheet(m, H, K, D, 26, 8, .6, 0, o, False); hem(m, H, D, 26, o, 'v', .65, .4, .5); [trace(m, H, D, [(.5 + e * .06, .2), (.5 + e * .1, .5), (.5 + e * .06, .86)], o, .35, .2, .6) for e in (-1, 1)]
        for i in range(3): r = 5.4 + i * 1.35; z = 104.4 - i * 2.4; g = lambda a, k, dz: (cos(rad(a)) * (r + k), 1 + sin(rad(a)) * (r + k) * 1.05, z + dz - abs(a - 90) * .006); A = patch([[g(a, 1.5, -3) for a in (-14, 12, 38, 64, 90, 116, 142, 168, 194)], [g(a, 0, 0) for a in (-14, 12, 38, 64, 90, 116, 142, 168, 194)]]); sheet(m, H, K, A, 20, 2, .5, 0, (0, 1, z)); hem(m, H, A, 20, (0, 1, z), 'v', .45, .3, .45)
        def half():
            J = patch([[(1.7, -6.2, 96.8), (3.2, -4, 97), (4.6, -1, 98), (5.6, 1.4, 99)], [(3, -5.6, 100.6), (4.2, -3.6, 101), (5.3, -.8, 101.4), (6.2, 1.8, 101.8)], [(3.8, -4.8, 104), (4.7, -3, 104.6), (5.6, -.4, 105.2), (6.6, 2, 105.6)]]); sheet(m, H, K, J, 7, 6, .55, .1, o); hem(m, H, J, 6, o, 'u', .5, .35, .55); hem(m, H, J, 7, o, 'v', .45, .3, .55); trace(m, H, J, [(.3, .2), (.5, .5), (.42, .84)], o, .35, .18, .65)
            W = patch([[(4.6, -4.6, 104), (7.2, -5.2, 103), (9.4, -4, 103.4)], [(4.8, -4.2, 107), (7.4, -5, 107.4), (9.8, -3.6, 108.6)]]); sheet(m, H, R, W, 5, 3, .4, 0, (4, 3, 105)); hem(m, H, W, 5, (4, 3, 105), 'vVU', .45, .3, .35)
            # crown: horns that open like a gate
            fin(m, H, T, [(2, -7.4, 106.8), (6.4, -8, 108.4), (11, -6.8, 113.4), (13, -4, 121), (11.6, -1, 129.6)], 3.6, 1.5, (0, -1, .1), E); fin(m, H, K, [(3.6, -4.6, 108), (7, -4, 112), (8.4, -1.6, 117.6), (7.6, 1.4, 124)], 3, 1.4, (0, -1, .1)); fin(m, H, K, [(3.6, .4, 109), (6, 3, 113), (6.2, 6.6, 118)], 3, 1.3, (0, -1, .6))
        pair(m, half); fin(m, H, T, [(0, -8, 105), (0, -9, 109), (0, -7, 115), (0, -3, 124)], 3.4, 2, (0, -1, .15), E); A = patch([[(0, -8.6, 106.4), (.4, -8.5, 106.7), (.8, -8.2, 107.2)], [(0, -9.2, 108), (.7, -8.9, 108), (1.1, -8.4, 108)], [(0, -8.9, 109.8), (.3, -8.8, 109.7), (.5, -8.5, 109.4)]], 0); sheet(m, H, R, A, 6, 5, .3, 0, (0, 0, 107))
    def king_body(m): pair(m, lambda: (leg(m), arm(m))); hips(m); body(m); head(m)

    # ------------------------------------------------ what he carries: the wheel of beaten kings' swords, the cloak, the great sword
    def x_king(m, A0, B0, T0):
        c = V3((0, 13.4, 100)); m.cyl(Q, GM, (0, 7, 92), (0, 13.6, 92), 4.6, 3.6, 24, bv=.3); disc(m, Q, (0, 13.4, 92), Y, 4.2); [m.sweep(Q, GM, [V3((x * 3, 12.4, 93)), V3((x * 15, 12.6, 100)), V3((x * 21, 12.6, 106))], Y, [2.8, 2, 1.4], 1.5) for x in (-1, 1)]
        for i in range(8):
            a0 = i * 45 + 22.5; m.arc(Q, K, c, 29, a0 + 3.4, a0 + 41.6, 4.2, 2.4, X, Z, 5); m.arc(Q, T, c, 31.2, a0 + 3, a0 + 42, .7, 3, X, Z, 5); m.arc(Q, T, c, 26.7, a0 + 3, a0 + 42, .6, 2.9, X, Z, 5); m.arc(Q, R, c, 29, a0 + 9, a0 + 36, 1.5, 2.8, X, Z, 5)
            a = rad(i * 45); d = V3((cos(a), 0, sin(a))); t = V3((-d.z, 0, d.x)); L = 21 if i % 2 == 0 else 14; w = 5 if i % 2 == 0 else 4.2
            fin(m, Q, 'paintS', [c + d * 31, c + d * (31 + L * .5), c + d * (31 + L)], w, 1.6, Y, E); fin(m, Q, T, [c + d * 31.4 - t * .4, c + d * 32.4 + t * 3.4, c + d * 35.6 + t * 5.6], 2, 1.6, Y); fin(m, Q, T, [c + d * 31.4 + t * .4, c + d * 32.4 - t * 3.4, c + d * 35.6 - t * 5.6], 2, 1.6, Y); m.cyl(Q, RB, c + d * 24.9, c + d * 30, .85, seg=8, bv=0); m.cyl(Q, T, c + d * 24.7, c + d * 25.8, 1.3, seg=6, bv=.12); m.ball(Q, 'glow', c + d * 29 - Y * 1.5, 1, 1); m.ball(Q, 'glow', c + d * 29 + Y * 1.5, 1, 1)
        def boost():
            m.box(Q, GM, (9, 9, 91), (5, 5, 8), bv=.8); A = patch([[(5.6, 11, 84.6), (9.4, 13, 83.8), (13.4, 10.6, 84.6)], [(5.4, 12.4, 90), (9.4, 14.6, 90), (14, 11.4, 90)], [(6.4, 10.6, 96), (9.4, 12, 97), (12.4, 9.6, 96)]]); sheet(m, Q, K, A, 6, 5, .8, 0, (9, 5, 88)); hem(m, Q, A, 6, (9, 5, 88), 'v', .6, .4, .8); m.nozzle(Q, (9.4, 10.4, 84), (.16, .35, -1), 2.7, 5)
        pair(m, boost)
        # cloak: hung from two clasps under the wheel, folds deepen towards a torn hem
        def cloak(u, v):
            s = 2 * u - 1; w = 12 + 15 * v ** .8; k = v ** .7; fold = sin(s * 13 + v * 1.2) * .62 + sin(s * 23 + 1.3) * .28; torn = 5.4 * max(0, v - .7) / .3 * (.5 + .5 * sin(u * 47) * sin(u * 19 + 1)); return V3((s * w + fold * k * .8, 10.6 + 11 * v ** .8 + fold * 1.9 * k - abs(s) ** 2.4 * 7 * (1 - .4 * v), 94 - 90 * v - abs(s) ** 2 * 3 * (1 - v) + torn))
        sheet(m, Q, 'cape', cloak, 44, 16, .35, 0, (0, -20, 60), e=.012); hem(m, Q, cloak, 30, (0, -20, 60), 'V' if 0 else 'v', 1, .4, .2, R); pair(m, lambda: (disc(m, Q, (11, 6.6, 95), (.5, 1, .3), 2.8), m.tube(Q, T, [(11, 9, 94), (6, 11, 90.4), (0, 11.8, 89.6)], .5, 6, 5, ribs=.9)))
        # the sword: 66 ahead of the grip. black flats, ground edges, a red heart let into a slot
        D, g = wpn(m); at = lambda y, z, x=0: V3((g.x + x, g.y - y, g.z + z)); m.cyl(D, RB, at(-13, 0), at(6, 0), 1.0, seg=12, bv=0); [m.cyl(D, T, at(y, 0), at(y + .7, 0), 1.3, seg=10, bv=.08) for y in (-10, -5.6, 5.2)]; m.cyl(D, T, at(-13, 0), at(-16.4, 0), 2, 1.1, 8, bv=.3); m.ball(D, 'glow', at(-16.8, 0), .9, 2)
        PR = ((9.4, 3.4, .9), (14, 5.6, 1.5), (22, 4.7, 1.5), (40, 4.3, 1.35), (54, 4.9, 1.15), (60, 3.5, .9), (66, .06, .05))      # along, half width, half thickness
        ring = lambda y, L: [at(y, z, x) for z, x in L]
        m.rings(D, E, [ring(y, ((w, 0), (w * .8, t * .4), (w * .5, t * .3), (-w * .5, t * .3), (-w * .8, t * .4), (-w, 0), (-w * .8, -t * .4), (-w * .5, -t * .3), (w * .5, -t * .3), (w * .8, -t * .4))) for y, w, t in PR])
        for e in (-1, 1): m.rings(D, K, [ring(y, ((e * w * .86, 0), (e * w * .82, t * .5), (e * w * .24, t), (e * w * .17, t * .5), (e * w * .17, -t * .5), (e * w * .24, -t), (e * w * .82, -t * .5))) for y, w, t in PR[:-1]] + [ring(63, [(e * q, x) for q, x in ((1.2, 0), (1.1, .2), (.3, .3), (.2, .1), (.2, -.1), (.3, -.3), (1.1, -.2))])])
        m.rings(D, 'glow', [ring(y, ((w * .1, t * .55), (-w * .1, t * .55), (-w * .1, -t * .55), (w * .1, -t * .55))) for y, w, t in PR[1:-1]])
        for e in (-1, 1): fin(m, D, T, [at(8, e * .6), at(9.4, e * 6), at(14.4, e * 10.6), at(21, e * 12)], 3, 2.6, X, E); fin(m, D, K, [at(11, e * 2), at(16, e * 6.6), at(24, e * 7.4)], 3, 2, X)
        [(m.cyl(D, T, at(10.6, 0, 1.2 * e), at(10.6, 0, 2.5 * e), 2.6, 2.1, 8, bv=.25), m.cyl(D, 'glow', at(10.6, 0, 2.4 * e), at(10.6, 0, 2.7 * e), 1.2, seg=12, bv=0)) for e in (-1, 1)]; m._obb(D, g - Y * 36, (.8, 30, 3.4), I3)
    G.update(king_body=king_body, x_king=x_king)
