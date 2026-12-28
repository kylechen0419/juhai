"""Twelve ring robots on one chassis: each owns a silhouette, a livery, a head and a weapon nobody else has."""
import math, random
def setup(G):
    V3, X, Y, Z, bmesh, Matrix, Euler, sym, shaft = (G[k] for k in ('V3', 'X', 'Y', 'Z', 'bmesh', 'Matrix', 'Euler', 'sym', 'shaft')); wpn = G['wpn']
    sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
    big = lambda a, b, c=1: lambda x, y, z: (x * (a + (b - a) * max(0, min(1, (z - 45) / 45))), y * (a * .5 + b * .5), z * c)
    off = lambda g, P: [(g.y - a, g.z + b) for a, b in P]        # weapon outlines: distance ahead of the grip, height
    def vane(m, p, o, d, n, L, w, mt, light=None, th=.45, tip=.35, trim=None):
        """long armour blade standing on o, pointing along d, flat side towards n"""
        o, d, n = V3(o), V3(d).normalized(), V3(n); u = d.cross(n).normalized(); m.plate(p, mt, o, u, d, [(-w * .32, 0), (w * .32, 0), (w * .5, L * .24), (w * .4, L * .68), (w * .04, L), (-w * tip * 1.1, L * .74), (-w * .5, L * .28)], th, .22, th, under=trim)
        if light: k = u.cross(d); m.sweep(p, light, [o + d * L * f + k * (th + .02) + u * w * .06 for f in (.1, .8)], k, [w * .16, w * .08], .4); m.sweep(p, light, [o + d * L * f - k * (th + .4) + u * w * .06 for f in (.1, .8)], -k, [w * .16, w * .08], .4)
    def ringseg(m, p, c, R, n, gap, w, t, mt, u=X, v=Z, a0=0, k=6):
        for i in range(n): a = a0 + i * 360 / n; m.arc(p, mt, c, R, a + gap / 2, a + 360 / n - gap / 2, w, t, u, v, k)

    # ---------- 1 sun: the champion. white, blazing orange, carbon frame
    def x_sun(m, A, B, T):
        C = 'torso'; c = V3((0, 11.6, 96)); m.cyl(C, 'gunm', c - Y * 3.4, c + Y * 1.2, 4, 3.4, 24, bv=.25); m.cyl(C, 'glow', c + Y * 1, c + Y * 1.5, 2.2, 1.8, 20, bv=0)
        for i in range(3): a = rad(90 + i * 120); d = V3((cos(a), 0, sin(a))); m.sweep(C, 'steel', [c + d * 3, c + d * 19.6], Y, [2.2, 1.1], 1.2); m.ram(C, c + d * 5 + Y * 1.2, c + d * 18 + Y * 1.2, .55)
        ringseg(m, C, c, 26.4, 8, 7, 3.2, 2.4, A, k=7); ringseg(m, C, c, 28.3, 8, 16, .9, 2.9, B, k=6); m.arc(C, 'glow', c, 26.4, 0, 360, 1, 2.75, X, Z, 64); m.arc(C, 'carbon', c, 23.1, 0, 360, 1.3, 1.6, X, Z, 48); m.arc(C, 'glow', c, 24.35, 0, 360, .35, 1.2, X, Z, 48)       # two layers of plasma ring
        for i in range(8):
            a = rad(i * 45); d = V3((cos(a), 0, sin(a))); t = V3((-d.z, 0, d.x)); m.plate(C, 'gunm', c + d * 24.6 + Y * .1, t, d, [(-1.9, -2), (1.9, -2), (1.6, 5), (.8, 6.6), (-.8, 6.6), (-1.6, 5)], 1.6, .3, 1.7, under=None); m.plate(C, B if i % 2 else 'steel', c + d * 30 + Y * .1, t, d, [(-1, 0), (1, 0), (.7, 5.4 + i % 2 * 3), (-.4, 7 + i % 2 * 3.4)], .7, .25, .7, under=None)
        D, g = wpn(m); shaft(m, D, g, 36, 34, .82, 'carbon', B); m.nozzle(D, g + Y * 36.6, Y, 1.5, 3)
        m.drum(D, g - Y * 33.6, X, 3.4, 4.6, 'gunm', B); m.cyl(D, 'glow', g - Y * 33.6 - X * 2.9, g - Y * 33.6 + X * 2.9, 1.5, seg=16, bv=0); m.nozzle(D, g + V3((0, -34.4, 4.6)), (0, .35, 1), 1.7, 3.6)
        m.cut(D, 'steel', off(g, [(33, -2.6), (38, -5.4), (48, -5.4), (56, -1), (61, 9.5), (54, 7), (47, 3.4), (33, 2.4)]), g.x, 1.3, edge='glow', k=.9); m.cut(D, A, off(g, [(32, -2.2), (39, -3.2), (47, -2.6), (51, .4), (45, 1.6), (32, 1.8)]), g.x, 2.2, k=.6)
        m.cut(D, 'steel', off(g, [(30, -3), (35, -3), (37, -8), (44, -12.5), (33, -10.6)]), g.x, 1.1, edge='glow', k=.6); m._obb(D, g - Y * 47, (.6, 13, 5), Matrix.Identity(3))

    # ---------- 2 bone: the wrestler. battered white steel in a dark red roll cage
    def x_bone(m, A, B, T):
        C = 'torso'
        for x in (-1, 1):       # two pile drivers over the shoulders
            with m.side(x): a, b = V3((7.4, 11.5, 84)), V3((18.4, 14.5, 107)); d = (b - a).normalized(); m.cyl(C, 'gunm', a, b, 3, seg=18, bv=.3, col=True); m.cyl(C, 'chrome', b, b + d * 7, 1.8, seg=16, bv=0); m.cyl(C, 'steel', b + d * 6.6, b + d * 10, 3.2, 2.6, 8, bv=.3); [m.cyl(C, B, a + d * q, a + d * (q + 2.2), 3.4, seg=18, bv=.2) for q in (3, 12, 21)]; m.tube(C, 'rubber', [a + V3((2.6, 1.6, 2)), a + V3((5.4, 2, 10)), b + V3((3.4, 1, -10))], .6, 6, 4, 1, 'steel'); m.hazard(C, a + d * 16.4 + Y * 3.15, -X, d, 3.6, 5, 4)
        m.tube(C, B, [(-14.4, 15.6, 99), (0, 17.4, 97), (14.4, 15.6, 99)], .8, 8, 5)
        D, h = wpn(m); m.cyl(D, 'rubber', h + Y * 11, h - Y * 6, 1, seg=12, bv=0); m.cyl(D, 'steel', h + Y * 10, h + Y * 13, 1.9, 1.5, 8, bv=.2); m.shell(D, B, [(-7, h.x, h.y - 10.5, 2.2, 4.4, 1), (-5.8, h.x, h.y - 10.5, 2.7, 5, 1.2), (5.8, h.x, h.y - 10.5, 2.7, 5, 1.2), (7, h.x, h.y - 10.5, 2.2, 4.4, 1)], o=(0, 0, h.z)); m.louvre(D, h + V3((-2.75, -10.5, 1)), -Y, Z, 5, 6, 4); m.louvre(D, h + V3((2.75, -10.5, 1)), Y, Z, 5, 6, 4)
        teeth = [(15 + i * 3.2 + j * 1.6, -6.6 - j * 1.5) for i in range(14) for j in (0, 1)]; m.cut(D, 'steel', off(h, [(14, 5), (13, -6)] + teeth + [(61, -6.4), (66, -1.4), (62, 5.6)]), h.x, 1.9, k=.9)
        m.cut(D, A, off(h, [(14, 4), (14, -3.4), (55, -3.4), (59, .4), (56, 4)]), h.x, 2.8, k=.5); m.cut(D, B, off(h, [(20, 2.6), (20, -1.4), (50, -1.4), (52, .6), (50, 2.6)]), h.x, 3.3, k=.3); m.ram(D, h + V3((0, -15, 6.4)), h + V3((0, -46, 6.6)), 1); m.lamp(D, [h + V3((-1.75, -24, .6)), h + V3((-1.75, -48, .6))], -X, .8, .4); m.lamp(D, [h + V3((1.75, -24, .6)), h + V3((1.75, -48, .6))], X, .8, .4); m._obb(D, h - Y * 38, (1, 27, 5.4), Matrix.Identity(3))

    # ---------- 3 dragon: the blade racer. matte carbon and plated emerald, four drifting blade pods, steel tail
    def x_dragon(m, A, B, T):
        C, P = 'torso', 'pelvis'
        for x in (-1, 1):
            with m.side(x):
                for dx, z, L in ((17, 104, 40), (28.5, 92, 34)):
                    o = V3((dx, 14, z)); d = V3((.32, .06, -1)).normalized(); s = Y.cross(d); q = lambda a, b, h=0: o + d * a + s * b + Y * h
                    m.sweep(C, 'steel', [q(-1, 0), q(L * .55, 0), q(L * .9, .4), q(L, 1.4)], Y, [3.6, 3.4, 2.4, .1], .9); m.sweep(C, 'glow', [q(1, -1.9), q(L * .55, -1.8), q(L * .97, .9)], Y, [.7, .7, .1], .6); m.sweep(C, A, [q(0, .5), q(L * .5, .5), q(L * .72, .6)], Y, [2.2, 1.9, .1], 1.7)
                    m.plate(C, B, q(-4, 0, .2), s, -d, [(-2.6, -5), (2.6, -5), (3.4, 0), (2.2, 5.4), (-2.2, 5.4), (-3.4, 0)], 1.5, .4, 1.6, under='steel', groove=.9); m.nozzle(C, q(-10.6, 0), -d, 1.5, 3.4, hot='glow'); m.lamp(C, [q(-6, 0, 1.75), q(-1.6, 0, 1.75)], Y, .8, .4)
        for i in range(5): z = 95.6 - i * 4.6; vane(m, C, (0, 9.4, z), (0, 1, .75), X, 8.4 - i * .8, 4.4, B, trim='steel')
        t = [V3((0, 4.6 + i * 5.2, 60 - 33 * sin(min(1, i / 9) * 1.5) + max(0, i - 8) ** 2 * .5)) for i in range(15)]
        for i in range(14):
            r = 3 - i * .15; d = t[i + 1] - t[i]; e = d.normalized(); n = X.cross(e); a = t[i]; m.cyl(P, 'gunm', a, a + d * 1.02, r * .62, r * .58, 10, bv=0)
            R = e.to_track_quat('Z', 'Y').to_euler(); L = d.length; m.shell(P, (A, B)[i % 3 == 2], [(L * .04, 0, 0, r * .8, r * .8, r * .35), (L * .2, 0, 0, r * 1.06, r * 1.06, r * .45), (L * .66, 0, 0, r * .96, r * .96, r * .42), (L * .8, 0, 0, r * .74, r * .74, r * .35)], bv=.12, o=a, r=[math.degrees(q) for q in R], col=i % 2 == 0)
            if i % 2: vane(m, P, a + d * .3 - n * 0 + Z * r * .8, e * .8 + Z * .8, X, 4.6 - i * .12, 2.6, 'steel', th=.25)
            for x in (-1, 1): m.cyl(P, 'chrome', a + d * .7 + X * x * r * .72, a + d * 1.25 + X * x * r * .7, r * .2, seg=6, bv=0)
        vane(m, P, t[14] - Y, (0, 1, .5), X, 17, 6.4, 'steel', 'glow', .5, trim=B)
        D, h = wpn(m); m.cyl(D, 'rubber', h + Y * 9, h - Y * 5, .85, seg=12, bv=0); m.cyl(D, B, h + Y * 9, h + Y * 11.6, 1.5, 1.1, 8, bv=.2); m.cut(D, A, off(h, [(4.6, 2), (3.8, 5), (7, 4.6), (10, 2.6), (10, -2.6), (7, -4.6), (3.8, -5), (4.6, -2)]), h.x, 2.8, k=.6)
        m.cut(D, 'steel', off(h, [(8, 1.5), (8, -2), (44, -1.4), (52, 1.6), (58, 7.6), (48, 4), (40, 2.2)]), h.x, 1, edge='glow', k=.8); m.cut(D, 'glow', off(h, [(10, .5), (10, -.6), (40, -.2), (48, 1.8), (40, 1)]), h.x, 1.3, k=.2); m.cut(D, B, off(h, [(9, 1.9), (9, -.2), (24, .3), (28, 1.8)]), h.x, 1.9, k=.4); m._obb(D, h - Y * 30, (.6, 26, 2), Matrix.Identity(3))

    # ---------- 4 king: reigning champion. obsidian, dark gold edges, a black mirror for a face, a singularity on its back
    def x_king(m, A, B, T):
        C = 'torso'; c = V3((0, 13.4, 100)); m.cyl(C, 'gunm', c + V3((0, -5, -9)), c + V3((0, .6, -9)), 4, 3.2, 24, bv=.25); m.cyl(C, 'glow', c + V3((0, .4, -9)), c + V3((0, 1, -9)), 1.7, seg=20, bv=0); [m.sweep(C, 'gunm', [c + V3((x * 3, -1, -7)), c + V3((x * 15, -1, 8))], Y, [2.4, 1.2], 1.4) for x in (-1, 1)]
        ringseg(m, C, c, 31.4, 6, 5, 4.4, 2.6, A, k=9, a0=30); ringseg(m, C, c, 34, 6, 9, .8, 3.2, T, k=9, a0=30); ringseg(m, C, c, 28.8, 6, 9, .6, 3.2, T, k=9, a0=30); m.arc(C, 'glow', c, 31.4, 0, 360, .6, 2.95, X, Z, 72); m.arc(C, 'mirror', c, 26.6, 0, 360, 1.5, 1, X, Z, 56)
        for i in range(12):
            a = rad(i * 30); d = V3((cos(a), 0, sin(a))); t = V3((-d.z, 0, d.x)); L = 15 if i % 3 == 0 else 7.6; m.plate(C, T if i % 3 else A, c + d * 33.4, t, d, [(-1.6, 0), (1.6, 0), (1.1, L * .6), (-.2, L), (-1, L * .6)], .8, .25, .8, under=None if i % 3 else T)
            if i % 2 == 0: m.plate(C, 'gunm', c + d * 27, t, d, [(-2, 0), (2, 0), (2.5, 4.6), (1.6, 8.6), (-1.6, 8.6), (-2.5, 4.6)], 1.9, .35, 2, under=None, groove=.8)
        D, h = wpn(m); m.cyl(D, 'rubber', h + Y * 11, h - Y * 6, .95, seg=12, bv=0); m.cyl(D, T, h + Y * 11, h + Y * 14, 1.8, 1, 6, bv=.2); m.cut(D, T, off(h, [(5, 9), (6.6, 9.6), (9, 3.4), (9, -3.4), (6.6, -9.6), (5, -9), (6, -2), (6, 2)]), h.x, 2.6, k=.5)
        m.cut(D, A, off(h, [(8, 4), (12, 3), (56, 3.8), (66, -.4), (56, -3.8), (12, -3), (8, -4)]), h.x, 2, edge=T, k=1.3); m.cut(D, 'mirror', off(h, [(12, 1.3), (54, 1.6), (59, 0), (54, -1.6), (12, -1.3)]), h.x, 2.5, k=.4); [m.sweep(D, 'glow', [h + V3((e * 1.3, -13, 0)), h + V3((e * 1.3, -56, 0))], (e, 0, 0), [.5, .25], .3) for e in (-1, 1)]; m._obb(D, h - Y * 36, (.8, 30, 3.4), Matrix.Identity(3))

    # ---------- 5 flame: the headless furnace from the black market
    def x_flame(m, A, B, T):
        for x, k in ((-1, 1), (1, .82)):
            D, g = wpn(m, x); shaft(m, D, g, 16 * k, 26 * k, .9, 'gunm', 'steel'); q = lambda P: off(g, [(a * k, b * k) for a, b in P]); N = 17; a = [rad(-150 + 210 * i / (N * 2 - 1)) for i in range(N * 2)]
            chain = [(34 + (16.5 + 1.7 * (i % 2)) * cos(t), 1 + (13.4 + 1.6 * (i % 2)) * sin(t)) for i, t in enumerate(a)]; m.cut(D, 'steel', q(chain + [(28, 7), (24, 2)]), g.x, 1.5 * k, k=.7)
            bar = [(34 + 14 * cos(rad(-150 + 210 * i / 14)), 1 + 11 * sin(rad(-150 + 210 * i / 14))) for i in range(15)]; m.cut(D, B, q(bar + [(28, 5), (25, 1)]), g.x, 2.5 * k, k=.5); m.cut(D, 'black', q([(34 + 9 * cos(rad(-140 + 190 * i / 12)), 1 + 6.6 * sin(rad(-140 + 190 * i / 12))) for i in range(13)] + [(29, 3)]), g.x, 3 * k, k=.3)
            c = g - Y * 27 * k; m.shell(D, A, [(-6.4 * k, c.x, c.y, 2.4 * k, 4 * k, 1), (-5 * k, c.x, c.y, 3 * k, 4.8 * k, 1.3), (5 * k, c.x, c.y, 3 * k, 4.8 * k, 1.3), (6.4 * k, c.x, c.y, 2.4 * k, 4 * k, 1)], o=(0, 0, c.z), col=True); m.drum(D, c + Y * -9 * k, X, 2.4 * k, 4.4 * k, 'gunm', 'glow'); [m.louvre(D, c + V3((e * 3.05 * k, 0, 0)), Y * e, Z, 5.4 * k, 6 * k, 4) for e in (-1, 1)]; m.ram(D, c + V3((0, 0, 6 * k)), c + V3((0, -16 * k, 8.6 * k)), .8 * k); [m.cyl(D, 'steel', c + V3((0, 2.4 * k + i * 2 * k, 6 * k)), c + V3((0, 3 * k + i * 2 * k, 10 * k)), .7 * k, seg=8, bv=0) for i in (-1, 0)]

    # ---------- 6 lion: polar assault beast. white steel, coolant pipes, a mane of cooling fins, claw gauntlets
    def x_lion(m, A, B, T):
        H, P = 'head', 'pelvis'
        for R, n, L, w, y, mt in ((4.8, 9, 9, 3.4, 2.6, B), (5.6, 11, 14, 4, 5, A), (5.8, 11, 18, 4.4, 7.4, B)):       # mane: three fans of cooling fins
            for i in range(n): a = rad(-54 + 288 * i / (n - 1)); d = V3((cos(a), 0, sin(a))); k = L * (1 - .2 * abs(sin(a * 1.5))) * (1 if i % 2 else .8); t = V3((-d.z, 0, d.x)); vane(m, H, V3((0, y, 105.4)) + d * R, d + Y * (.16 + y * .05), -Y + d * .3, k, w, mt, 'plasma' if mt == 'steel' and i % 2 == 0 else None, .28, trim='gunm')
        m.cyl(H, 'gunm', (0, 3, 105.4), (0, 9, 105.4), 6, 5, 12, bv=.4); m.cyl(H, 'plasma', (0, 8.8, 105.4), (0, 9.3, 105.4), 2, seg=12, bv=0)
        for x in (1, -1):
            D, g = wpn(m, x)
            m.shell(D, B, [(-3.4, 0, -1.6, 5.8, 3.6, 1.4), (-1.6, 0, -1.6, 6.8, 4.2, 1.7), (3, 0, -1, 6.4, 3.8, 1.6), (4.6, 0, -.6, 5, 2.8, 1.2)], o=g + V3((0, 0, 2.4)), col=True); m.shell(D, 'steel', [(-1.2, 0, -3.8, 7, 2.2, .7), (1.4, 0, -3.8, 7, 2.2, .7)], o=g + V3((0, 0, 2.2)))
            for j in range(4):
                e = j - 1.5; o = g + V3((e * 3, -5.4, 1.8)); c = off(o, [(0, 1.7), (12, 2.6), (22, 1.2), (31, -8.2), (21, -2.4), (11, -1.2), (0, -1.5)]); m.cut(D, 'steel', c, o.x + e * .4, 1.3, edge='glow', k=.6); m.cut(D, A, off(o, [(-1, 2), (9, 2.6), (11, .8), (9, -1.4), (-1, -1.6)]), o.x + e * .4, 2.1, k=.4); m.ram(D, o + V3((0, 1, 3.6)), o + V3((e * .4, -11, 2.4)), .5)
            m._obb(D, g - Y * 18, (6, 15, 2), Matrix.Identity(3))
        t = [V3((0, 5, 62)), V3((2, 16, 56)), V3((7, 27, 50)), V3((11, 38, 54)), V3((10, 47, 66)), V3((6, 50, 78))]; Q = []
        for i in range(5):
            a, b, c, d = t[max(i - 1, 0)], t[i], t[i + 1], t[min(i + 2, 5)]; Q += [(b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * u * u + (b * 3 - a - c * 3 + d) * u ** 3) / 2 for u in (0, .33, .66)]
        Q.append(t[5]); m.tube(P, 'gunm', Q, [1.5 - i * .05 for i in range(len(Q))], 8, 1)
        for i in range(len(Q) - 1): d = Q[i + 1] - Q[i]; r = 2.9 - i * .11; m.cyl(P, (A, B, A)[i % 3], Q[i] + d * .06, Q[i] + d * .8, r, r * .8, 8, bv=.2, col=i % 2 == 0); m.cyl(P, 'steel', Q[i] + d * .78, Q[i] + d * .92, r * .86, seg=8, bv=0)
        for k in range(6): a = k * pi / 3; vane(m, P, t[5] - Z * 2, V3((cos(a) * .3, sin(a) * .3 + .1, 1)), V3((cos(a), sin(a), 0)), 15, 4.4, (B, 'steel')[k % 2], 'plasma' if k % 2 else None, .3)

    # ---------- 7 moth: the stealth fighter. thin, deep blue carbon, one lens, four folding vector wings
    def x_moth(m, A, B, T):
        C = 'torso'
        for x in (-1, 1):
            with m.side(x):
                n = V3((.25, -1, 0)).normalized(); s = lambda a, b, y=0: V3((4 + a, 11.6 + a * .22 + y, 90 + b))
                m.drum(C, s(2, 2, -1.2), Y, 2.6, 4.4, 'gunm', 'steel'); m.sweep(C, 'gunm', [s(2, 2), s(18, 14), s(30, 30)], n, [4.4, 3.6, 2.2], 2.2); m.ram(C, s(5, 1, 1.4), s(18, 11, 1.6), .9); m.sweep(C, 'gunm', [s(2, 0), s(15, -6), s(24, -16)], n, [3.8, 3, 1.8], 2)
                # upper wing: three folding panels on the spar; lower: two
                for i, (o, d, L, w) in enumerate((((28, 27), (.62, 1), 34, 13), ((22, 18), (1, .62), 38, 13), ((14, 9), (1, .16), 36, 11.5), ((21, -12), (.82, -.7), 30, 11.5), ((12, -5), (.46, -1), 40, 11.5))):
                    q = s(*o, .5 + i % 3 * .9); e = V3((d[0], d[0] * .22, d[1])).normalized(); u = e.cross(n).normalized(); P = [(-w * .3, -3), (w * .3, -3), (w * .5, L * .28), (w * .42, L * .74), (w * .1, L), (-w * .3, L * .84), (-w * .5, L * .3)]
                    at = m.plate(C, A if i % 2 == 0 else B, q, u, e, P, .7, .35, .5, under='gunm', groove=1.5); k = u.cross(e)
                    for sd, h in ((1, .78), (-1, 1.05)): m.sweep(C, 'glow', [q + e * L * .02 + k * sd * h, q + e * L * .62 + u * w * .1 + k * sd * h, q + e * L * .9 + u * w * .02 + k * sd * h], k * sd, [1, 1.2, .1], .4); m.sweep(C, 'plasma', [q + e * L * .12 - u * w * .3 + k * sd * h, q + e * L * .72 - u * w * .27 + k * sd * h], k * sd, [.7, .5], .35); m.sweep(C, 'plasma', [q + e * L * .2 + u * w * .34 + k * sd * h, q + e * L * .68 + u * w * .33 + k * sd * h], k * sd, [.7, .4], .35)
                    m.drum(C, q - e * 1, k, 2.1, 2.6, 'gunm', 'steel')
        D, g = wpn(m); shaft(m, D, g, 30, 36, .68, 'carbon', 'steel')
        for e, k in ((1, 1), (-1, .62)):        # double-ended arc scythe
            c = g - Y * (36 if e > 0 else -31); q = lambda P: [(c.y - e * a * k, c.z + e * b * k) for a, b in P]; m.cut(D, 'steel', q([(-1, -2), (7, -1), (14, 5), (17.4, 14), (16.8, 24), (11.6, 35), (0, 45), (7.6, 33), (10, 23), (9, 14), (5, 7), (-1, 3)]), c.x, 1.2, edge='glow', k=1.1); m.cut(D, A, q([(-2, -3), (7, -3), (13, 3), (13, 9), (6, 6), (-2, 4)]), c.x, 2.5, k=.5); m.drum(D, c - Y * e * 1.5 * k, X, 2.4 * k, 4 * k, 'gunm', 'glow'); m.cut(D, 'steel', q([(1, -2.6), (6, -2.6), (3, -9), (-2, -15), (-1, -8)]), c.x, 1.1, k=.6)
        m._obb(D, g + V3((0, -45, 22)), (.6, 6, 18), Matrix.Identity(3))

    # ---------- 8 mount: the siege bulldozer
    def x_mount(m, A, B, T):
        C = 'torso'
        m.shell(C, 'gunm', [(76, 0, 12, 13, 5, 2.4), (80, 0, 14, 17, 7, 3), (97, 0, 16.4, 19, 8, 3.4), (103, 0, 15.4, 15, 6, 3)], bv=.6, col=True); m.shell(C, A, [(82, 0, 20.4, 13, 3.4, 2), (86, 0, 21.4, 15, 4, 2.4), (99, 0, 21.6, 15, 4, 2.4), (104, 0, 18.6, 12, 4, 2)], bv=.6)
        m.louvre(C, (0, 25.5, 92.6), -X, Z, 14, 11, 7, 'black', 'steel', 1.2); m.hazard(C, (0, 25.2, 101.4), -X, (0, -.55, 1), 20, 2.4, 9)
        for x in (-1, 1):
            with m.side(x):
                a, b = V3((12.5, 16, 98)), V3((19, 20, 124)); d = (b - a).normalized(); m.cyl(C, 'gunm', a, b, 5.4, 5, 20, bv=.3, col=True); m.cyl(C, 'steel', b - d * 3.4, b + d * 1.4, 6.2, 6, 20, bv=.4); m.cyl(C, 'black', b + d * 1.2, b + d * 1.6, 4.9, seg=18, bv=0); m.cyl(C, 'fire', b + d * 1.5, b + d * 1.75, 3.4, seg=16, bv=0); [m.cyl(C, B if i % 2 else A, a + d * (6 + i * 6), a + d * (9 + i * 6), 6, seg=20, bv=.3) for i in range(3)]       # smokestacks
                for i in range(3):
                    for j in range(3): m.box(C, (A, B)[(i + j) % 2], (19.4 - j * .5, 10 + i * 5.2, 85 + j * 7), (3, 4.7, 6.2), (0, 8, 0), bv=.6)
                m.plate(C, A, (11.6, 8.4, 103), (1, -.14, 0), (0, .9, 1), [(-6, -5), (7, -5), (8, 2), (4, 6), (-5, 4)], 2, .6, .8, groove=1.8, bolts=2, col=True); m.tube(C, 'rubber', [(16, 6, 84), (20, 4, 90), (18, 5, 98)], 1.1, 8, 4, 1.4, 'steel'); m.lamp(C, [(10, 4.4, 100.6), (15, 5, 100.4)], (0, -1, .2), 1.6, .6, 'lamp')
        D, g = wpn(m); shaft(m, D, g, 22, 38, 1.2, 'gunm', B); c = g - Y * 46
        m.shell(D, A, [(-10, 0, 0, 5.4, 6, 1.6), (-8.4, 0, 0, 6.6, 7, 2.2), (8.4, 0, 0, 6.6, 7, 2.2), (10, 0, 0, 5.4, 6, 1.6)], bv=.6, o=c, col=True)
        for z in (-1, 1): m.shell(D, 'steel', [(z * 11.4, 0, 0, 5.6, 6, 1.6), (z * 13, 0, 0, 7.2, 7.3, 2.2), (z * 16, 0, 0, 7.2, 7.3, 2.2), (z * 17, 0, 0, 6.2, 6.4, 1.8)], bv=.4, o=c); m.cyl(D, 'chrome', c + Z * z * 9, c + Z * z * 12, 4.2, seg=20, bv=0); [m.ram(D, c + V3((e * 6.9, f * 4, z * 1)), c + V3((e * 6.6, f * 4, z * 12.6)), .95) for e in (-1, 1) for f in (-1, 1)]
        for e in (-1, 1): m.plate(D, B, c + X * e * 6.6, Y * e, Z, [(-4.6, -4.6), (4.6, -4.6), (4.6, 4.6), (-4.6, 4.6)], .7, .3, .3, fill='gunm'); m.hazard(D, c + X * e * 6.72 + Z * 6.6, Y * e, Z, 9, 2.4, 5); m.cyl(D, 'glow', c + X * e * 7, c + X * e * 7.5, 2, seg=18, bv=0)

    # ---------- 9 abyss: the deep-sea works diver
    def x_abyss(m, A, B, T):
        C = 'torso'; r = random.Random(5)
        for x in (-1, 1):       # pressure tanks
            with m.side(x):
                m.cyl(C, B, (6, 16, 78), (6, 16, 104), 4.8, seg=22, bv=.9, col=True); m.ball(C, B, (6, 16, 104), 4.6, 2, (1, 1, .55)); m.cyl(C, 'steel', (6, 16, 105.6), (6, 16, 109), 1.3, seg=12, bv=.15); m.box(C, 'crim', (6, 16, 109.4), (4.6, 1, 1), bv=.2); [m.arc(C, 'steel', V3((6, 16, z)), 5, 0, 360, 1.4, .5, X, Y, 24) for z in (83, 98)]; m.hazard(C, (6, 20.95, 91), -X, Z, 5, 3, 4); m.box(C, 'gunm', (6, 11, 91), (4, 4, 16), bv=.4)
        for i in range(11):       # bundles of high-pressure hose hanging from the manifold
            a = (i - 5) / 5; L = 66 - abs(a) * 14 + r.uniform(-7, 6); o = V3((a * 14, 13.4 + (1 - abs(a)) * 5.4, 87 - abs(a) * 3)); ph = r.uniform(0, 6); K = 9; P = [o + V3((a * 22 * f + sin(ph + f * 6) * 2.4 * f, 12 * f ** .7 + cos(ph + f * 5) * 2.2 * f, -L * f)) for f in [j / (K - 1) for j in range(K)]]; R = 1.55 - .35 * (i % 3) * .8
            m.tube(C, 'hose', P, [R] * (K - 1) + [R * .8], 8, 2, 2.6); e = (P[-1] - P[-2]).normalized(); m.cyl(C, 'hosefit', P[-1] - e * .6, P[-1] + e * 3, R * 1.3, R * .9, 10, bv=0); m.cyl(C, 'plasma', P[-1] + e * 3, P[-1] + e * 3.6, R * .7, seg=8, bv=0); [m.cyl(C, 'plasma', P[k].lerp(P[k + 1], .4), P[k].lerp(P[k + 1], .55), R * 1.42, seg=10, bv=0) for k in (2, 5)]
        m.shell(C, 'gunm', [(84, 0, 14, 15, 2.4, 1.2), (85.4, 0, 14, 16, 3, 1.4), (88.6, 0, 14, 16, 3, 1.4), (90, 0, 14, 15, 2.4, 1.2)], col=True)
        D, g = wpn(m); shaft(m, D, g, 34, 36, .95, 'steel', A); q = g - Y * 38; m.drum(D, q + Y * 1, X, 3, 5.4, B, 'steel'); m.cyl(D, 'glow', q + V3((-3.3, 1, 0)), q + V3((3.3, 1, 0)), 1.3, seg=16, bv=0); m.shell(D, A, [(-9.4, 0, 0, 1.6, 2, .6), (-8, 0, 0, 2.3, 2.8, .9), (8, 0, 0, 2.3, 2.8, .9), (9.4, 0, 0, 1.6, 2, .6)], o=q - Y * 2.6)
        m.cut(D, 'steel', off(q, [(4, 1.8), (14, 2.6), (29, 0), (14, -2.6), (4, -1.8)]), q.x, 1.5, edge='glow', k=.8)
        for s in (-1, 1): m.cut(D, 'steel', off(q, [(2, s * 8), (6, s * 11.4), (15, s * 11), (25, s * 8.8), (14, s * 7.6), (6, s * 6.4)]), q.x, 1.4, edge='glow', k=.7); m.cut(D, 'steel', off(q, [(13, s * 10), (17, s * 10), (10, s * 15)]), q.x, 1, k=.4); m.cyl(D, B, q + V3((0, -4, s * 5)), q + V3((0, -13, s * 5)), 1.1, .8, 12, bv=.1); m.cyl(D, 'plasma', q + V3((0, -13, s * 5)), q + V3((0, -13.6, s * 5)), .6, seg=10, bv=0); m.tube(D, 'rubber', [q + V3((1.6, 1, s * 7)), q + V3((2.6, 8, s * 4)), q + V3((1.2, 14, 0))], .55, 6, 4)
        m._obb(D, q - Y * 10, (.7, 12, 9), Matrix.Identity(3))

    # ---------- 10 sakura: the street-tuned iai racer
    def x_sakura(m, A, B, T):
        C, P = 'torso', 'pelvis'
        for x in (-1, 1):       # a folded blossom on the back: three petals a side, one spray of thrust between them
            with m.side(x):
                m.drum(C, (6.4, 13, 92), (.3, 1, 0), 2.6, 4, 'gunm', 'gold')
                for i, (dx, dz, L, w, mt) in enumerate(((.62, .9, 25, 9.6, B), (1, .16, 29, 10.4, A), (.62, -1, 31, 9.4, B))):
                    d = V3((dx, .2, dz)).normalized(); n = V3((.24, -1, .1 * dz)); o = V3((8, 13.6 + i * .9, 92.4)) + d * 2; u = d.cross(n).normalized()
                    m.plate(C, mt, o, u, d, [(-w * .16, -1), (w * .16, -1), (w * .46, L * .34), (w * .5, L * .66), (w * .24, L * .94), (0, L * .84), (-w * .24, L * .94), (-w * .5, L * .66), (-w * .46, L * .34)], .7, .3, .5, under=T, groove=1.3); k = u.cross(d); [m.sweep(C, 'glow', [o + d * L * .1 + k * h, o + d * L * .72 + k * h], k * (1 if h > 0 else -1), [.8, .2], .35) for h in (.8, -1.1)]
        D, g = wpn(m); m.cyl(D, 'rubber', g + Y * 13, g - Y * 6, .85, seg=12, bv=0, col=True); [m.cyl(D, T, g + Y * (11 - i * 3.6), g + Y * (10 - i * 3.6), 1.05, seg=12, bv=0) for i in range(5)]; m.cyl(D, 'steel', g + Y * 13, g + Y * 14.6, 1.3, 1, 8, bv=.15); m.cut(D, B, off(g, [(5.6, 3.4), (8, 2.8), (8, -2.8), (5.6, -3.4)]), g.x, 5, k=.6); m.shell(D, A, [(-1.8, 0, 0, 1.2, 4.4, .4), (2, 0, 0, 1.2, 4.4, .4)], o=g - Y * 12)
        up = [(8, 1.7), (30, 2.8), (54, 7), (74, 13.6)]; lo = [(70, 9.4), (54, 3.6), (30, -.5), (8, -1.6)]; m.cut(D, 'steel', off(g, up + lo), g.x, 1, k=.9); m.cut(D, 'glow', off(g, [(70, 9), (54, 3.3), (30, -.8), (12, -1.8), (12, -.9), (30, .2), (54, 4.2)]), g.x, .8, k=.2); m.cut(D, 'black', off(g, [(10, 1.4), (30, 2.4), (44, 4.6), (44, 3.4), (30, 1.4), (10, .4)]), g.x, 1.4, k=.2)
        m._obb(D, g - Y * 38 + Z * 3, (.6, 32, 3), Matrix.Identity(3)); m.keel(P, B, [(-10, 64.4, 1.1), (-10, 67.4, 1.1), (6, 64.8, 1.2), (26, 58.6, 1.2), (43, 50, 1), (42, 47.4, .9), (26, 55.4, 1.1), (6, 61.6, 1.2)], 12.6, .25); [m.keel(P, T, [(y, z - 1.9, 1.5), (y, z + 1.9, 1.5), (y + 1.8, z + 1.5, 1.5), (y + 1.8, z - 2.3, 1.5)], 12.6, .15) for y, z in ((-8, 65.7), (14, 60.6), (36, 52.2))]

    # ---------- 11 phoenix: the afterburner ace
    def x_phoenix(m, A, B, T):
        C, P = 'torso', 'pelvis'
        for x in (-1, 1):
            with m.side(x):
                n = V3((.1, -1, 0)).normalized(); root = V3((6, 11, 92)); el = V3((25, 15, 112)); wr = V3((42, 17, 128)); m.sweep(C, 'gunm', [root, el, wr], n, [6, 5, 3], 3.2); m.sweep(C, B, [root + Z * 3, el + Z * 2.8, wr + Z * 2], n, [1.6, 1.6, .8], 4); m.ram(C, root + V3((3, 3, -1)), el + V3((-3, 2.6, -4)), 1.1)
                # vectored afterburner between the wing roots
                a, b = V3((14, 15, 101)), V3((19, 20, 80)); e = (b - a).normalized(); m.cyl(C, A, a - e * 4, b - e * 5, 4.2, 5, 20, bv=.4, col=True); m.cyl(C, B, a + e * 4, a + e * 6.6, 5.1, seg=20, bv=.3); m.nozzle(C, b - e * 1, e, 4.9, 8, 'steel'); m.sweep(C, 'ember', [b + e * 1.4, b + e * 9, b + e * 17, b + e * 25], n, [6.4, 6.8, 4, .1], 2); m.sweep(C, 'glow', [b + e * 1.4, b + e * 7, b + e * 14], n, [4, 3.8, .1], 3)
                for i in range(8):       # flight feathers cut from plate
                    f = i / 7; o = root.lerp(el, f * 1.7) if f < .58 else el.lerp(wr, (f - .58) / .42); an = rad(-72 + f * 92); d = V3((cos(an), .12, sin(an))).normalized(); L = 28 + 26 * f ** .8; vane(m, C, o + Y * (1.6 + i % 2 * .9), d, n, L, 8.2, A if i % 2 else 'gunm', 'ember', .42, trim='gunm' if i % 2 else 'dgold')
                for i in range(5): f = i / 4; o = root.lerp(el, f * 1.3) if f < .75 else el.lerp(wr, (f - .7) * 1.6); an = rad(-60 + f * 84); vane(m, C, o - Y * 1.4, V3((cos(an), .06, sin(an))), n, 15 + 9 * f, 6, B if i % 2 else T, None, .4)
        for i, (a, L) in enumerate(((-34, 44), (-13, 56), (13, 56), (34, 44))):       # tail stabilisers
            a = rad(a); d = V3((sin(a) * .8, .82, -.9)).normalized(); nn = V3((0, .9, .82)); o = V3((sin(a) * 6, 8, 62)); vane(m, P, o + d * 5, d, nn, L, 8.6, A if i in (1, 2) else T, 'ember', .5, trim='gunm'); m.cyl(P, 'gunm', o, o + d * 8, 1.7, 1.4, 12, bv=.1); e = o + d * (L * .42) - nn.normalized() * 1.6; m.cyl(P, B, e, e + d * 7, 1.5, 1.8, 14, bv=.2); m.nozzle(P, e + d * 8, d, 1.6, 3.4)
        for x, k in ((-1, 1), (1, .8)):
            D, g = wpn(m, x); q = lambda P_: off(g, [(a * k, b * k) for a, b in P_]); m.cyl(D, 'rubber', g + Y * 9 * k, g - Y * 5, .9, seg=12, bv=0, col=True); m.cyl(D, B, g + Y * 9 * k, g + Y * 11.4 * k, 1.6, 1.1, 8, bv=.2); m.cut(D, B, q([(5, 2.4), (4, 7), (8.4, 5), (9.6, 1), (9, -4), (5, -3)]), g.x, 2.8, k=.5)
            m.cut(D, 'steel', q([(8, 1.8), (22, -.6), (38, 2), (50, 9), (58, 18), (56, 8), (48, -1), (36, -6.4), (22, -6.6), (8, -2.4)]), g.x, 1.2, edge='glow', k=1); m.cut(D, A, q([(9, 1), (22, -1.8), (34, -.4), (30, -3), (20, -4), (9, -1.6)]), g.x, 2, k=.5); m.cut(D, 'ember', q([(24, -6.2), (38, -5.4), (49, .2), (55, 7), (47, 1.4), (37, -3.6), (24, -4.8)]), g.x, 1.5, k=.25); m._obb(D, g - Y * 30 * k, (.6, 25 * k, 4), Matrix.Identity(3))

    # ---------- 12 asura: the three-core prototype
    def x_asura(m, A, B, T):
        C = 'torso'; c = V3((0, 11.6, 94)); m.cyl(C, 'night', c - Y * 4, c + Y * 1.4, 5, 4.4, 24, bv=.3); m.cyl(C, 'glow', c + Y * 1.2, c + Y * 1.7, 2.6, 2.2, 6, bv=0); [m.sweep(C, 'night', [c + V3((cos(a), 0, sin(a))) * 3, c + V3((cos(a), 0, sin(a))) * 18], Y, [2.4, 1.6], 1.4) for a in [rad(30 + i * 60) for i in range(6)]]
        for R, w, mt, t, n in ((19, 2, 'night', 1.8, 60), (20.3, .5, 'gold', 2.4, 60), (17.7, .4, 'gold', 2.4, 56), (19, .5, 'glow', 2.2, 60)): m.arc(C, mt, c, R, 0, 360, w, t, X, Z, n)
        for x in (-1, 1):
            with m.side(x):
                for i, an in enumerate((8, 38, 68)):       # six folding arms with fists
                    a = rad(an); d = V3((cos(a), 0, sin(a))); s0 = c + V3((5, -1, -2 + i * 3)); el = s0 + d * 18 + V3((3, 3, -5)); b = rad(an + 26); wr = el + V3((cos(b), -.2, sin(b))).normalized() * 17; e = (wr - el).normalized(); f = (el - s0).normalized()
                    m.cyl(C, 'gunm', s0, el, 2, 1.7, 12, bv=0, col=True); m.cyl(C, A, s0 + f * 5, el - f * 3.4, 2.9, 2.6, 8, bv=.25); m.ram(C, s0 + f * 3 + Z * 2.6, el + e * 3 + Z * 1.6, .7); m.drum(C, el, Y, 2.8, 5, 'gunm', 'brass'); R = [math.degrees(q) for q in e.to_track_quat('Z', 'Y').to_euler()]
                    m.shell(C, A, [(2, 0, 0, 2, 2, .8), (4, 0, 0, 2.9, 2.9, 1.1), (12, 0, 0, 3.4, 3.4, 1.3), (14.4, 0, 0, 2.5, 2.5, 1)], bv=.3, o=el, r=R, col=True); m.cyl(C, 'gold', el + e * 9, el + e * 10.4, 3.7, seg=8, bv=.15); m.cyl(C, 'gunm', el + e * 14, el + e * 17.4, 1.7, seg=12, bv=0)
                    sd = e.cross(Y).normalized(); nn = sd.cross(e); h = wr + e * 1.6; M = Matrix((sd, nn, e)).transposed(); q = lambda u, v, w: h + sd * u + nn * v + e * w; m.shell(C, 'gunm', [(0, 0, 0, 2.2, 1.9, .6), (1, 0, 0, 2.9, 2.4, .8), (4.4, 0, 0, 3, 2.5, .8), (5.2, 0, 0, 2.6, 2.1, .7)], bv=.2, o=h, r=[math.degrees(z) for z in M.to_euler()]); RR = [math.degrees(z) for z in M.to_euler()]
                    for j in range(4): m.box(C, A, q(-2.2 + j * 1.46, 0, 5.8), (1.3, 3.6, 1.9), RR, bv=.3); m.box(C, 'gold', q(-2.2 + j * 1.46, -.4, 6.9), (.8, 1.8, .6), RR, bv=.15); m.box(C, 'gunm', q(-2.2 + j * 1.46, 2.5, 4), (1.25, 1.3, 3.2), RR, bv=.25)
        D, g = wpn(m); shaft(m, D, g, 36, 40, 1, 'violet', 'gold')
        for s, L in ((-1, 26), (1, 12)):       # telescopic coil heads
            o = g + Y * s * (40 if s < 0 else 36); [m.cyl(D, 'gunm' if i % 2 else 'gold', o + Y * s * i * 2.6, o + Y * s * (i * 2.6 + (2.7 if i % 2 else 1.4)), 2.2 if i % 2 else 3.1, seg=14, bv=.15) for i in range(int(L * .75 / 2.6))]; q = o + Y * s * L * .75; m.cyl(D, 'violet', q, q + Y * s * L * .25, 3.6, 2.8, 8, bv=.4); m.cyl(D, 'glow', q - Y * s * .5, q + Y * s * .6, 3.75, seg=16, bv=0)
            for a in range(4): t = a * pi / 2 + pi / 4; d = V3((cos(t), 0, sin(t))); m.sweep(D, 'gold', [o + d * 2.6, o + Y * s * L * .3 + d * 5.2, q + d * 4.6, q + Y * s * L * .22 + d * 2.4], V3((-d.z, 0, d.x)), [1.2, 1.5, 1.4, .8], .8)
        m._obb(D, g - Y * 52, (3.6, 13, 3.6), Matrix.Identity(3))

    G.update({k: v for k, v in locals().items() if k.startswith('x_')})
