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
    # ------------------------------------------------ solids: heavy blocks with cut corners, lofted ring by ring; every face can be asked for and dressed
    def blk(m, p, mt, L, bv=.45): L = [[V3(q) for q in r] for r in L]; m.rings(p, mt, L, bv=bv); return L
    def fc(L, j, i): r, q = L[j], L[j + 1]; n = len(r); a, b, c, d = r[i % n], r[(i + 1) % n], q[i % n], q[(i + 1) % n]; return lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
    def cen(L): q = V3(); [q.__iadd__(v) for r in L for v in r]; return q / sum(len(r) for r in L)
    def inl(m, p, mt, L, j, i, u0, u1, v0, v1, th=.35, lift=.02, taper=None): sheet(m, p, mt, sub(fc(L, j, i), u0, u1, v0, v1, taper), 2, 5 if taper else 2, th, lift, cen(L), False, .05)
    def box8(cx, cy, a0, a1, b0, b1, c, z): return [(cx - a0 + c, cy - b0, z), (cx + a1 - c, cy - b0, z), (cx + a1, cy - b0 + c, z), (cx + a1, cy + b1 - c, z), (cx + a1 - c, cy + b1, z), (cx - a0 + c, cy + b1, z), (cx - a0, cy + b1 - c, z), (cx - a0, cy - b0 + c, z)]      # faces: 0 front, 1 front outer corner, 2 outside, 3, 4 back, 5, 6 inside, 7
    def slab(m, p, mt, P, ys, bv=.4):
        """outline seen from the front (x, z), given depth: ys = (y, scale) from front to back"""
        cx = sum(a for a, b in P) / len(P); cz = sum(b for a, b in P) / len(P); th = lambda x: 1 - .6 * max(0, min(1, (x - 27) / 20)) ** 1.2 if p[:4] == 'uarm' else 1; L = [[V3((cx + (a - cx) * k, .4 + (y - .4) * th(cx + (a - cx) * k), cz + (b - cz) * k)) for a, b in P] for y, k in ys]; m.rings(p, mt, L, bv=bv); return L
    def side(m, p, mt, P, xs, bv=.4):
        """the same seen from the side: outline (y, z), xs = (x, scale)"""
        cy = sum(a for a, b in P) / len(P); cz = sum(b for a, b in P) / len(P); L = [[V3((x, cy + (a - cy) * k, cz + (b - cz) * k)) for a, b in P] for x, k in xs]; m.rings(p, mt, L, bv=bv); return L
    # ------------------------------------------------ legs: silver thighs in black plate, a knee like a ram, shins that open into a bell
    def leg(m):
        t, s, f = 'thighL', 'shinL', 'footL'; c = 7.7
        eye(m, t, (6.5, 0, 58), X, 3.8, 8, GM); L = blk(m, t, 'paintZ', [box8(7, 0, 3, 3.6, 3.8, 3.8, 1.2, 38), box8(7, 0, 4, 4.8, 5.4, 5, 1.6, 45), box8(6.8, 0, 3.8, 4.8, 5.4, 5, 1.6, 53), box8(6.6, 0, 3, 3.6, 4, 4, 1.4, 57)]); m._obb(t, (7, 0, 48), (4.4, 4.8, 8.4), I3)
        A = blk(m, t, K, [[(4, -4.6, 41), (9.8, -4.6, 41), (12.2, -1, 42), (12.2, 3, 43), (10, 1, 42), (7, -3, 41)], [(2.8, -6.8, 47), (10.4, -6.8, 47), (13.2, -1.8, 47), (13.2, 4.4, 47), (10.4, 2.4, 47), (7, -4.4, 47)], [(3.2, -6.6, 54), (9.8, -6.6, 54.6), (12.6, -1.6, 55), (12.4, 4, 55), (10, 2, 55), (7, -4.4, 54.6)]]);
        [jack(m, t, (x, 4.6, 54), (x, 4, 39.6), 1) for x in (4.8, 8.8)]
        # knee
        eye(m, s, (7.7, -.2, 36), X, 3.4, 9.4, S); disc(m, s, (12.4, -.2, 36), X, 3)
        N = blk(m, s, R, [[(c - 4, -7, 28), (c, -10, 27), (c + 4.4, -7, 28), (c + 5.4, -2.4, 29.4), (c - 4.8, -2.4, 29.4)], [(c - 5, -9.4, 34), (c, -13.4, 33.6), (c + 5.6, -9.4, 34), (c + 6.4, -3, 34.6), (c - 5.4, -3, 34.6)], [(c - 4.6, -10, 41), (c, -14.4, 41.4), (c + 5.2, -10, 41), (c + 5.6, -4.8, 40), (c - 4.8, -4.8, 40)], [(c - 1.6, -10.2, 44.4), (c, -11.8, 45.6), (c + 1.8, -10.2, 44.4), (c + 2, -8, 43.4), (c - 1.8, -8, 43.4)]])
        for i in (0, 1): inl(m, s, T, N, 2, i, .0 if i else .1, .9 if i else 1, .04, .96, .4); inl(m, s, K, N, 0, i, .0 if i else .08, .92 if i else 1, .06, .6, .4)
        # shin
        G2 = lambda z, a0, a1, b0, b1, k, d=1.8: [(c - a0 + d, -b0 + 2.6, z), (c + .4, -b0, z + k), (c + a1 - d, -b0 + 2.6, z), (c + a1, -b0 + 5.4, z), (c + a1, b1 - d, z), (c + a1 - d, b1, z), (c - a0 + d, b1, z), (c - a0, b1 - d, z), (c - a0, -b0 + 5.4, z)]      # 0 1 front, 2 corner, 3 outside, 4, 5 back
        J = blk(m, s, K, [G2(4.4, 6, 10, 12, 11, 3.6), G2(6.6, 6.2, 10.4, 12.6, 11.4, 4.6), G2(14.5, 5, 6.6, 8.6, 8.6, 1), G2(24.6, 6, 9.2, 10.8, 12, .6), G2(31.6, 4.6, 6, 7.4, 7.4, 1)], .5); m._obb(s, (c + 1, 0, 20), (7, 9, 13), I3)
        for i in (0, 1): inl(m, s, T, J, 1, i, 0, 1, .02, .17, .45)
        [inl(m, s, F, J, 2, i, a, a + .03, .16, .9, .06, .02) for i, a in ((2, .5), (7, .5))]; inl(m, s, F, J, 2, 3, .06, .94, .8, .825, .06, .02)
        k = blk(m, s, R, [[(c - .5, -8, 11), (c + .4, -10.4, 10.4), (c + 1.3, -8, 11)], [(c - 2.4, -8.4, 22), (c + .4, -12.6, 22), (c + 3.2, -8.4, 22)], [(c - 1.8, -6, 31), (c + .4, -9.6, 31), (c + 2.6, -6, 31)]], .2)
        inl(m, s, T, J, 1, 2, 0, 1, .02, .2, .45); inl(m, s, T, J, 1, 3, 0, 1, .02, .2, .45); inl(m, s, F, J, 2, 3, .2, .8, .12, .9, .1); [inl(m, s, S, J, 2, 3, .24, .76, .18 + i * .17, .28 + i * .17, .7) for i in range(4)]; inl(m, s, T, J, 1, 5, .04, .96, .02, .2, .45); inl(m, s, F, J, 2, 5, .44, .56, .1, .9, .1)
        side(m, s, K, [(-1, 13), (5, 11), (11, 15), (17, 30), (20, 44), (12, 34), (3, 29)], [(c + 7.4, .9), (c + 8.6, 1), (c + 10.4, 1), (c + 11, .9)], .3); side(m, s, T, [(1.5, 15), (5.4, 13.6), (9.6, 16.6), (14.8, 30), (16, 36), (11, 31), (4.4, 27)], [(c + 10.8, 1), (c + 11.5, .92)], .15); side(m, s, K, [(2.6, 16.4), (5.6, 15.2), (8.8, 17.6), (13.4, 30), (13.8, 33.4), (10.6, 29.8), (5.2, 25.6)], [(c + 11.3, 1), (c + 12, .9)], .15); [m.nozzle(s, (c + x, 9.4, 13), (0, .8, -1), 2.1, 4) for x in (-2.6, 3.4)]
        # boot
        eye(m, f, (7.8, 1.2, 8), X, 3, 10, S); cx = 8.8; B = lambda y, a, h, z0=1.2, k=1.6: [(cx - a, y, z0), (cx + a, y, z0), (cx + a, y, h * .55), (cx + a - k, y, h), (cx - a + k, y, h), (cx - a, y, h * .55)]
        m.box(f, RB, (cx, -3, .7), (11.6, 30, 1.4), bv=.3); U = blk(m, f, K, [B(-8.6, 6.2, 6.6), B(-2, 6.4, 11, 1.2, 2.4), B(6, 6, 10, 1.2, 2.4), B(12, 4.6, 5.6)], .5); V = blk(m, f, K, [B(-20.6, 3.6, 3, 1, 1), B(-15, 6, 5, 1, 1.6), B(-9, 6.3, 6.4, 1, 1.6)], .5); inl(m, f, R, U, 0, 3, .14, .86, .16, .9); inl(m, f, T, V, 1, 1, .1, .9, .1, .9); inl(m, f, F, U, 0, 1, .1, .9, .3, .8, .15); m._obb(f, (cx, -3, 4), (6, 14, 4), I3)
        [fin(m, f, S, [(cx + x, -18, 2.6), (cx + x, -22.4, 2.4), (cx + x, -25, .8)], 2.2, 2, X) for x in (-2.4, 2.4)]
    # ------------------------------------------------ hips
    def hips(m):
        m.hull(P, GM, [(55, [(0, -4), (4, -3.4), (5.4, 0), (4, 3.6), (0, 4)]), (63, [(0, -7.4), (6.6, -6.4), (8.6, 0), (6.6, 6), (0, 6.6)]), (68, [(0, -6.6), (6, -5.6), (7.6, 0), (6, 5.4), (0, 6)])], bv=.4, col=((0, 0, 61), (7, 6, 6))); m.cyl(P, S, (-8.4, .2, 59), (8.4, .2, 59), 2.9, seg=22, bv=.2)
        m.hull(P, K, [(62, [(0, -10), (6.6, -8.8), (10.4, -3), (10.4, 4), (6.6, 8.2), (0, 9)]), (66, [(0, -10.8), (7, -9.4), (11, -3.2), (11, 4.2), (7, 8.8), (0, 9.6)]), (69, [(0, -8.6), (5.6, -7.4), (8.8, -2.6), (8.8, 3.6), (5.6, 7), (0, 7.8)])], bv=.4)
        C = blk(m, P, T, [[(-2, -11.4, 58.4), (0, -13, 57.6), (2, -11.4, 58.4), (2, -8, 58.4), (-2, -8, 58.4)], [(-6, -10.6, 67), (0, -14.6, 66), (6, -10.6, 67), (6, -8, 67), (-6, -8, 67)], [(-5, -10, 69.6), (0, -13, 69), (5, -10, 69.6), (5, -8, 69.6), (-5, -8, 69.6)]], .3); [inl(m, P, R, C, 0, i, .16, .84, .24, .9) for i in (0, 1)]
        D = blk(m, P, R, [[(-.8, -11, 38), (0, -11.8, 37), (.8, -11, 38), (.8, -9.6, 38), (-.8, -9.6, 38)], [(-3.4, -10.8, 45), (0, -13, 44), (3.4, -10.8, 45), (3.4, -8.8, 45), (-3.4, -8.8, 45)], [(-3, -9, 58), (0, -11, 58), (3, -9, 58), (3, -7, 58), (-3, -7, 58)]], .3); [inl(m, P, T, D, 0, i, 0, 1, .04, .98, .4) for i in (0, 1)]
        def half():
            W = lambda z, x0, x1, y, k: [(x0, y, z), ((x0 + x1) / 2, y - k, z - .6), (x1, y, z), (x1, y + 2.2, z), (x0, y + 2.2, z)]
            A = blk(m, P, K, [W(38, 6.6, 9.4, -15.4, .6), W(45, 3.8, 12, -15, 1.7), W(56, 3.6, 12.6, -11.8, 1.6), W(64, 3.6, 10.8, -8.8, 1)], .35); [(inl(m, P, T, A, 0, i, 0, 1, .04, .98, .45), inl(m, P, F, A, 1, i, .1, .9, .12, .15, .06), inl(m, P, F, A, 2, i, .1, .9, .1, .15, .06)) for i in (0, 1)]
            Q2 = lambda z, x, a, b, k: [(x - 2.4, -a + k, z), (x, -a, z), (x + 2, 0, z - .8), (x, b, z), (x - 2.4, b - k, z)]
            B = blk(m, P, K, [Q2(31, 18.6, 1.6, 1.8, .4), Q2(40, 18, 7.4, 7.8, 1), Q2(54, 15.8, 7.4, 7.8, 1), Q2(65, 12.4, 5.6, 6, 1)], .4); [(inl(m, P, T, B, 0, i, 0, 1, .3, .98, .45), inl(m, P, F, B, 1, i, .08, .92, .1, .125, .06), inl(m, P, F, B, 1, i, .48, .52, .125, .9, .06)) for i in (1, 2)]
            W2 = lambda z, x0, x1, y, k: [(x1, y, z), ((x0 + x1) / 2, y + k, z - .6), (x0, y, z), (x0, y - 2, z), (x1, y - 2, z)]
            H2 = blk(m, P, K, [W2(40, 4.6, 8, 14.6, .6), W2(46, 1.8, 10.6, 14.6, 1.2), W2(62, 1.6, 9, 9.2, 1)], .35); [inl(m, P, T, H2, 1, i, .06, .96, .02, .12) for i in (0, 1)]
        pair(m, half)
    # ------------------------------------------------ body: a wedge. Two slabs of breast thrown forward, a gold V over them, hardly any waist
    def body(m):
        for i in range(6): z = 65.4 + i * 2.05; m.cyl(Q, (GM, S)[i % 2], (0, .8, z), (0, .8, z + 1.7), 5 - .12 * abs(i - 2.5), seg=24, bv=.2)
        pair(m, lambda: jack(m, Q, (5.8, .8, 66), (9, .8, 80), 1.3))
        L = blk(m, Q, K, [[(-3.4, -7, 69), (0, -9, 68), (3.4, -7, 69), (4.6, -3, 69.6), (-4.6, -3, 69.6)], [(-4.6, -9, 76), (0, -11.4, 75.4), (4.6, -9, 76), (6.6, -4, 76.6), (-6.6, -4, 76.6)], [(-5.4, -9.4, 82), (0, -12.4, 82), (5.4, -9.4, 82), (8, -4, 82), (-8, -4, 82)]], .35); [inl(m, Q, 'paintZ', L, j, i, .1, .92, .2, .86) for j in (0, 1) for i in (0, 1)]
        m.hull(Q, GM, [(76, [(0, -5), (6, -4), (7, 3), (0, 6)]), (84, [(0, -9), (10, -7), (13, 1), (10, 6), (0, 7.4)]), (98, [(0, -8), (10, -6), (13, 1), (10, 6), (0, 7.4)]), (101, [(0, -5), (6, -4), (8, 1), (6, 5), (0, 6)])], bv=.4, col=((0, 0, 87), (13, 9, 10))); m.cyl(Q, S, (-14.4, .4, 91), (14.4, .4, 91), 3.6, seg=24, bv=.25); m.cyl(Q, GM, (0, .4, 95), (0, 0, 100), 2.9, 2.5, 20, bv=.2)
        def half():
            sec = lambda x, q: [(x, a, b) for a, b in q]
            A = blk(m, Q, K, [sec(1.4, [(-6, 80), (-13.6, 82), (-18, 91), (-14, 98.4), (-5, 101.4), (3, 100), (3, 82)]), sec(9.4, [(-6, 81.6), (-12.6, 83.6), (-16.6, 91.6), (-12.8, 100), (-4.6, 103.4), (4, 101.6), (4, 83)]), sec(16.4, [(-3, 86.6), (-6.4, 87.4), (-9, 92.4), (-7, 99.6), (-2.4, 102), (4.6, 100.6), (4.6, 87)])], .55)      # faces: 0 under, 1 the lower breast, 2 the upper, 3 the slope to the neck
            inl(m, Q, R, A, 0, 1, .04, .93, .1, 1, .6); inl(m, Q, R, A, 1, 1, .04, .93, 0, .94, .6); inl(m, Q, F, A, 0, 2, .2, .8, .46, .94, .1); [inl(m, Q, T, A, 0, 2, .24 + i * .15, .32 + i * .15, .48, .92, .6) for i in range(4)]
            fin(m, Q, T, [(.2, -19.4, 82.6), (4, -19.2, 88), (9, -16.2, 93.6), (16.6, -10.6, 99.6)], 4.2, 2.2, (-.2, -1, .25))
            C = blk(m, Q, K, [[(5, -6.8, 99), (12, -3, 100), (13.6, 4, 100), (12, 4.6, 100), (10.6, -1.6, 100), (5, -5, 99)], [(6, -8, 104.6), (13.4, -3.8, 107), (15, 6.6, 109), (13, 6.8, 109), (11.8, -2.2, 107), (6, -6.2, 104.6)]], .3); [inl(m, Q, T, C, 0, i, .04, .96, .76, .96) for i in (0, 1)]
            D = blk(m, Q, K, [[(1, 4, 80), (8, 4, 81), (8, 7.6, 81), (1, 8.4, 80)], [(1, 4, 90), (13, 3, 90), (12, 8, 90), (1, 8.8, 90)], [(1, 4, 101), (9.6, 3, 101), (9, 7.2, 101), (1, 7.8, 101)]], .35)
        pair(m, half)
        # the heart: a cut stone in a gold setting
        g = lambda k, y: [(0, y, 87 - 5.4 * k), (3 * k, y + .3, 86.4), (2.4 * k, y + .3, 90.6), (0, y, 92.4), (-2.4 * k, y + .3, 90.6), (-3 * k, y + .3, 86.4)]; blk(m, Q, T, [g(1.05, -15), g(1.05, -19.4), g(.82, -20)], .2); blk(m, Q, R, [g(.72, -19), g(.72, -20.6), g(.4, -21.4)], .1); blk(m, Q, 'glow', [g(.2, -20.6), g(.2, -21.5), g(.12, -21.7)], .04)
    # ------------------------------------------------ arms
    def arm(m):
        u, f, h = 'uarmL', 'farmL', 'handL'; eye(m, u, (15.6, .4, 91), X, 4.4, 5, GM); m.cyl(u, S, (16.4, .4, 91), (25, .4, 91), 3.4, seg=24, bv=.2)
        # one shoulder, one shape: low at the neck, thrown up and out to a point. a gold edge, a black face laid on it
        O = [(15, 91), (15.4, 101), (24, 107), (35, 111), (47, 124), (45, 106), (39.6, 88), (32, 79), (22, 82.6)]; slab(m, u, K, O, [(-9.4, .8), (-12.6, 1), (13.4, 1), (10.2, .8)], .6); m._obb(u, (28, .4, 96), (12, 12, 14), I3)
        I1 = [(18.4, 91.4), (18.8, 99.6), (25, 104), (35.4, 107.8), (43, 115.4), (41.8, 105.6), (37, 89.6), (31.4, 82.8), (23, 85.4)]
        for e in (-1, 1): y = .4 + 12.4 * e; slab(m, u, T, I1, [(y, 1), (y + 1.1 * e, .95)], .15); slab(m, u, K, I1, [(y + .9 * e, .86), (y + 2.2 * e, .8)], .2); slab(m, u, R, [(27, 84.6), (31, 84.2), (36, 91), (39.6, 103), (37.4, 103.6), (32.6, 92.6)], [(y + 2 * e, 1), (y + 2.8 * e, .86)], .12)
        fin(m, u, T, [(17, .4, 102.4), (28, .4, 109), (38, .4, 114.6), (49, .4, 128)], 6, 2.4, Y)
        side(m, u, T, [(.2, 82), (5.4, 92), (5.6, 101), (.2, 116), (-5.2, 101), (-5, 92)], [(39.4, .96), (43.4, 1), (44.2, .95)], .2); side(m, u, R, [(.2, 85), (4, 92.6), (4.1, 100.4), (.2, 112), (-3.7, 100.4), (-3.6, 92.6)], [(43.8, 1), (45, .86)], .2)
        for e in (-1, 1): [slab(m, u, F, [(a, b), (a + .5, b + .1), (c, d), (c - .5, d - .1)], [(y0, 1), (y0 + .35 * e, 1)], .02) for y0 in (.4 + 14.5 * e,) for a, b, c, d in ((22.6, 98, 25.4, 87.4), (22.6, 98, 34.6, 104))]
        # a red plate hangs under it, cut to a point
        B = blk(m, u, R, [[(27, -5, 69), (33, -4.4, 67), (38, .4, 62), (33, 5.2, 67), (27, 5.8, 69), (28, .4, 70)], [(23, -9.6, 83), (33, -9.6, 83), (39.4, .4, 83), (33, 10.4, 83), (23, 10.4, 83), (26, .4, 83)]], .4); [inl(m, u, T, B, 0, i, 0, 1, .03, .15, .45) for i in range(4)]
        W = blk(m, u, 'paintZ', [box8(19.2, .4, 3.6, 3.8, 4, 4, 1.4, 72), box8(18.8, .4, 4.2, 4.2, 4.8, 4.8, 1.6, 79), box8(18.4, .4, 3.2, 3.2, 3.6, 3.6, 1.2, 87)]); jack(m, u, (18.6, 4.9, 85), (19.6, 4.2, 72), .9)
        # gauntlet
        eye(m, f, (19.6, .8, 70), X, 3.2, 8, S); disc(m, f, (23.6, .8, 70), X, 2.8); c = 20.4
        J = blk(m, f, K, [box8(c, .1, 5.6, 6.6, 6.6, 6.6, 2, 49.6), box8(c, .1, 6.4, 7.8, 7.6, 7.6, 2.4, 52.6), box8(c, .1, 6, 8.6, 7.8, 8.2, 2.4, 62), box8(c, .1, 4, 5.4, 5, 5.4, 1.8, 69.4)], .5); m._obb(f, (21, 0, 59), (6.8, 7, 9), I3)
        for i in range(8): inl(m, f, T, J, 1, i, 0, 1, .02, .16, .45)
        side(m, f, T, [(-5.4, 55), (.4, 53), (6, 55), (5, 64), (.4, 72), (-4.4, 64)], [(c + 7, 1), (c + 9.4, 1), (c + 10, .92)], .2); side(m, f, R, [(-3.8, 56.4), (.4, 55), (4.4, 56.4), (3.6, 63.6), (.4, 69), (-3, 63.6)], [(c + 9.6, 1), (c + 10.8, .82)], .2); inl(m, f, F, J, 1, 4, .2, .8, .3, .9, .1); [inl(m, f, S, J, 1, 4, .24, .76, .36 + k * .18, .46 + k * .18, .5) for k in range(3)]
        fin(m, f, K, [(c + 5, 8, 52), (c + 6, 11, 62), (c + 7, 17, 74), (c + 6, 26, 84)], 8, 2.2, X, T)
        # hand: a black claw. every bone lapped, every finger ends in a talon
        eye(m, h, (20.4, 0, 49), Y, 2.3, 5.6, GM); m.cyl(h, C, (20.4, 0, 49.4), (20.6, 0, 47), 1.6, seg=16, bv=.1); m.rings(h, GM, [[V3((x, y, z)) for x, y in ((21 - a, -b), (21 + a, -b), (21 + a, b), (21 - a, b))] for z, a, b in ((41.6, 1.25, 4.2), (44, 1.5, 4.6), (47.4, 1.3, 3.8))], bv=.3); m._obb(h, (20, 0, 43.6), (3.4, 4.4, 4.4), I3); o = (18, 0, 45)
        for i, (z0, z1) in enumerate(((45.2, 49), (42.6, 46.6))): A = patch([[(22 + i * .3, -5.2, z0 + .6), (23.6 + i * .3, -2.6, z0), (24 + i * .3, 0, z0 - .5), (23.6 + i * .3, 2.6, z0), (22 + i * .3, 5.2, z0 + .6)], [(21.8, -4.6, z1), (23.2, -2.4, z1), (23.5, 0, z1), (23.2, 2.4, z1), (21.8, 4.6, z1)]]); sheet(m, h, K, A, 8, 3, .6, .1, o); hem(m, h, A, 8, o, 'v', .45, .3, .6)
        for i in range(4):
            y = -3.45 + i * 2.28; w = 1.9 if i < 3 else 1.65; r = (1, 1.05, 1.01, .9)[i]; o = V3((19.1, y, 43.4)); q = [o + V3((a * r, 0, b * r)) for a, b in ((3.1, -1.4), (2, -4), (-1.5, -4.2), (-3.2, -1.2))]
            for j in range(3):
                d = (q[j + 1] - q[j]).normalized(); link(m, h, GM, q[j] + d * .2, q[j + 1] - d * .1, w * .8, 1.45, k=.9); n = Y.cross(d).normalized(); n = n if n.dot(q[j] - o) > 0 else -n; a, b = q[j] - d * .3 + n * .7, q[j + 1] + d * .25 + n * .62; mid = (a + b) / 2 + n * .5; W = lambda c, g, t: [c - Y * w * .6 * g - n * .9, c - Y * w * .6 * g + n * t * .5, c - Y * w * .36 * g + n * t, c + Y * w * .36 * g + n * t, c + Y * w * .6 * g + n * t * .5, c + Y * w * .6 * g - n * .9]; blk(m, h, K, [W(a + d * .12, .94, .35), W(mid - n * .4, 1, .75), W(b - d * .12, .9, .3)], .12)
            d = (q[3] - q[2]).normalized(); fin(m, h, S, [q[3] - d * .6, q[3] + d * .9 + V3((.5, 0, 0)), q[3] + d * 1.9 + V3((1.7, 0, 0))], 1.3, 1.1, Y)
        t = [V3(v) for v in ((20.6, -4.8, 46.6), (18.2, -5.9, 45.6), (16.4, -5.1, 43.4), (16.6, -3.3, 41.6))]
        for j in range(3): d = (t[j + 1] - t[j]).normalized(); ax = V3((.3, -.5, 1)).cross(d).cross(d).normalized(); link(m, h, GM, t[j], t[j + 1], 1.7, 1.6, ax, .88); link(m, h, K, t[j] + d * .3 + V3((-.35, -.75, .1)), t[j + 1] - d * .2 + V3((-.35, -.65, .1)), 1.8, .6, ax, .85, .16); m.ball(h, S, t[j], 1.05, 2)
    # ------------------------------------------------ head: a silver mask, two eyes cut narrow, and the crown
    def head(m):
        [m.cyl(H, (GM, S)[i % 2], (0, .3, 96.6 + i * .9), (0, .2, 97.4 + i * .9), 2.5, seg=18, bv=.1) for i in range(4)]
        m.hull(H, F, [(98.6, [(0, -4.4), (2.4, -3.2), (3, 1.4), (1.8, 3.4)]), (106, [(0, -5.2), (2.6, -4), (3.6, 1.4), (2, 4.4)])], bv=.2, col=((0, 0, 104), (4, 5, 6)))
        # helmet: a flat brow that comes down in the middle, cut back over the temples
        m.hull(H, K, [(105, [(0, -7, -.7), (2.6, -5.8, .1), (4.5, -2.4, .9), (4.7, 2.8, -1.4), (2.8, 5.8, -3.6), (0, 6.4, -4)]), (108.4, [(0, -7), (2.4, -6), (4.5, -2.2), (4.7, 2.8), (2.8, 5.8), (0, 6.4)]), (111.4, [(0, -4.6), (1.8, -4), (3.2, -1), (3.2, 2), (1.9, 4), (0, 4.4)])], bv=.35)
        K2 = blk(m, H, K, [[(-1.1, -5, 111), (1.1, -5, 111), (1.3, 5.6, 109), (-1.3, 5.6, 109)], [(-.5, -4, 113.6), (.5, -4, 113.6), (.6, 6.6, 111.6), (-.6, 6.6, 111.6)]], .2)
        # mask
        M = blk(m, H, 'paintZ', [[(-1.3, -5.4, 97), (0, -6.4, 96.6), (1.3, -5.4, 97), (2, -3.2, 97.6), (-2, -3.2, 97.6)], [(-2.4, -5.9, 100.4), (0, -7.6, 100), (2.4, -5.9, 100.4), (3.7, -2.8, 101), (-3.7, -2.8, 101)], [(-2.3, -5.4, 103.3), (0, -6.5, 102.6), (2.3, -5.4, 103.3), (3.8, -2.6, 104), (-3.8, -2.6, 104)]], .16)
        for i in (0, 1): [inl(m, H, F, M, 0, i, .22 + (i == 0) * .1, .68 + (i == 0) * .1, .3 + k * .26, .4 + k * .26, .06, .1) for k in range(2)]
        blk(m, H, R, [[(-.9, -6, 95.4), (0, -7, 95), (.9, -6, 95.4), (.9, -4, 95.8), (-.9, -4, 95.8)], [(-1.4, -6.4, 98), (0, -7.7, 97.8), (1.4, -6.4, 98), (1.4, -4, 98), (-1.4, -4, 98)]], .14)
        def half():
            blk(m, H, 'glow', [[(.55, -6.7, 102.9), (2, -5.95, 103.5), (3.9, -3.6, 105.1), (3.9, -2.6, 105.1), (2, -4.8, 103.5), (.55, -5.6, 102.9)], [(.55, -6.75, 103.3), (2, -6, 104.2), (4, -3.6, 105.7), (4, -2.6, 105.7), (2, -4.8, 104.2), (.55, -5.6, 103.3)]], .05)
            C = blk(m, H, K, [[(2.4, -4.6, 96.6), (3.4, -1.6, 96.6), (3.4, 2.6, 98), (2.4, 2.6, 98), (2, -2, 96.6)], [(3.6, -5, 100.6), (4.8, -1.4, 101), (4.8, 3, 101), (3.6, 3, 101), (3, -2.6, 100.8)], [(4, -3.4, 104.6), (5, -1, 105), (5, 3, 105), (4, 3, 105), (3.6, -2, 104.8)]], .18); inl(m, H, T, C, 0, 0, .1, .9, .2, .9, .2)
            m.cyl(H, T, (4.6, .8, 105), (6.6, .8, 105), 2.2, 1.9, 8, bv=.2); m.cyl(H, R, (6.5, .8, 105), (7, .8, 105), 1.3, seg=8, bv=.1); fin(m, H, K, [(5.8, 1.6, 105), (7, 3, 110), (7, 6.4, 116)], 3.4, 1.1, X, T)
            # the crown: a wide V over a steeper one
            fin(m, H, T, [(.5, -7.6, 106.6), (5.4, -7.6, 110), (11, -5.6, 115.4), (17, -1.6, 123.6)], 3.8, 1.5, (0, -1, .2)); fin(m, H, T, [(.9, -6.4, 109), (3.8, -5.6, 114), (6.6, -3.4, 120), (8.2, 0, 128)], 2.7, 1.2, (0, -1, .2))
        pair(m, half); e = lambda k, y: [(0, y, 105 - .6 * k), (1.6 * k, y + .3, 107), (1 * k, y + .5, 110), (0, y, 111 + k), (-1 * k, y + .5, 110), (-1.6 * k, y + .3, 107)]; blk(m, H, T, [e(1.15, -6), e(1.15, -8.4), e(.9, -9)], .15); blk(m, H, R, [e(.75, -8.6), e(.7, -9.3), e(.4, -9.8)], .1)
    def king_body(m): pair(m, lambda: (leg(m), arm(m))); hips(m); body(m); head(m)

    # ------------------------------------------------ what he carries: the wheel of beaten kings' swords, the cloak, the great sword
    def x_king(m, A0, B0, T0):
        c = V3((0, 13.4, 100)); m.cyl(Q, GM, (0, 7, 92), (0, 13.6, 92), 4.6, 3.6, 24, bv=.3); disc(m, Q, (0, 13.4, 92), Y, 4.2); [m.sweep(Q, GM, [V3((x * 3, 12.4, 93)), V3((x * 15, 12.6, 100)), V3((x * 21, 12.6, 106))], Y, [2.8, 2, 1.4], 1.5) for x in (-1, 1)]
        for i in range(8):
            a0 = i * 45 + 22.5; m.arc(Q, K, c, 29, a0 + 3.4, a0 + 41.6, 4.2, 2.4, X, Z, 5); m.arc(Q, T, c, 31.2, a0 + 3, a0 + 42, .7, 3, X, Z, 5); m.arc(Q, T, c, 26.7, a0 + 3, a0 + 42, .6, 2.9, X, Z, 5); m.arc(Q, R, c, 29, a0 + 9, a0 + 36, 1.5, 2.8, X, Z, 5)
            a = rad(i * 45); d = V3((cos(a), 0, sin(a))); t = V3((-d.z, 0, d.x)); L = 30 if i % 2 == 0 else 24; w = 7 if i % 2 == 0 else 5.8
            fin(m, Q, S, [c + d * 31, c + d * (31 + L * .5), c + d * (31 + L)], w, 2, Y, E); fin(m, Q, T, [c + d * 31.4 - t * .4, c + d * 32.4 + t * 3.4, c + d * 35.6 + t * 5.6], 2, 1.6, Y); fin(m, Q, T, [c + d * 31.4 + t * .4, c + d * 32.4 - t * 3.4, c + d * 35.6 - t * 5.6], 2, 1.6, Y); m.cyl(Q, RB, c + d * 24.9, c + d * 30, .85, seg=8, bv=0); m.cyl(Q, T, c + d * 24.7, c + d * 25.8, 1.3, seg=6, bv=.12); m.ball(Q, 'glow', c + d * 29 - Y * 1.5, 1, 1); m.ball(Q, 'glow', c + d * 29 + Y * 1.5, 1, 1)
        def boost():
            m.box(Q, GM, (9, 9, 91), (5, 5, 8), bv=.8); A = patch([[(5.6, 11, 84.6), (9.4, 13, 83.8), (13.4, 10.6, 84.6)], [(5.4, 12.4, 90), (9.4, 14.6, 90), (14, 11.4, 90)], [(6.4, 10.6, 96), (9.4, 12, 97), (12.4, 9.6, 96)]]); sheet(m, Q, K, A, 6, 5, .8, 0, (9, 5, 88)); hem(m, Q, A, 6, (9, 5, 88), 'v', .6, .4, .8); m.nozzle(Q, (9.4, 10.4, 84), (.16, .35, -1), 2.7, 5)
        pair(m, boost)
        # cloak: hung from two clasps under the wheel, folds deepen towards a torn hem
        def cloak(u, v):
            s = 2 * u - 1; w = 11 + 11 * v ** .8; k = v ** .7; fold = sin(s * 13 + v * 1.2) * .62 + sin(s * 23 + 1.3) * .28; torn = 5.4 * max(0, v - .7) / .3 * (.5 + .5 * sin(u * 47) * sin(u * 19 + 1)); return V3((s * w + fold * k * .8, 10.6 + 11 * v ** .8 + fold * 1.9 * k - abs(s) ** 2.4 * 7 * (1 - .4 * v), 94 - 90 * v - abs(s) ** 2 * 3 * (1 - v) + torn))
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
