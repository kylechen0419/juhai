"""Pilot, small machines, ruined city. python props.py <outdir> <group>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero import *
def pilot():      # built ten times life size, scaled in the game
    m = Hero('pilot', 4, 2); mk = m.part; A, B, T, K = 'ivory', 'crimson', 'gold', 'suit'
    mk('pelvis', (0, 0, 9.6)); mk('torso', (0, 0, 10.8), 'pelvis'); mk('head', (0, 0, 15.6), 'torso')
    for s, x in (('L', 1), ('R', -1)):
        mk('thigh' + s, (x, 0, 9.4), 'pelvis'); mk('shin' + s, (x * 1.1, 0, 5), 'thigh' + s); mk('uarm' + s, (x * 2.25, 0, 14.6), 'torso'); mk('farm' + s, (x * 2.5, 0, 11.9), 'uarm' + s)
        c = 1.1 * x; m.loft('shin' + s, K, [(.8, c, .1, .5, .6, 2.4), (4, c, .1, .72, .85, 2.4), (5.2, c, 0, .7, .75, 2.4)], 14); m.loft('shin' + s, A, [(1.5, c, 0, .72, .85, 3), (3.4, c, 0, .92, 1.05, 3), (4.6, c, -.1, .8, .95, 3), (5.7, c, -.4, .4, .5, 3)], 16); m.box('shin' + s, T, (c, -1, 3.6), (.3, .2, 2), bv=.05); m.prism('shin' + s, B, [(-2.1, 0), (-1.9, .5), (-.4, 1.2), (.8, 1.2), (1, 0)], (c, 0, 0), 1.2, bv=.12)
        m.loft('thigh' + s, K, [(5, c, 0, .7, .75, 2.4), (9.6, x, 0, 1.02, 1.1, 2.4)], 14); m.loft('thigh' + s, A, [(6, c + x * .16, 0, .82, .95, 3), (8.4, x * 1.2, 0, 1.02, 1.15, 3)], 16); m.box('thigh' + s, B, (x * 2.1, 0, 7.6), (.4, 1, 1.5), bv=.1)
        u, f = 2.3 * x, 2.5 * x; m.loft('uarm' + s, K, [(11.9, f, 0, .5, .55, 2.4), (14.8, u, 0, .68, .7, 2.4)], 12); m.loft('uarm' + s, A, [(13.6, u + x * .24, 0, .9, 1, 3), (14.8, u + x * .14, 0, 1, 1.05, 3), (15.5, u, 0, .6, .7, 3)], 16); m.box('uarm' + s, T, (u + x * 1.1, 0, 14.5), (.15, .9, .5), bv=.05)
        m.loft('farm' + s, K, [(9.2, f, 0, .42, .46, 2.4), (12.1, f, 0, .55, .58, 2.4)], 12); m.loft('farm' + s, B, [(9.7, f, 0, .56, .62, 3), (11.6, f, 0, .7, .76, 3)], 14); m.box('farm' + s, K, (f, -.1, 8.7), (.6, .8, .9), bv=.15); m.box('farm' + s, 'visor', (f + x * .7, 0, 10.8), (.1, .3, .9), bv=0)
    m.loft('pelvis', K, [(8.8, 0, 0, 1.5, 1, 3), (10.8, 0, 0, 1.4, 1, 3)], 20); m.loft('pelvis', B, [(10.1, 0, 0, 1.75, 1.2, 3), (10.6, 0, 0, 1.7, 1.2, 3)], 20); m.box('pelvis', T, (0, -1.25, 10.35), (.7, .2, .5), bv=.05)
    m.loft('torso', K, [(10.8, 0, 0, 1.35, .95, 3), (13, 0, 0, 1.8, 1.15, 3), (15.4, 0, 0, 1.5, .95, 3), (15.8, 0, 0, .6, .6, 2)], 20); m.facet('torso', A, (0, -1.1, 13.7), X, Z, sym([(0, -1.7), (1.1, -1), (1.7, .7), (1.1, 1.6)]), .5, .6, T, col=False, tw=.1); m.ball('torso', 'visor', (0, -1.62, 13.9), .3, 2)
    for x in (-1, 1): m.cyl('torso', A, (x * .8, 1.6, 12), (x * .8, 1.5, 15), .62, .5, 14); m.cyl('torso', K, (x * .8, 1.7, 11.4), (x * .8, 1.6, 12), .55, .42, 14); m.cyl('torso', 'glow', (x * .8, 1.7, 11.35), (x * .8, 1.7, 11.45), .4, seg=12, bv=0)
    m.box('torso', B, (0, 1.4, 13.6), (1.2, .8, 2), bv=.1)
    m.loft('head', A, [(15.7, 0, 0, .75, .85, 2.6), (16.6, 0, 0, .98, 1.12, 2.4), (17.7, 0, .05, .9, 1.05, 2.3), (18.4, 0, .1, .45, .5, 2)], 22); m.loft('head', 'visor', [(16.55, 0, -.16, .86, 1.06, 2.6), (17.2, 0, -.16, .88, 1.08, 2.6)], 22); m.blade('head', [(0, -.9, 17.9), (0, .1, 18.8), (0, 1.4, 18.7)], X, [.5, .6, .05], B, None, .25)
    mk('gun', (-2.5, -.5, 8.7), 'farmR'); g = V3((-2.5, 0, 9)); m.box('gun', K, g + V3((0, -1.6, 0)), (.55, 4, .95), bv=.1); m.box('gun', A, g + V3((0, -1.4, .55)), (.6, 2.4, .3), bv=.06); m.cyl('gun', K, g + V3((0, -3, .1)), g + V3((0, -5, .1)), .22, seg=12); m.box('gun', 'visor', g + V3((0, -1.6, .75)), (.2, 1.4, .1), bv=0); m.box('gun', B, g + V3((0, .9, -.1)), (.45, 1.4, .7), bv=.1); m.box('gun', K, g + V3((0, -1.9, -.9)), (.35, .6, 1.1), (14, 0, 0), bv=.06); return m
def drone():
    m = Hero('drone', 4, 3); m.part('body'); m.part('rotor', (0, 0, 1.3), 'body')
    m.loft('body', 'bronze', [(-1.5, 0, 0, 1.5, 1.3, 2.4), (-1.2, 0, 0, 1.45, 1.25, 2.4), (.6, 0, 0, 1.05, .9, 2.4), (1.2, 0, 0, .5, .45, 2)], 22); m.loft('body', 'gold', [(-1.6, 0, 0, 1.62, 1.42, 2.4), (-1.3, 0, 0, 1.62, 1.42, 2.4)], 22); m.cyl('body', 'ink', (0, -.9, -.3), (0, -1.6, -.3), .62, .5, 16); m.cyl('body', 'glow', (0, -1.55, -.3), (0, -1.68, -.3), .36, seg=14, bv=0)
    for x in (-1, 1): m.blade('body', [(x * .9, 0, .2), (x * 2, -.2, .9), (x * 2.5, -.9, 2.1)], Y, [.8, .6, .05], 'ink', 'gold', .25)
    m.cyl('body', 'fire', (0, 0, -1.7), (0, 0, -1.5), .7, seg=14, bv=0); [m.sweep('rotor', 'gold', [(math.cos(a) * .3, math.sin(a) * .3, 1.4), (math.cos(a + .25) * 1.6, math.sin(a + .25) * 1.6, 1.5), (math.cos(a + .6) * 2.4, math.sin(a + .6) * 2.4, 1.5)], Z, [.3, .5, .05], .08) for a in (0, 2.094, 4.189)]; return m
def crawler():
    m = Hero('crawler', 4, 4); m.part('body', (0, 0, 1.4)); 
    for i in range(6): a = (30, 90, 150)[i % 3] * (1 if i < 3 else -1); r = math.radians(a - 90); d = V3((math.cos(r), math.sin(r), 0)); p = d * 1; m.part(f'leg{i}', (p.x, p.y, 1.4), 'body'); m.blade(f'leg{i}', [p + Z * 1.4, d * 1.9 + Z * 2.3, d * 2.7 + Z * 1.2, d * 3 + Z * 0], d.cross(Z), [.5, .55, .4, .06], 'ink', 'gold', .4)
    m.ball('body', 'bronze', (0, .2, 1.6), 1.3, 3, (1, 1.25, .75)); m.facet('body', 'verd', (0, .3, 2.1), X, V3((0, 1, 0)), sym([(0, -1.6), (1, -1), (1.2, .6), (0, 1.6)]), .6, .5, 'gold', col=False, tw=.12); m.ball('body', 'glow', (0, -1.35, 1.6), .36, 2)
    for x in (-1, 1): m.blade('body', [(x * .5, -1.2, 1.4), (x * 1, -2, 1.3), (x * .3, -2.8, 1.2)], Z, [.4, .4, .05], 'gold', None, .25)
    return m
def turret():
    m = Hero('turret', 4, 5); m.part('base'); m.part('gun', (0, 0, 1.6), 'base'); m.loft('base', 'bronze', [(0, 0, 0, 1.5, 1.5, 3), (.5, 0, 0, 1.4, 1.4, 3), (1.3, 0, 0, .8, .8, 2)], 24); m.loft('base', 'gold', [(.5, 0, 0, 1.5, 1.5, 3), (.7, 0, 0, 1.4, 1.4, 3)], 24)
    m.loft('gun', 'verd', [(1.1, 0, .2, .9, 1.2, 3), (2.4, 0, .2, 1, 1.3, 3), (2.9, 0, .2, .5, .7, 3)], 22); m.cyl('gun', 'ink', (0, -.8, 1.9), (0, -3.4, 1.9), .42, .34, 16); m.cyl('gun', 'gold', (0, -3, 1.9), (0, -3.5, 1.9), .5, .56, 16); m.cyl('gun', 'glow', (0, -3.4, 1.9), (0, -3.55, 1.9), .3, seg=12, bv=0)
    for x in (-1, 1): m.blade('gun', [(x * .8, -.4, 2.4), (x * 1.5, .2, 3.2), (x * 1.4, .6, 4.1)], (x * .3, 1, 0), [.6, .5, .05], 'gold', None, .25); m.ball('gun', 'glow', (x * .5, -1.05, 2.45), .16, 1)
    return m
def city():
    m = Hero('city', 32, 9); R = m.r
    for i, (w, d, h) in enumerate(((16, 14, 46), (20, 16, 34), (14, 14, 62), (22, 20, 26), (18, 14, 40))):
        p = f'b{i}'; m.part(p); m.box(p, 'facade', (0, 0, h / 2), (w, d, h), bv=.2)
        for z in range(8, h, 8): m.box(p, 'concrete', (0, 0, z), (w + .8, d + .8, .6), bv=.1)
        if i in (0, 2, 4):       # tiled, upswept roofs on the tall ones
            for k in range(3 if i == 2 else 1): f = 1 - k * .25; z = h + k * 5; m.loft(p, 'crimson', [(z, 0, 0, w * .78 * f, d * .78 * f, 6), (z + .7, 0, 0, w * .74 * f, d * .74 * f, 6), (z + 2, 0, 0, w * .5 * f, d * .5 * f, 5), (z + 4, 0, 0, w * .3 * f, d * .3 * f, 4)], 28); [m.blade(p, [(x * w * .5 * f, y * d * .5 * f, z + .6), (x * w * .66 * f, y * d * .66 * f, z + .9), (x * w * .74 * f, y * d * .74 * f, z + 3.4)], (y, -x, 0), [1, .8, .1], 'gold', None, .6) for x in (-1, 1) for y in (-1, 1)]; m.box(p, 'facade', (0, 0, z + 4), (w * .5 * f, d * .5 * f, 4)) if i == 2 and k < 2 else None
        else:
            for k in range(6): m.box(p, 'concrete', (R.uniform(-.4, .4) * w, R.uniform(-.4, .4) * d, h + 1), (R.uniform(1, 5), R.uniform(1, 5), R.uniform(1, 6)), (R.uniform(-16, 16), R.uniform(-16, 16), 0), bv=.1)
        for k in range(5): z = R.uniform(4, h * .5); s = R.choice([-1, 1]); m.box(p, R.choice(['glow', 'visor', 'lamp']), (s * (w / 2 + .9), R.uniform(-.3, .3) * d, z), (.35, 1.6, R.uniform(3, 7)), bv=.05); m.box(p, 'ink', (s * (w / 2 + .6), 0, z), (.3, 2, 1), bv=0)
    m.part('chunk'); m.box('chunk', 'facade', (0, 0, 0), (6, 5, 5), (10, 20, 5), bv=.3); m.box('chunk', 'concrete', (1, 1, 2.4), (6, 5, .6), (10, 20, 5), bv=.05); [m.cyl('chunk', 'rust', (x, 0, 0), (x * 1.3, 1, 4.6), .12, seg=6, bv=0) for x in (-2, -.7, 1.4)]
    m.part('rubble'); [m.box('rubble', R.choice(['facade', 'concrete', 'concrete']), (R.gauss(0, 6), R.gauss(0, 5), R.uniform(0, 2.4)), (R.uniform(2, 7), R.uniform(2, 6), R.uniform(1, 4)), [R.uniform(-40, 40) for _ in range(3)], bv=.15) for _ in range(34)]
    m.part('rock')
    n = 22; J = [R.uniform(.72, 1.2) for _ in range(n)]; bm = bmesh.new(); Q = [[bm.verts.new((math.cos(t / n * 6.283) * q * J[t] * R.uniform(.96, 1.04), math.sin(t / n * 6.283) * q * J[t], z)) for t in range(n)] for q, z in ((1.35, -.05), (1.12, .16), (1.0, .34), (.93, .36), (.9, .6), (.86, .63), (.8, .8), (.74, .97), (.6, 1))]
    for a, b in zip(Q, Q[1:]): [bm.faces.new((a[t], a[(t + 1) % n], b[(t + 1) % n], b[t])) for t in range(n)]
    bm.faces.new(Q[-1]); m._add('rock', 'rock', bm, Matrix())
    m.part('camp'); 
    for x, y, s in ((-5, 0, 1), (4, 3, 1.3), (0, -6, .9)): bm = bmesh.new(); v = [bm.verts.new(q) for q in ((x - 2 * s, y - 2.4 * s, 0), (x + 2 * s, y - 2.4 * s, 0), (x + 2 * s, y + 2.4 * s, 0), (x - 2 * s, y + 2.4 * s, 0), (x, y - 2.4 * s, 2.8 * s), (x, y + 2.4 * s, 2.8 * s))]; [bm.faces.new([v[i] for i in f]) for f in ((0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5))]; m._add('camp', 'cloth', bm, Matrix()); m.box('camp', 'lamp', (x + 2.4, y - 2.6, 1.3), (.35, .35, .5), bv=.05); m.cyl('camp', 'wood', (x + 2.4, y - 2.6, 0), (x + 2.4, y - 2.6, 1.1), .08, seg=6, bv=0)
    for i in range(9): m.box('camp', 'wood', (R.uniform(-9, 9), R.uniform(-9, 9), .5), (1, 1, 1), (0, 0, R.uniform(0, 90)), bv=.06)
    m.cyl('camp', 'rust', (8, -3, 0), (8, -3, 13), .2, .1, 8, bv=0); m.box('camp', 'fire', (8, -3, 13), (.4, .4, .4), bv=.05); return m
def street():     # what a climber runs past: shrines, trams and gods, all broken
    m = Hero('street', 8, 11); R = m.r
    p = 'lantern'; m.part(p)   # stone lantern, taller than a man
    m.box(p, 'stone', (0, 0, .25), (2, 2, .5), bv=.08); m.box(p, 'stone', (0, 0, .7), (1.4, 1.4, .5), bv=.08); m.cyl(p, 'stone', (0, 0, .9), (0, 0, 3), .36, .28, 8); m.box(p, 'stone', (0, 0, 3.15), (1.3, 1.3, .35), bv=.06); m.box(p, 'lamp', (0, 0, 3.75), (.72, .72, .8), bv=0)
    for x in (-1, 1):
        for y in (-1, 1): m.box(p, 'stone', (x * .42, y * .42, 3.75), (.18, .18, .95), bv=.02)
    m.loft(p, 'stone', [(4.2, 0, 0, 1.25, 1.25, 5), (4.4, 0, 0, 1.15, 1.15, 5), (4.95, 0, 0, .4, .4, 3)], 16); m.ball(p, 'stone', (0, 0, 5.15), .26, 1)
    p = 'gate'; m.part(p)      # broken memorial arch, a landmark to hook on
    for x, h in ((-7, 13), (-2.6, 15.5), (2.6, 15.5), (7, 7.5)): m.box(p, 'stone', (x, 0, h / 2), (1.3, 1.5, h), bv=.12); m.box(p, 'stone', (x, 0, .7), (2.1, 3.4, 1.4), bv=.2); m.box(p, 'crimson', (x, 0, h * .5), (1.36, 1.56, h * .42), bv=.05)
    m.box(p, 'stone', (0, 0, 11.6), (6.4, 1, 1.5), bv=.1); m.box(p, 'gold', (0, -.56, 11.6), (3.6, .12, 1), bv=.03); m.box(p, 'stone', (-4.9, 0, 9.8), (4.2, .9, 1.2), bv=.1); m.box(p, 'stone', (5.4, 1.6, .9), (5, .9, 1.2), (6, 14, 24), bv=.1)
    for x, w, z in ((0, 8.4, 14.6), (-5.6, 5, 12)):
        m.loft(p, 'crimson', [(z, x, 0, w * .56, 1.9, 6), (z + .35, x, 0, w * .54, 1.7, 6), (z + 1.5, x, 0, w * .4, .4, 5)], 24); m.box(p, 'gold', (x, 0, z + 1.6), (w * .82, .4, .4), bv=.08)
        for s in (-1, 1): m.blade(p, [(x + s * w * .5, 0, z + .2), (x + s * w * .6, 0, z + .7), (x + s * w * .64, 0, z + 1.9)], Y, [1.1, .7, .05], 'gold', None, .3)
    p = 'tram'; m.part(p)      # dead tram, tipped off its rails
    r = (0, 7, 0); m.box(p, 'rust', (0, 0, 1.75), (2.9, 13, 2.5), r, bv=.35); m.box(p, 'verd', (0, 0, 1.05), (3.02, 13.1, .9), r, bv=.1); m.box(p, 'ink', (0, 0, 3.15), (2.5, 12.4, .5), r, bv=.2)
    for k in range(7): m.box(p, 'visor' if k in (1, 4) else 'ink', (.12, -5 + k * 1.65, 2.25), (3.0, 1.25, .85), r, bv=.03)
    for y in (-6.52, 6.52): m.box(p, 'ink', (.12, y, 2.2), (2.1, .1, 1), r, bv=.02); m.box(p, 'glow' if y < 0 else 'rust', (.9, y, 1.1), (.4, .14, .3), r, bv=0); m.box(p, 'glow' if y < 0 else 'rust', (-.9, y, .95), (.4, .14, .3), r, bv=0)
    for y in (-4, 4): m.cyl(p, 'ink', (-1.4, y, .45), (1.4, y, .7), .5, seg=10)
    m.pipe(p, 'rust', [(0, 0, 3.3), (.4, 1.6, 4.6), (.2, -.4, 5.6)], .06, 5)
    p = 'bell'; m.part(p)      # one of the twelve bells, half swallowed
    N = 24; P = [(2.7, 0), (2.62, .5), (2.35, 1.3), (2.2, 2.6), (2.0, 3.8), (1.4, 4.5), (.3, 4.8)]; bm = bmesh.new(); A = [[bm.verts.new((math.cos(t / N * 6.2832) * q, math.sin(t / N * 6.2832) * q, z)) for t in range(N)] for q, z in P]
    for a, b in zip(A, A[1:]): [bm.faces.new((a[t], a[(t + 1) % N], b[(t + 1) % N], b[t])) for t in range(N)]
    bm.faces.new(A[-1]); T = Matrix.Translation((0, 0, .1)) @ Matrix.Rotation(math.radians(24), 4, 'Y'); m._add(p, 'verd', bm, T)
    q = lambda x, y, z: tuple(T @ Vector((x, y, z)))
    for z, rr in ((.45, 2.68), (2.5, 2.26), (3.7, 2.06)): m.pipe(p, 'gold', [q(math.cos(a / 20 * 6.2832) * rr, math.sin(a / 20 * 6.2832) * rr, z) for a in range(21)], .09, 5)
    for a in range(8): c, s = math.cos(a * .785), math.sin(a * .785); m.ball(p, 'gold', q(c * 2.3, s * 2.3, 1.9), .16, 1); m.ball(p, 'gold', q(c * 2.18, s * 2.18, 3.1), .16, 1)
    m.pipe(p, 'bronze', [q(-.6, 0, 4.6), q(-.5, 0, 5.4), q(.5, 0, 5.4), q(.6, 0, 4.6)], .2, 7)
    p = 'beast'; m.part(p)     # guardian beast on its plinth, half its face gone
    m.box(p, 'stone', (0, 0, .8), (3.4, 4.8, 1.6), bv=.15); m.box(p, 'stone', (0, 0, 1.7), (3, 4.4, .3), bv=.06); m.ball(p, 'stone', (0, .9, 3), 1.35, 2, (1, 1.15, 1)); m.ball(p, 'stone', (0, -.3, 4), 1.25, 2, (1, .9, 1.25))
    for x in (-1, 1): m.cyl(p, 'stone', (x * .7, -1.1, 1.8), (x * .65, -.8, 4.2), .42, .5, 8); m.box(p, 'stone', (x * .7, -1.45, 2.05), (.8, 1, .5), bv=.12); m.ball(p, 'stone', (x * 1.05, .9, 2.4), .75, 1, (.7, 1.3, 1))
    m.ball(p, 'stone', (0, -.95, 5.7), 1.15, 2, (1, 1, .95)); m.box(p, 'stone', (0, -1.95, 5.35), (1.2, .8, .7), bv=.15); m.box(p, 'ink', (0, -2.3, 5.05), (.9, .3, .16), bv=.02); m.ball(p, 'glow', (.48, -1.86, 5.95), .15, 1)
    for k in range(11): a = -.5 + k / 10 * 4.14; m.ball(p, 'stone', (math.cos(a) * 1.15, -.55 + .1 * (k % 2), 5.75 + math.sin(a) * 1.1), .36, 1)
    p = 'pole'; m.part(p)      # leaning power pole, cables down
    m.cyl(p, 'wood', (0, 0, -.5), (.9, 0, 11), .22, .15, 7); m.box(p, 'wood', (.8, 0, 10), (.2, 3.4, .22), (0, 5, 0), bv=.02); m.box(p, 'wood', (.72, 0, 9), (.2, 2.6, .22), (0, 5, 0), bv=.02); m.cyl(p, 'rust', (.95, .3, 7), (1.05, .3, 8.4), .34, seg=9)
    for y in (-1.5, 1.5): m.cyl(p, 'ivory', (.82, y, 10.1), (.84, y, 10.45), .09, seg=6, bv=0); m.pipe(p, 'ink', [(.84, y, 10.4), (1.6, y * 1.5, 7.4), (2.6, y * 2, 3), (3.6, y * 2.4, .15), (5.4, y * 2.1, .06)], .035, 4)
    m.box(p, 'lamp', (.75, -1, 8.3), (.4, .5, .2), bv=0)
    p = 'scree'; m.part(p)     # low heap of tiles and brick
    for _ in range(26): m.box(p, R.choice(['stone', 'concrete', 'crimson', 'rust']), (R.gauss(0, 1.8), R.gauss(0, 1.5), R.uniform(0, .5)), (R.uniform(.4, 1.8), R.uniform(.3, 1.4), R.uniform(.15, .7)), [R.uniform(-35, 35) for _ in range(3)], bv=.04)
    for x in (-1, .3, 1.4): m.cyl(p, 'rust', (x, .2, 0), (x * 1.6, R.uniform(-1, 1), R.uniform(1.4, 2.6)), .05, seg=5, bv=0)
    return m
if __name__ == '__main__':
    for n in sys.argv[2:]: m = globals()[n](); m.build(samples=20, dist={'city': 10, 'street': 3}.get(n, 1.5)); m.export(sys.argv[1])
