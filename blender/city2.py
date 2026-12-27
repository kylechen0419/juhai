"""The drowned city of the giants: pagodas, halls, gate towers, trees, karst peaks and colossal relics.
python city2.py <outdir> city vista"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero import *
from mathutils import noise
MATS['tile'] = ((.12, .2, .24), .2, .5, None); MATS['tileg'] = ((.5, .34, .14), .2, .5, None); MATS['leaf'] = ((.1, .2, .12), 0, .9, None); MATS['plum'] = ((.9, .45, .5), 0, .9, None)
MATS.setdefault('karst', ((.3, .36, .36), 0, .95, None)); PI2 = math.pi * 2

class City(Hero):
    def grid(s, p, m, G, uv=None, close=False):
        """a sheet of points G[row][col]; uv(row, col) in texture repeats"""
        V, F, U = s.geo.setdefault((p, m), ([], [], [])); o = len(V); n = len(G[0])
        for r in G: V += [Vector(q) for q in r]
        for i in range(len(G) - 1):
            for j in range(n if close else n - 1):
                k = (j + 1) % n; q = (i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j); pts = [G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]]
                if (Vector(pts[0]) - Vector(pts[1])).length < 1e-4: q = q[1:]; c = [(i, j + 1), (i + 1, j + 1), (i + 1, j)]
                elif (Vector(pts[2]) - Vector(pts[3])).length < 1e-4: q = q[:3]; c = [(i, j), (i, j + 1), (i + 1, j + 1)]
                else: c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                F.append([o + x for x in q]); U.extend([uv(*x) if uv else (V[o + y].x / s.uv + V[o + y].y / s.uv, V[o + y].z / s.uv) for x, y in zip(c, q)])
    def roof(s, p, z, n, rx, ry, top, H, lift, cy=0, ridge=0, rot=0, mat='tile', trim='gold', rows=5, cols=8, cx=0, drop=.5):
        """swept roof over an n-gon (n=4: a hipped rectangle with half ridge length `ridge` along x). eave corners turn up by `lift`"""
        def corner(i):
            if n == 4: q = [(rx, -ry), (rx, ry), (-rx, ry), (-rx, -ry)][i % 4]; return Vector((q[0], q[1], 0)), Vector((math.copysign(ridge + (rx - ridge) * top if ridge else rx * top, q[0]), q[1] * top, 0))
            a = rot + (i - .5) / n * PI2; e = Vector((math.cos(a) * rx, math.sin(a) * ry, 0)); return e, e * top
        prof = lambda v: H * (v * .42 + .58 * v ** 2.3)
        for i in range(n):
            a0, a1 = corner(i); b0, b1 = corner(i + 1); G = []; L = (b0 - a0).length
            for r in range(rows + 1):
                v = r / rows; row = []
                for c in range(cols + 1):
                    u = c / cols; k = abs(u * 2 - 1); e = a0.lerp(b0, u); t = a1.lerp(b1, u); q = e.lerp(t, v); up = lift * k ** 3.2 * (1 - v) ** 2; out = 1 + .05 * k ** 4 * (1 - v)
                    row.append((q.x * out + cx, q.y * out + cy, z + prof(v) + up))
                G.append(row)
            rep = max(1, round(L / 6)); sl = (Vector(G[-1][cols // 2]) - Vector(G[0][cols // 2])).length
            s.grid(p, mat, G, lambda r, c, G=G, L=L, sl=sl: ((c / cols - .5) * L / 5.2 * (1 - r / rows * .0), r / rows * sl / 5.2))
            # eave board and soffit
            E = G[0]; s.grid(p, 'wood', [[(x, y, w - drop) for x, y, w in E], E]); I = [((x - cx) * .8 + cx, (y - cy) * .8 + cy, z - drop * .4) for x, y, w in E]; s.grid(p, 'wood', [I, [(x, y, w - drop) for x, y, w in E]])
            # hip ridge with its horn
            hip = [Vector(G[r][0]) + Vector((0, 0, .12)) for r in range(rows, -1, -1)]; d = (hip[-1] - hip[-2]); hip += [hip[-1] + Vector((d.x * .35, d.y * .35, lift * .55 + .3))]
            w = max(.28, rx * .035); s.tube(p, trim, hip, [w] * (len(hip) - 1) + [w * .25], 5)
        t = [Vector((c.x + cx, c.y + cy, z + H)) for c in (corner(i)[1] for i in range(n))]; bm = bmesh.new(); bm.faces.new([bm.verts.new(q) for q in t]); s._add(p, mat, bm, Matrix())
        if ridge: s.box(p, mat, (cx, cy, z + H + .3), ((ridge + (rx - ridge) * top) * 2 + .6, ry * top * 2 + .5, .9), bv=.12); [s.tube(p, trim, [(cx + x * (ridge + (rx - ridge) * top) * k, cy, z + H + h) for k, h in ((.93, .6), (1.02, 1.1), (1.05, 2), (.98, 2.8))], [.5, .5, .4, .1], 6) for x in (-1, 1)]
    def tube(s, p, m, pts, rs, seg=6):
        P = [Vector(q) for q in pts]; G = []
        for i, q in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(Vector((0, 0, 1))); u = (u if u.length > .05 else Vector((1, 0, 0))).normalized(); v = d.cross(u)
            G.append([tuple(q + (u * math.cos(-a / seg * PI2) + v * math.sin(-a / seg * PI2)) * rs[i]) for a in range(seg)])
        s.grid(p, m, G, close=True)
    def rail(s, p, pts, h=1.1, m='crimson'):
        for a, b in zip(pts, pts[1:]):
            a, b = Vector(a), Vector(b); d = b - a; n = max(1, round(d.length / 3.4)); an = math.degrees(math.atan2(d.y, d.x)); c = (a + b) / 2
            for q in (.45, 1): s.box(p, m, c + Vector((0, 0, h * q)), (d.length, .16, .14), (0, 0, an), bv=0)
            for i in range(n): q = a + d * (i / n); s.box(p, m, q + Vector((0, 0, h * .55)), (.24, .24, h * 1.1), bv=0)
    def storey(s, p, z, w, d, h, bays, lit=(), wall='ivory', cy=0):
        """timber frame, plaster panels, lattice windows; `lit` picks glowing bays"""
        s.box(p, wall, (0, cy, z + h / 2), (w - .7, d - .7, h), bv=0); k = 0
        for f in range(4):
            L, D = (w, d) if f % 2 == 0 else (d, w); n = max(2, round(bays * L / max(w, d))); R = Matrix.Rotation(math.radians(90 * f), 4, 'Z')
            q = lambda x, y, zz: tuple((R @ Vector((x, y, zz))) + Vector((0, cy, 0))); an = 90 * f
            for i in range(n): x = -L / 2 + i * L / n + .3; s.cyl(p, 'crimson', q(x, -D / 2 + .3, z), q(x, -D / 2 + .3, z + h), .42, seg=7, bv=0)
            s.box(p, 'wood', q(0, -D / 2 + .3, z + h - .35), (L, .6, .7), (0, 0, an), bv=0); s.box(p, 'wood', q(0, -D / 2 + .3, z + h * .28), (L, .3, .3), (0, 0, an), bv=0)
            for i in range(n):
                x = -L / 2 + (i + .5) * L / n; bw = L / n - 1.5; mid = i == n // 2 and n % 2; k += 1
                if mid: s.box(p, 'ink', q(x, -D / 2 + .34, z + h * .42), (bw, .2, h * .82), (0, 0, an), bv=0)
                else:
                    s.box(p, 'lamp' if k in lit else 'ink', q(x, -D / 2 + .36, z + h * .57), (bw, .16, h * .42), (0, 0, an), bv=0)
                    for j in range(1, 4): s.box(p, 'wood', q(x - bw / 2 + j * bw / 4, -D / 2 + .26, z + h * .57), (.12, .12, h * .42), (0, 0, an), bv=0)
                    s.box(p, 'wood', q(x, -D / 2 + .26, z + h * .57), (bw, .12, .12), (0, 0, an), bv=0)
            m = max(3, round(L / 2.3))     # brackets under the eave
            for i in range(m): x = -L / 2 + (i + .5) * L / m; s.box(p, 'patina', q(x, -D / 2 - .15, z + h + .25), (.55, 1.3, .5), (0, 0, an), bv=0); s.box(p, 'crimson', q(x, -D / 2 - .5, z + h + .75), (1.2, 1.9, .45), (0, 0, an), bv=0)
    def terrace(s, p, w, d, h, steps=True, rails=True):
        s.box(p, 'stone', (0, 0, h / 2 - .4), (w, d, h + .8), bv=.18, top=(.97, .97)); s.box(p, 'stone', (0, 0, h), (w + .5, d + .5, .5), bv=.1)
        if rails: a, b = w / 2 - .3, d / 2 - .3; s.rail(p, [(-a, -b, h), (-3, -b, h)], 1.3, 'stone'); s.rail(p, [(3, -b, h), (a, -b, h), (a, b, h), (-a, b, h), (-a, -b, h)], 1.3, 'stone')
        if steps:
            for i in range(5): s.box(p, 'stone', (0, -d / 2 - .5 - i * .75, h * (1 - (i + 1) / 6) / 2), (5.2, .8, h * (1 - (i + 1) / 6)), bv=0)
    def finial(s, p, z, k=1, c=(0, 0)):
        P = [(.9, 0), (1.1, .4), (.5, .8), (.9, 1.5), (.95, 2), (.4, 2.5)] + [(r, 2.7 + i * .7 + e) for i in range(5) for r, e in ((.3, 0), (.85 - i * .11, .22), (.3, .44))] + [(.45, 6.6), (.5, 7), (.12, 7.8), (.02, 9.5)]
        s.grid(p, 'gold', [[(c[0] + math.cos(a / 10 * PI2) * r * k, c[1] + math.sin(a / 10 * PI2) * r * k, z + h * k) for a in range(10)] for r, h in P], close=True)
    def blob(s, p, m, c, r, sc=(1, 1, .5), seed=0, sub=2, amp=.3):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        for v in bm.verts:
            q = v.co.normalized(); k = 1 + amp * noise.noise(q * 2.2 + Vector((seed * 7.1, seed * 3.3, 0))) + amp * .5 * noise.noise(q * 5 + Vector((seed, 0, seed))); v.co = Vector((q.x * sc[0], q.y * sc[1], (q.z if q.z > 0 else q.z * .45) * sc[2])) * k * r
        s._add(p, m, bm, Matrix.Translation(c))
    def clump(s, p, m, c, r, seed=0, n=84):
        # a shaded core, then overlapping leaves lying roughly along its surface: soft outline, light through the gaps
        R = random.Random(seed); s.blob(p, m, c, r * .74, (1, 1, .62), seed, 1, .4); bm = bmesh.new(); C = Vector(c)
        for i in range(n):
            z = R.uniform(-.45, 1); a = R.uniform(0, PI2); q = math.sqrt(max(0, 1 - z * z)); d = Vector((math.cos(a) * q, math.sin(a) * q, z)); o = C + Vector((d.x, d.y, d.z * .68)) * r * R.uniform(.74, 1.08); nr = (d + Vector((R.uniform(-.5, .5), R.uniform(-.5, .5), R.uniform(-.1, .6)))).normalized(); t = nr.cross(Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))).normalized(); b = nr.cross(t); L = r * R.uniform(.2, .34); W = L * .52
            V4 = [bm.verts.new(o + t * L), bm.verts.new(o + b * W + nr * L * .16), bm.verts.new(o - t * L), bm.verts.new(o - b * W + nr * L * .16)]; bm.faces.new(V4)
        s._add(p, m, bm, Matrix())
    def tree(s, p, H, seed, leaf, big=1):
        R = random.Random(seed); pts = [Vector((0, 0, -.6))]; d = Vector((R.uniform(-.3, .3), R.uniform(-.3, .3), 1)); n = 7
        for i in range(n): d += Vector((R.uniform(-.55, .55), R.uniform(-.55, .55), .1)); d.normalize(); pts.append(pts[-1] + d * H / n)
        s.tube(p, 'wood', pts, [H * .045 * (1 - i / (n + 1)) + .06 for i in range(n + 1)], 7); k = 0
        for i in range(3, n + 1):
            for j in range(2 if i < n else 1):
                a = R.uniform(0, PI2) if j == 0 else a + math.pi * R.uniform(.8, 1.2); L = H * R.uniform(.28, .44) * (1.25 - i / n * .75) * (i < n); e = pts[i] + Vector((math.cos(a) * L, math.sin(a) * L, L * .22)); m = pts[i].lerp(e, .5) + Vector((0, 0, L * .14)); k += 1
                if L: s.tube(p, 'wood', [pts[i], m, e], [H * .02, H * .014, H * .006], 5)
                s.clump(p, leaf, e + Vector((0, 0, H * .03)), H * R.uniform(.15, .2) * big, seed + k)

def city():
    m = City('city', 32, 9); R = m.r
    # b0  five-tier watch pagoda
    p = 'b0'; m.part(p); m.terrace(p, 18, 18, 3.2); z = 3.2
    for t in range(4): w = 12.6 - t * 1.5; h = 6.6 - t * .35; m.storey(p, z, w, w, h, 3, (2, 7) if t % 2 else (4,)); m.roof(p, z + h + .9, 4, w * .76, w * .76, .6 if t < 3 else .06, 2.4 if t < 3 else 6.5, 1.5, rows=4, cols=6); z += h + 3.1
    m.finial(p, z + 3.6, .8)
    # b1  double-eaved great hall
    p = 'b1'; m.part(p); m.terrace(p, 25, 20, 3.4); m.storey(p, 3.4, 20, 15, 8.4, 5, (2, 4, 8)); m.roof(p, 12.8, 4, 13.6, 10.8, .66, 3.4, 1.7, ridge=5, cols=8); m.storey(p, 15.6, 14.6, 9.6, 5.4, 5); m.roof(p, 21.9, 4, 11, 8.4, .05, 8, 2, ridge=6, cols=8, rows=6)
    # b2  seven-tier octagonal pagoda, the tallest thing men ever built here
    p = 'b2'; m.part(p); m.grid(p, 'stone', [[(math.cos((a - .5) / 8 * PI2) * r, math.sin((a - .5) / 8 * PI2) * r, z) for a in range(8)] for r, z in ((9.6, -1), (9.4, 2.4), (9.8, 2.4), (9.8, 3), (0.01, 3))], close=True); z = 3
    for t in range(7):
        r = 7 - t * .62; h = 5.6 - t * .28; oc = lambda q, zz: [(math.cos((a - .5) / 8 * PI2) * q, math.sin((a - .5) / 8 * PI2) * q, zz) for a in range(8)]
        m.grid(p, 'ivory', [oc(r, z), oc(r, z + h + 1)], close=True)
        for a in range(8):
            c, e = math.cos((a - .5) / 8 * PI2), math.sin((a - .5) / 8 * PI2); m.cyl(p, 'crimson', (c * r, e * r, z), (c * r, e * r, z + h), .34, seg=6, bv=0); g = a / 8 * PI2; q = r * .924; m.box(p, 'lamp' if (a * 3 + t * 5) % 11 == 0 else 'ink', (math.cos(g) * q, math.sin(g) * q, z + h * .46), (.3, r * .34, h * .62), (0, 0, math.degrees(g)), bv=0); m.box(p, 'wood', (math.cos(g) * q, math.sin(g) * q, z + h * .8), (.5, r * .7, .3), (0, 0, math.degrees(g)), bv=0)
        if t: m.rail(p, oc(r * 1.17, z - .2) + oc(r * 1.17, z - .2)[:1], .9)
        m.grid(p, 'wood', [oc(r, z + h), oc(r * 1.12, z + h + .3), oc(r * 1.3, z + h + .9)], close=True); m.roof(p, z + h + .9, 8, r * 1.52, r * 1.52, .74 if t < 6 else .04, 1.7 if t < 6 else 5.4, .95, rows=3 if t < 6 else 5, cols=4, drop=.35); z += h + 2.5
    m.finial(p, z + 2.6, 1.25)
    # b3  gate tower on a battered stone base
    p = 'b3'; m.part(p); prof = [(-12, -.8), (-3.6, -.8), (-3.6, 5.5), (-2.6, 7.8), (0, 8.8), (2.6, 7.8), (3.6, 5.5), (3.6, -.8), (12, -.8), (10.8, 13), (-10.8, 13)]; m.prism(p, 'stone', prof, (0, 0, 0), 17, 'y', bv=.15); m.box(p, 'stone', (0, 0, 13.3), (23, 18.4, .7), bv=.12)
    for i in range(7): [m.box(p, 'stone', (-10.4 + i * 3.47, y, 14.2), (2.1, .8, 1.3), bv=.06) for y in (-8.7, 8.7)]
    m.tube(p, 'gold', [(math.cos(a / 10 * math.pi) * 4, -8.6, 5.5 + math.sin(a / 10 * math.pi) * 3.8) for a in range(11)], [.3] * 11, 5); m.storey(p, 13.6, 15.5, 10.5, 6, 5, (2, 5)); m.roof(p, 20.4, 4, 11.8, 9, .04, 7.4, 2, ridge=6.4, cols=8, rows=6)
    # b4  bell tower, open to the wind
    p = 'b4'; m.part(p); m.box(p, 'stone', (0, 0, 7), (17, 17, 16), top=(.86, .86), bv=.25); m.box(p, 'stone', (0, 0, 15.2), (16, 16, .8), bv=.12); m.box(p, 'ink', (0, -7.9, 3.4), (3.6, 1, 6.8), (-4, 0, 0), bv=0)
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            if x or y: m.cyl(p, 'crimson', (x * 5.8, y * 5.8, 15.4), (x * 5.8, y * 5.8, 25), .55, seg=8, bv=0)
    a = 6.9; m.rail(p, [(-a, -a, 15.6), (a, -a, 15.6), (a, a, 15.6), (-a, a, 15.6), (-a, -a, 15.6)], 1.3); m.box(p, 'wood', (0, 0, 25.1), (13, 13, 1), bv=.05); m.roof(p, 25.6, 4, 9.6, 9.6, .62, 2.8, 1.6, rows=4, cols=6); m.storey(p, 28, 8.6, 8.6, 3.6, 3, (2,)); m.roof(p, 32.5, 4, 7.4, 7.4, .05, 6.4, 1.6, rows=5, cols=6); m.finial(p, 38.6, .7)
    m.grid(p, 'verd', [[(math.cos(a / 14 * PI2) * r, math.sin(a / 14 * PI2) * r, z) for a in range(14)] for r, z in ((2.5, 17), (2.75, 17), (2.3, 18.4), (2.05, 20.6), (1.7, 22), (.5, 22.8), (.01, 22.9))], close=True); m.cyl(p, 'ink', (0, 0, 22.6), (0, 0, 25), .22, seg=6, bv=0)
    m.part('chunk'); m.box('chunk', 'stone', (0, 0, 0), (5, 4, 4), (10, 20, 5), bv=.4); m.box('chunk', 'tile', (1, 1, 2.2), (5, 4, .7), (10, 20, 5), bv=.1); [m.cyl('chunk', 'crimson', (x, 0, 0), (x * 1.3, 1, 4.6), .3, seg=7, bv=0) for x in (-2, 1.4)]
    m.part('rubble')
    for i in range(20): m.box('rubble', 'stone', (R.gauss(0, 5.5), R.gauss(0, 4.5), R.uniform(-.3, 1.2)), (R.uniform(1.4, 4.4), R.uniform(1.4, 4), R.uniform(.8, 2.6)), [R.uniform(-28, 28) for _ in range(3)], bv=.18)
    for i in range(7): m.box('rubble', 'tile', (R.gauss(0, 5), R.gauss(0, 4), R.uniform(.6, 2)), (R.uniform(2, 5), R.uniform(2, 4), .5), [R.uniform(-32, 32) for _ in range(3)], bv=.08)
    for i in range(4): x, y, a = R.gauss(0, 4), R.gauss(0, 4), R.uniform(0, 6); m.cyl('rubble', 'crimson', (x, y, .4), (x + math.cos(a) * 7, y + math.sin(a) * 7, R.uniform(.6, 3.4)), .42, seg=7, bv=0)
    # rock: a weathered karst boulder, 1 unit tall
    m.part('rock'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts: q = v.co.normalized(); k = 1 + .32 * noise.noise(q * 1.7) + .16 * noise.noise(q * 4.2) + .07 * noise.noise(q * 9); v.co = Vector((q.x * k, q.y * k * .86, max(-.1, q.z * k * .95 + .06 * noise.noise(Vector((0, 0, q.z * 9))))))
    m._add('rock', 'rock', bm, Matrix())
    o = props_camp(m); return m
def props_camp(m):
    R = m.r; m.part('camp')
    for x, y, s in ((-5, 0, 1), (4, 3, 1.3), (0, -6, .9)): bm = bmesh.new(); v = [bm.verts.new(q) for q in ((x - 2 * s, y - 2.4 * s, 0), (x + 2 * s, y - 2.4 * s, 0), (x + 2 * s, y + 2.4 * s, 0), (x - 2 * s, y + 2.4 * s, 0), (x, y - 2.4 * s, 2.8 * s), (x, y + 2.4 * s, 2.8 * s))]; [bm.faces.new([v[i] for i in f]) for f in ((0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5))]; m._add('camp', 'cloth', bm, Matrix()); m.box('camp', 'lamp', (x + 2.4, y - 2.6, 1.3), (.35, .35, .5), bv=.05); m.cyl('camp', 'wood', (x + 2.4, y - 2.6, 0), (x + 2.4, y - 2.6, 1.1), .08, seg=6, bv=0)
    for i in range(9): m.box('camp', 'wood', (R.uniform(-9, 9), R.uniform(-9, 9), .5), (1, 1, 1), (0, 0, R.uniform(0, 90)), bv=.06)
    m.cyl('camp', 'rust', (8, -3, 0), (8, -3, 13), .2, .1, 8, bv=0); m.box('camp', 'fire', (8, -3, 13), (.4, .4, .4), bv=.05)

def vista():
    m = City('vista', 60, 5); R = m.r
    # three karst peaks, one unit = one metre, about 300 tall
    for i, (H, w, sd) in enumerate(((330, 62, 1), (250, 78, 5), (400, 54, 9))):
        p = f'k{i}'; m.part(p); N, rows, G = 44, 30, []
        for r in range(rows + 1):
            v = r / rows; row = []
            for a in range(N):
                t = a / N * PI2; d = Vector((math.cos(t), math.sin(t), 0)); bulge = (1 - v ** 3.4) ** .5 * (.86 + .3 * math.sin(v * 5 + sd)) + .5 * max(0, .14 - v) * 4; q = w * bulge; n1 = noise.noise(d * 1.5 + Vector((sd, 0, v * 2.4))); n2 = noise.noise(d * 5 + Vector((sd, 3, v * 2.2))); n3 = noise.noise(d * 11 + Vector((sd, 7, v * 7)))
                fl = 1 - abs(noise.noise(d * 7 + Vector((sd, 1, v * .8)))) * 2; led = (v * 9 + n1 * .8) % 1; q *= 1 + .34 * n1 + .16 * n2 + .1 * n3 + .1 * fl + .07 * (led if led < .8 else (1 - led) * 4); row.append((d.x * q + 14 * math.sin(v * 2.6 + sd), d.y * q + 10 * math.cos(v * 2 + sd), H * (v + .02 * n2) - 12))
            G.append(row)
        m.grid(p, 'karst', G, lambda r, c: (c / N * 9, r / rows * 4), close=True)
        for k in range(26):   # pines crowd the crown and hang on the ledges in clumps, never as single plates
            top = k < 9; r = int(rows * (R.uniform(.93, .99) if top else R.uniform(.25, .88))); a = R.randrange(N); q = Vector(G[min(r, rows)][a]); out = Vector((q.x, q.y, 0)).normalized()
            for e in range(4 if top else 3): m.blob(p, 'leaf', q + out * R.uniform(-3, 3) + Vector((R.uniform(-7, 7), R.uniform(-7, 7), R.uniform(0, 5))), R.uniform(3.6, 7), (1, 1, .95), k * 5 + e + i * 200, 1, .6)
    # a colossal gate, half its crown gone
    p = 'arch'; m.part(p)
    for x, h, w in ((-46, 118, 13), (46, 118, 13)): m.box(p, 'stone', (x, 0, h / 2 - 3), (w, 15, h + 6), bv=1.2, top=(.82, .82)); m.box(p, 'stone', (x, 0, 5), (24, 27, 14), bv=1.6, top=(.86, .86)); [m.box(p, 'gold', (x, 0, z), (w * .98, 15.4, 1.4), bv=.2) for z in (22, 60, 98)]; m.box(p, 'crimson', (x, 0, 41), (w * .97, 14.4, 34), bv=.4, top=(.93, .93))
    m.box(p, 'stone', (0, 0, 92), (92, 9, 9), bv=.8); m.box(p, 'patina', (0, 0, 103), (14, 5, 16), bv=.6); m.box(p, 'gold', (0, -3, 103), (10, .8, 12), bv=.2)
    N = 34; G0 = []; 
    for sgn, a, b in ((1, 4.6, 0),):
        top = lambda u, e: (u * 84, e * (9 + 4 * abs(u)), 114 + 21 * abs(u) ** 2.6)
        rows_ = [[(top(c / N * 2 - 1, e)[0], top(c / N * 2 - 1, e)[1], top(c / N * 2 - 1, e)[2] + dz) for c in range(N + 1)] for e, dz in ((-1, 0), (-1.1, 3), (-.5, 8), (0, 11), (.5, 8), (1.1, 3), (1, 0), (-1, 0))]; m.grid(p, 'tile', [r[::-1] for r in rows_], lambda r, c: (c / N * 30, r * 1.6))
    m.tube(p, 'gold', [(top(c / N * 2 - 1, 0)[0], 0, top(c / N * 2 - 1, 0)[2] + 11.6) for c in range(N + 1)], [1.5 - .9 * abs(c / N * 2 - 1) for c in range(N + 1)], 6)
    # the ribs of something that lay down here long before the city
    p = 'ribs'; m.part(p)
    for i in range(7):
        y = i * 26 - 78; k = 1 - abs(i - 2.6) * .1
        for s in (-1, 1):
            if (i, s) in ((5, 1), (1, -1)): e = 9
            else: e = 18
            P = [Vector((s * (6 + 52 * math.sin(t * .172) * k), y + t * 1.1, 96 * k * math.cos(t * .115) - 6 + 0 * t)) for t in range(e + 1)]; P = [Vector((q.x, q.y, q.z)) for q in P]; m.tube(p, 'fossil', P, [5.2 * k * (1 - .72 * (t / 18) ** 1.6) for t in range(e + 1)], 9)
        m.ball(p, 'fossil', (0, y, 96 * k - 5), 10 * k, 2, (1, 1.1, .8), .05); m.cyl(p, 'fossil', (0, y, 96 * k), (0, y + 9, 96 * k + 22), 4 * k, 1, 7, bv=0)
        for q in range(3): m.blob(p, 'moss', (R.uniform(-9, 9), y + R.uniform(-8, 8), 96 * k + 2), R.uniform(5, 9), (1, 1.2, .35), i * 3 + q, 2, .4)
    for i, (H, sd, l, b) in enumerate(((17, 3, 'leaf', 1), (13, 8, 'leaf', 1.05), (15, 21, 'plum', 1.12), (12, 33, 'plum', 1.15))): m.part(f't{i}'); m.tree(f't{i}', H, sd, l, b)
    return m
if __name__ == '__main__':
    for n in sys.argv[2:]:
        m = globals()[n](); m.build(samples=16, dist={'city': 9, 'vista': 30}[n]); m.export(sys.argv[1])
        if '--shot' in os.environ.get('SHOT', ''):
            for o in list(bpy.data.objects):
                if o.name in m.parts: k = list(m.parts).index(o.name); o.location = ((k % 5) * (38 if n == 'city' else 190), 0 if n == 'city' else (k // 5) * -140, 0)
            preview(os.environ['PNG'], (76, -150, 46) if n == 'city' else (380, -900, 260), (76, 0, 26) if n == 'city' else (380, 0, 120), (1500, 800), 40 if n == 'city' else 38, 16)
