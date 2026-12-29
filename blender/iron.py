"""Prize-fighter chassis: a working skeleton first (spine, trunnions, rams, hoses), then thick cast shells bolted on over it with gaps you can see through.
Shoulders and gauntlets carry the weight, the head sits low between them, the boots are blocks. Drawn for the left side and mirrored."""
import math
from mathutils import noise
def setup(G):
    V3, X, Y, Z, bmesh, Matrix, Euler, Hero, sym, pair = (G[k] for k in ('V3', 'X', 'Y', 'Z', 'bmesh', 'Matrix', 'Euler', 'Hero', 'sym', 'pair')); sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
    S, F, C, RB = 'cast', 'frame', 'chrome', 'rubber'
    def smooth(L, n):
        R = []
        for i in range(len(L) - 1):
            a, b, c, d = L[max(i - 1, 0)], L[i], L[i + 1], L[min(i + 2, len(L) - 1)]
            for j in range(n): t = j / n; R.append(tuple((q * 2 + (r - p) * t + (p * 2 - q * 5 + r * 4 - s) * t * t + (q * 3 - p - r * 3 + s) * t ** 3) / 2 for p, q, r, s in zip(a, b, c, d)))
        return R + [L[-1]]
    def wrap(m, p, mt, secs, a0, a1, th=.9, n=3, da=11, o=(0, 0, 0), r=(0, 0, 0), top=0, bot=0, rim=.42, bolts=(), hard=False, cuts=(), box=1.7):
        """cast shell round a limb. secs (z, cx, cy, rx, ry, squareness) from bottom to top, a0..a1 degrees (0 = outside, -90 = front).
        top / bot: how far the middle of that edge runs out (a shaped edge). rim: width of the chamfer. bolts: (angle 0..1, height 0..1)"""
        R = Euler([rad(q) for q in r]).to_matrix(); O = V3(o); secs = [(*q[:5], q[5] * box) for q in secs]; K = secs if hard else smooth(secs, n); A = max(4, round(abs(a1 - a0) / da)); lerp = lambda a, b, t: a + (b - a) * t
        zs = [q[0] for q in K]; H = abs(zs[-1] - zs[0]); W = max(q[3] + q[4] for q in K) / 2 * rad(abs(a1 - a0)); e, f = min(.2, rim / W), min(.2, rim / H)
        us = sorted({0, e, 1 - e, 1} | {i / A for i in range(1, A) if e * 1.5 < i / A < 1 - e * 1.5}); vs = sorted({0, f, 1 - f, 1} | {i / (len(K) - 1) for i in range(1, len(K) - 1) if f * 1.5 < i / (len(K) - 1) < 1 - f * 1.5})
        us = sorted({u for u in us if all(abs(u - c) > e * .9 for k, c in cuts if k == 'u')} | {c + q * e * .45 for k, c in cuts if k == 'u' for q in (-1, 0, 1)}); vs = sorted({v for v in vs if all(abs(v - c) > f * .9 for k, c in cuts if k == 'v')} | {c + q * f * .45 for k, c in cuts if k == 'v' for q in (-1, 0, 1)}); CU, CV = {c for k, c in cuts if k == 'u'}, {c for k, c in cuts if k == 'v'}
        def dent(q): return noise.noise(q * .16) * .34 + noise.noise(q * .5 + V3((7, 3, 1))) * .1 if mt.startswith('paint') else 0
        def at(u, v, h):
            q = v * (len(K) - 1); i = min(int(q), len(K) - 2); t = q - i; z, cx, cy, rx, ry, sq = (lerp(a, b, t) for a, b in zip(K[i], K[i + 1])); a = rad(lerp(a0, a1, u)); ca, sa = cos(a), sin(a); k = (abs(ca) ** sq + abs(sa) ** sq) ** (-1 / sq); w = 1 - (2 * u - 1) ** 2
            return O + R @ V3((cx + (rx + h) * ca * k, cy + (ry + h) * sa * k, z + w * (top * max(0, v * 2 - 1) - bot * max(0, 1 - v * 2))))
        bm = bmesh.new(); lay = bm.verts.layers.float.new('w'); nu, nv = len(us), len(vs); V = {}
        for i, u in enumerate(us):
            for j, v in enumerate(vs):
                ed = i in (0, nu - 1) or j in (0, nv - 1); cut = u in CU or v in CV; q = V[i, j, 0] = bm.verts.new(at(u, v, th - (rim * .55 if ed else 0) - (.34 if cut and not ed else 0) + (0 if ed else dent(at(u, v, th))))); q[lay] = 1 if ed else (.62 if i in (1, nu - 2) or j in (1, nv - 2) else .45 if cut else 0); q = V[i, j, 1] = bm.verts.new(at(u, v, 0)); q[lay] = 0
        for k in (0, 1):
            for i in range(nu - 1):
                for j in range(nv - 1): q = [V[i, j, k], V[i + 1, j, k], V[i + 1, j + 1, k], V[i, j + 1, k]]; bm.faces.new(q if k == 0 else q[::-1])
        loop = [(i, 0) for i in range(nu)] + [(nu - 1, j) for j in range(1, nv)] + [(i, nv - 1) for i in range(nu - 2, -1, -1)] + [(0, j) for j in range(nv - 2, 0, -1)]
        for a, b in zip(loop, loop[1:] + loop[:1]): bm.faces.new((V[(*b, 0)], V[(*a, 0)], V[(*a, 1)], V[(*b, 1)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); s = m._add(p, mt, bm, Matrix())
        for u, v in bolts: q = at(u, v, th); d = (at(u, v, th + 1) - q).normalized(); m.cyl(p, S, q - d * .1, q + d * .16, .62, .56, 12, bv=0); m.cyl(p, 'gunm', q + d * .1, q + d * .42, .36, .32, 6, bv=0)
        return at
    def stencil(m, p, mt, at, txt, u0, u1, v0, v1, h):
        """painted number that follows the shell"""
        n = len(txt); w = 1 / (n + (n - 1) * .3); t = .24; bm = bmesh.new(); sg = 'abged fgbc'; SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg'}
        if m.flip: u0, u1 = u1, u0
        for i, c in enumerate(txt):
            x0 = i * w * 1.3; y = t * .5
            for k in SEG[c]:
                a, b, d, e = {'a': (0, 1 - y, 1, 1), 'g': (0, .5 - y / 2, 1, .5 + y / 2), 'd': (0, 0, 1, y), 'f': (0, .5, t, 1), 'b': (1 - t, .5, 1, 1), 'e': (0, 0, t, .5), 'c': (1 - t, 0, 1, .5)}[k]
                for r in range(3): q0, q1 = a + (d - a) * r / 3, a + (d - a) * (r + 1) / 3; bm.faces.new([bm.verts.new(at(u0 + (u1 - u0) * (x0 + q * w), v0 + (v1 - v0) * z, h)) for q, z in ((q0, b), (q1, b), (q1, e), (q0, e))])
        bm.normal_update(); c0 = at((u0 + u1) / 2, (v0 + v1) / 2, h); out = at((u0 + u1) / 2, (v0 + v1) / 2, h + 1) - c0
        for f in bm.faces:
            if f.normal.dot(out) < 0: f.normal_flip()
        lay = bm.verts.layers.float.new('w')
        for v in bm.verts: v[lay] = .5
        m._add(p, mt, bm, Matrix())
    def eye(m, p, c, ax, r, w, mt=S):
        """bearing: outer race, dark seal, polished pin with a hexagon"""
        c, ax = V3(c), V3(ax).normalized(); m.cyl(p, mt, c - ax * w / 2, c + ax * w / 2, r, seg=24, bv=.22)
        for e in (-1, 1): f = c + ax * e * w / 2; m.cyl(p, F, f - ax * e * .1, f + ax * e * .12, r * .74, seg=24, bv=0); m.cyl(p, C, f, f + ax * e * .4, r * .52, r * .46, 20, bv=0); m.cyl(p, 'gunm', f + ax * e * .3, f + ax * e * .75, r * .27, seg=6, bv=0)
    def jack(m, p, a, b, r, k=.55):
        """ram with a clevis pin, banded barrel and a feed line"""
        a, b = V3(a), V3(b); e = (b - a).normalized(); L = (b - a).length; q = e.cross(X if abs(e.x) < .8 else Y).normalized(); m.ram(p, a, b, r, k)
        for t in (.12, .3): m.cyl(p, S, a + e * L * t, a + e * (L * t + r * .5), r * 1.16, seg=14, bv=0)
        m.tube(p, RB, [a + e * L * .1 + q * r * 1.1, a + e * L * .2 + q * r * 2, a + e * L * k * .9 + q * r * 1.15], r * .26, 6, 4); eye(m, p, a, q, r * 1.05, r * 2)

    def leg(m, A, B):
        t, s, f = 'thighL', 'shinL', 'footL'
        # thigh: box beam, two rams, a slab in front and one outside
        eye(m, t, (6.5, 0, 58), X, 4.3, 7.6); m.shell(t, 'gunm', [(38, 7.6, .2, 2.1, 2.5, .7), (46, 7, .1, 2.6, 3, .8), (55, 6.6, 0, 2.4, 2.8, .8)], bv=.2, col=True)
        jack(m, t, (4.1, 3.4, 55), (5.6, 3.9, 38.6), 1.05); jack(m, t, (9.7, 2.6, 54.6), (10.3, 3.2, 38.8), 1.0); m.tube(t, RB, [(3.6, -1.6, 56), (3, -2.6, 48), (4.9, -1.6, 40)], .5, 8, 6, ribs=.8)
        wrap(m, t, A, [(40.6, 7.4, -.2, 4.5, 4.9, 3), (46, 7.2, -.3, 5.4, 5.8, 3.2), (52, 6.9, -.2, 5.4, 5.8, 3.2), (56.4, 6.6, 0, 4.6, 5, 3)], -150, -38, 1.1, bot=1.6, cuts=(('v', .3), ('u', .72)), bolts=((.12, .16), (.88, .16), (.12, .86), (.88, .86)))
        wrap(m, t, B, [(41.6, 7.4, 0, 4.7, 4.6, 3), (47, 7.2, 0, 5.6, 5.4, 3.2), (54.4, 6.8, 0, 5.4, 5.2, 3)], -30, 46, .9, top=1.4, bolts=((.5, .1), (.5, .9)))
        m._obb(t, (7, 0, 48), (5, 5, 8), Matrix.Identity(3))
        # knee: open hinge under a cast cap
        eye(m, s, (7.7, -.2, 36), X, 3.5, 8.6); m.box(s, 'gunm', (7.7, .4, 32.4), (6.4, 4.6, 4), bv=.3)
        wrap(m, s, S, [(31.6, 7.7, 0, 3.6, 4.6, 2.6), (34, 7.7, -.2, 4.3, 5.6, 2.6), (37.6, 7.7, -.2, 4.3, 5.6, 2.6), (40.4, 7.7, .4, 3.4, 4.2, 2.6)], -142, -38, 1.2, bolts=((.5, .2), (.16, .5), (.84, .5)))
        # shin: a boot that widens to the ankle, split in three shells over a frame, calf ram in the open back
        m.shell(s, 'gunm', [(10, 7.8, .6, 3, 3, .8), (18, 7.8, .3, 2.8, 2.8, .8), (31, 7.7, .2, 2.4, 2.6, .8)], bv=.2, col=True)
        G1 = [(11, 7.8, .2, 5.3, 5.7, 3.6), (16, 7.8, .2, 5.7, 6, 3.6), (23, 7.8, .2, 5.4, 5.6, 3.4), (30.6, 7.8, .2, 4.4, 4.9, 3)]
        wrap(m, s, A, G1, -140, -40, 1.2, top=1.8, bot=1.2, cuts=(('v', .66), ('v', .24)), bolts=((.1, .1), (.9, .1), (.1, .8), (.9, .8)))
        wrap(m, s, B, G1[:1] + [(17, 7.8, .2, 5.8, 6, 3.6), (26, 7.8, .2, 5.1, 5.4, 3.2)], -33, 52, 1, bolts=((.12, .12), (.88, .12), (.5, .9))); wrap(m, s, B, [(12, 7.8, .2, 5.2, 5.6, 3.6), (24, 7.8, .2, 5, 5.2, 3.2)], 146, 208, .9)
        jack(m, s, (9.2, 5, 29), (9.4, 4.6, 10.4), 1.15); jack(m, s, (6.2, 5, 29), (6.2, 4.6, 10.4), 1.15); m.tube(s, RB, [(3.6, 2.6, 32), (3, 4.8, 24), (4.4, 4.4, 13)], .5, 8, 6, ribs=.8)
        for z in (15, 17.2, 19.4): m.box(s, F, (13.9, -.6, z), (.8, 4.4, .9), bv=.1)
        # foot: a slab with a toe that hinges
        eye(m, f, (7.8, 1.2, 8), X, 2.7, 9.4); m.box(f, 'gunm', (7.8, .8, 5), (7.6, 9, 4.4), bv=.4, col=True)
        m.keel(f, A, [(-8.6, .9, 5.2), (-9.6, 2, 5.4), (-9.2, 4, 5.2), (-5.4, 6.6, 4.8), (-2.6, 6.9, 4.4), (-2.6, .9, 5.2)], 7.8, .35, col=True); m.keel(f, B, [(7.2, .9, 4.6), (7.6, 3, 4.4), (5.6, 6, 3.8), (3.2, 6, 3.8), (3.2, .9, 4.6)], 7.8, .35)
        m.box(f, RB, (7.8, -5.9, .55), (10.8, 7, 1.1), bv=.2); m.box(f, RB, (7.8, 4.6, .55), (9.6, 6, 1.1), bv=.2); [m.box(f, F, (7.8, -9.9, z), (6.2, .5, .6), bv=.08) for z in (2.2, 3.4)]; m.bolt(f, [(3.4, -7.2, 5.7), (12.2, -7.2, 5.7)], (0, -.5, 1), .5, S)
        for x in (3, 12.6): jack(m, f, (x, 4.6, 4), (x, .4, 9.4), .6)

    def arm(m, A, B):
        u, f, h = 'uarmL', 'farmL', 'handL'
        # upper arm: nearly bare. a tube, three rams and hoses, one short sleeve
        eye(m, u, (17, .4, 91), X, 4.4, 7.4); m.cyl(u, 'gunm', (17.4, .4, 88), (19.4, .7, 72), 2.5, 2.2, 20, bv=.2, col=True)
        for z in (76, 78.4): m.cyl(u, S, (18.9, .6, z), (18.8, .6, z + 1), 2.95, seg=20, bv=.15)
        jack(m, u, (16.4, -3.6, 87), (18.6, -3.4, 71.6), 1.15); jack(m, u, (18, 4.3, 87), (19.8, 4.2, 71.6), 1.15); m.tube(u, RB, [(20.6, -1, 86), (22.6, -.6, 80), (21.8, -.4, 73.4)], .6, 8, 6, ribs=.9); m.tube(u, 'hosered', [(20.4, 1.4, 86), (22, 1.6, 79), (21.6, 1.6, 73.4)], .42, 8, 6)
        wrap(m, u, B, [(78.8, 18.6, .6, 4.5, 4.8, 2.6), (83, 18.2, .5, 5, 5.3, 2.6), (87, 17.8, .4, 4.8, 5.2, 2.6)], -58, 62, .9, bot=1.8, bolts=((.12, .4), (.88, .4)))
        # shoulder: a cast bowl with a rolled rim, a second plate riding over it
        P = [(86.2, 18.4, .4, 7.2, 7.4, 2.8), (90, 18.4, .4, 8.3, 8.4, 2.7), (95, 18, .4, 8, 8.1, 2.5), (99.4, 17.2, .4, 5.4, 5.6, 2.3), (101, 16.6, .4, 2.2, 2.4, 2)]
        wrap(m, u, A, P, -128, 128, 1.3, da=12, bot=2.2, cuts=(('v', .62), ('u', .26), ('u', .74)), bolts=((.08, .1), (.3, .1), (.7, .1), (.92, .1))); m.cyl(u, S, (16.8, .4, 100.2), (16.8, .4, 102.5), 2.8, 2.5, 24, bv=.25); m.cyl(u, 'gunm', (16.8, .4, 102.3), (16.8, .4, 103), 1.3, seg=6, bv=.1)
        SH = wrap(m, u, B, [(87.6, 18.4, .4, 9.2, 9.2, 2.7), (91.4, 18.4, .4, 9.8, 9.8, 2.7), (95.4, 18, .4, 9.3, 9.4, 2.5)], -46, 46, 1, bot=1.4, bolts=((.1, .5), (.9, .5))); stencil(m, u, 'paintK', SH, '01', .27, .73, .2, .8, 1.09); m._obb(u, (18.4, .4, 93), (7, 7, 7), Matrix.Identity(3))
        # elbow, then the gauntlet: the widest thing on the arm, open underneath so the machinery shows
        eye(m, f, (19.6, .8, 70), X, 3.1, 8.2); m.cyl(f, 'gunm', (19.6, .7, 69), (20, .1, 50), 2.5, 2.7, 20, bv=.2, col=True)
        Q = [(50.6, 20, 0, 5.9, 6.3, 3.4), (54.6, 20, .1, 6.7, 7.1, 3.4), (61, 19.9, .4, 6.2, 6.6, 3.2), (67.4, 19.7, .7, 4.7, 5.1, 2.8)]
        wrap(m, f, A, Q, -128, 8, 1.25, top=2.2, cuts=(('v', .3), ('u', .6)), bolts=((.08, .1), (.92, .1), (.08, .82), (.92, .82))); wrap(m, f, B, Q[:3] + [(65.6, 19.7, .6, 5.2, 5.6, 3)], 15, 118, 1.1, top=1.4, bolts=((.12, .12), (.88, .12), (.5, .88)))
        wrap(m, f, S, [(48.6, 20, 0, 5.4, 5.8, 3.4), (50.4, 20, 0, 5.6, 6, 3.4)], -170, 170, 1.7, da=14, hard=True)
        for y in (-3.4, 0, 3.2): jack(m, f, (14.4, y + .3, 65.4), (14.9, y, 50.6), .82)
        for i in range(4): m.box(f, F, (27.4 - i * .12, -.6, 55.4 + i * 2.1), (.8, 4.6, 1.0), bv=.12)
        m.lamp(f, [(26, -5.4, 55), (25, -5.2, 62)], (.8, -.6, 0), .5, .4)
        # fist: palm block, four stacked fingers with real knuckles, a steel bar across them
        c = V3((19.1, -.9, 43.4)); eye(m, h, (20, 0, 49), Y, 2.6, 7); m.box(h, 'gunm', c + V3((1.6, .4, .8)), (6, 9, 8), bv=.6, col=True); m.box(h, B, c + V3((4.9, .3, 1.4)), (1.6, 9.6, 7.6), bv=.45)
        for i in range(4):
            y = -3.75 + i * 2.5; m.box(h, S, c + V3((3.4, y, -4)), (5.4, 2.2, 3.4), bv=.45); m.box(h, 'gunm', c + V3((-1.4, y, -4.6)), (5, 2.05, 2.8), bv=.4); m.box(h, S, c + V3((-4.4, y, -1.8)), (2.6, 2.1, 4.8), bv=.4); m.cyl(h, C, c + V3((.9, y - .9, -5.2)), c + V3((.9, y + .9, -5.2)), .9, seg=12, bv=0)
        m.box(h, A, c + V3((3.4, 0, -6.1)), (4.6, 10.2, 1.2), bv=.35); m.box(h, S, c + V3((-1.6, -5.6, .4)), (6.4, 2.4, 3), bv=.5); m.bolt(h, [c + V3((5.7, y, 3.6)) for y in (-3.2, 3.6)], X, .5, S)

    def body(m, A, B, L='glow'):
        T, P = 'torso', 'pelvis'
        # pelvis: a cast yoke between two hip bearings
        m.shell(P, 'gunm', [(56, 0, .4, 3.2, 3.6, .9), (60, 0, .4, 5.4, 4.4, 1), (64.6, 0, .4, 6.2, 4.6, 1)], bv=.3, col=True); m.cyl(P, S, (-8.4, .2, 59.6), (8.4, .2, 59.6), 2.6, seg=24, bv=.2)
        wrap(m, P, A, [(54.6, 0, 0, 3.2, 5.6, 2.8), (59, 0, 0, 4.6, 6.4, 3), (63.6, 0, 0, 6.4, 6.4, 3.2)], -136, -44, 1.2, bolts=((.12, .88), (.88, .88), (.5, .2)))
        pair(m, lambda: (wrap(m, P, B, [(57.8, 3.6, .2, 9, 6.6, 3.2), (61.4, 3.4, .2, 8, 6.4, 3.2), (65, 3, .2, 6.6, 6, 3.2)], -40, 40, 1, bot=1.6, bolts=((.12, .8), (.88, .8))), wrap(m, P, B, [(57, 1.2, 0, 6.6, 6, 3), (64, 1.2, 0, 6.2, 5.8, 3)], 48, 84, 1)))
        m.cyl(P, F, (0, .4, 64), (0, .4, 66.6), 6, seg=28, bv=.2); m.cyl(P, S, (0, .4, 65), (0, .4, 65.8), 6.3, seg=32, bv=.1)
        # waist: a column of discs, four rams, hoses. nothing in front of it
        for i in range(5): z = 67 + i * 2; m.cyl(T, S if i % 2 == 0 else F, (0, .8, z), (0, .8, z + 1.7), 3.7 if i % 2 == 0 else 3.1, seg=24, bv=.2)
        pair(m, lambda: (jack(m, T, (4.7, -3, 66.8), (6.4, -3.6, 79), 1.05), jack(m, T, (5.2, 3.8, 66.8), (6.6, 4.4, 79), 1.05), m.tube(T, RB, [(2, -3.4, 66.6), (3, -4.6, 71), (2.2, -4, 77)], .62, 8, 6, ribs=.9), m.tube(T, 'hosered', [(3.4, -3.2, 66.6), (4.4, -4.6, 71), (3.8, -4.2, 77)], .4, 8, 6)))
        wrap(m, T, B, [(67.4, 0, .4, 4.6, 5.6, 2.8), (71, 0, .4, 5, 6.1, 2.8), (74.4, 0, .4, 5.6, 6.6, 2.8)], -124, -56, .9, bot=.8, bolts=((.12, .5), (.88, .5)))
        # rib cage: dark box with crossbars, trunnions for the arms, the engine sunk in the middle
        m.shell(T, 'gunm', [(76, 0, .6, 6.6, 4.8, 1.2), (81, 0, .6, 9.4, 6, 1.6), (90, 0, .8, 12, 6.6, 2), (95.4, 0, 1, 9.6, 5.6, 2)], bv=.35, col=True); m.cyl(T, S, (-14.6, .4, 91), (14.6, .4, 91), 3.7, seg=28, bv=.25)
        c = V3((0, -6.4, 86.4)); m.cyl(T, F, c + Y * 1.8, c - Y * .6, 3.9, seg=32, bv=.2); m.arc(T, S, c - Y * .8, 3.5, 0, 360, .9, 1.2, X, Z, 40); m.cyl(T, L, c - Y * .4, c - Y * .75, 2.5, seg=28, bv=0); m.cyl(T, S, c - Y * .4, c - Y * 1.5, 1, .8, 16, bv=.1)
        for i in range(6): a = rad(i * 60 + 30); d = V3((cos(a), 0, sin(a))); m.sweep(T, S, [c + d * .8 - Y * 1.1, c + d * 3.3 - Y * 1.1], Y, [.62, .42], .7)
        # breast: two cast halves with a wide joint, a lower rib band, flanks
        K = [(80.6, 0, .4, 10.4, 7.6, 3), (84, 0, .4, 12, 8.6, 3), (89, 0, .5, 13.4, 9.2, 3), (93.6, 0, .8, 12.8, 8.4, 2.8), (96.6, 0, 1.2, 10.4, 6.6, 2.6)]
        def half():
            wrap(m, T, A, K, -66, -14, 1.6, top=.6, bot=1.6, rim=.55, cuts=(('v', .36), ('u', .7)), bolts=((.12, .12), (.1, .86), (.9, .12), (.88, .86)))
            wrap(m, T, B, [(75.4, 0, .4, 7.4, 6.4, 3), (79.4, 0, .4, 9.4, 7.2, 3)], -76, -8, 1.1, bot=.9, bolts=((.12, .5), (.88, .5)))
            wrap(m, T, B, [(77.6, 0, .4, 8.6, 6.6, 3), (83, 0, .5, 11.2, 7.8, 3), (87.4, 0, .5, 12.4, 8.4, 3)], -4, 46, 1.1, bolts=((.15, .12), (.85, .12)))
            wrap(m, T, A, [(80, 0, .6, 10, 7.8, 3), (88, 0, .6, 12.6, 8.8, 3), (95.6, 0, 1, 10.8, 7.4, 2.8)], 52, 80, 1.3, bolts=((.5, .08), (.5, .92)))
            for i in range(3): m.box(T, F, (9.4 - i * .12, -9.4 + i * .16, 86 + i * 2), (4.6, 1.4, 1), (0, 0, 34), bv=.12)
            m.tube(T, S, [(2.4, -8.6, 80), (4, -9.4, 83), (3.9, -9.6, 90), (3, -8.4, 95.4)], .62, 10, 6); m.tube(T, RB, [(4, 6, 97.6), (8.4, 5.6, 98.6), (12, 2.6, 96)], .8, 8, 6, ribs=1.1)
            # exhausts and the pack on the back
            m.cyl(T, 'gunm', (6.4, 8.6, 82), (6.8, 9.8, 99), 1.8, seg=20, bv=.15); m.cyl(T, S, (6.8, 9.8, 99), (7.1, 10.6, 104.6), 1.5, 1.7, 20, bv=.12); m.cyl(T, 'ember', (7.05, 10.55, 104.4), (7.1, 10.6, 104.7), 1.25, seg=16, bv=0); [m.cyl(T, S, (6.4 + .02 * i * 3, 8.7 + .07 * i * 3, 84 + i * 4), (6.4 + .02 * i * 3, 8.8 + .07 * i * 3, 85 + i * 4), 2.1, seg=20, bv=.1) for i in range(4)]
        pair(m, half); m.louvre(T, (0, 9.4, 87), -X, Z, 7.4, 13, 7, 'gunm', S, .9); m._obb(T, (0, 0, 86), (12, 8, 10), Matrix.Identity(3))
        wrap(m, T, S, [(95, 0, .8, 6.4, 5.8, 2.6), (98.6, 0, .8, 5.6, 5.2, 2.4)], -168, -12, 1.2, da=13, bot=.6, hard=True, bolts=((.2, .5), (.8, .5)))
        m.cyl(T, F, (0, .6, 94), (0, .6, 98), 3, seg=20, bv=.2)

    def helm(m, A, B, L='glow'):
        """a fighter's helmet: bare steel jaw behind bars, one slot for the eyes, a painted brow and a low crest"""
        H = 'head'; m.cyl(H, 'gunm', (0, .6, 96), (0, .5, 99.4), 2.5, 2.8, 20, bv=.2); pair(m, lambda: m.ram(H, (2.4, 1.8, 96), (2.9, 1.2, 100.4), .5))
        m.shell(H, 'gunm', [(98.6, 0, .2, 3, 3.6, 1), (102, 0, .1, 3.7, 4.4, 1.1), (106.4, 0, .4, 3.5, 4.2, 1.1)], bv=.25, col=True)
        W = [(98, 0, .1, 3.5, 4.2, 2.5), (100.4, 0, 0, 4.1, 4.9, 2.6), (102.6, 0, 0, 4.4, 5.1, 2.7)]
        wrap(m, H, S, W, -142, -38, .7, da=10, bot=.7, rim=.3)                             # jaw
        for i in range(5): x = -2 + i; m.box(H, F, (x, -5.62 + abs(x) * .1, 100.4), (.42, .5, 2.7), bv=.08)
        pair(m, lambda: (wrap(m, H, A, [(98.8, 0, .4, 3.8, 4.3, 2.6), (103, 0, .3, 4.5, 5, 2.7), (106.6, 0, .5, 4.3, 4.8, 2.6)], -32, 40, .8, rim=.3, bot=.8), eye(m, H, (5.2, .6, 103), X, 1.7, 1.2), m.sweep(H, L, [(.7, -5.42, 103.3), (3.5, -4.5, 104.15)], (.35, -1, 0), [.42, .62], .5), wrap(m, H, S, [(104.2, 0, .1, 4.9, 5.9, 2.6), (106, 0, .2, 4.8, 5.8, 2.6)], -88, -30, .7, da=8, bot=-1.2, rim=.25, hard=True)))
        m.box(H, 'black', (0, -4.2, 103.9), (7.4, 2, 1.7), bv=.2)                             # the slot
        wrap(m, H, A, [(105, 0, .2, 4.7, 5.6, 2.6), (107.4, 0, .4, 4.4, 5, 2.5), (109.4, 0, .8, 3, 3.6, 2.2), (110.2, 0, 1, 1.2, 1.6, 2)], -172, 172, .8, da=12, bot=0, rim=.34)
        m.keel(H, B, [(-5.9, 105.4, .8), (-5.7, 107.6, .75), (-3.4, 110.9, .7), (1, 112.2, .6), (5, 110.6, .5), (4.6, 108.6, .6), (-3, 108, .9)], 0, .2)
    def tank(m, q): A, B = q['pa'], q['pb']; pair(m, lambda: (leg(m, A, B), arm(m, A, B))); body(m, A, B); helm(m, A, B)
    G.update(tank=tank, wrap=wrap, eye=eye, jack=jack)
