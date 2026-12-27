"""Heavy boxing robots: wide shoulders, thick forearms, square hydraulic boots, exposed joints. One chassis, twelve liveries.
python hero.py <outdir> <sun|bone|dragon|...> [out.blend] [--ao]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit2 import *
from shape import snapshot, reshape
X, Y, Z = V3((1, 0, 0)), V3((0, 1, 0)), V3((0, 0, 1))
# preview colour, metal, rough, light | what the game paints it with: texture layer, tint, metal factor
LIV = {   # race paint and bare metals. keep in step with PAINT in js/core.js
    'steel': ('metal', (.86, .88, .92), 1), 'gunm': ('metal', (.30, .32, .36), 1), 'chrome': ('metal', (1.25, 1.27, 1.32), 1.1), 'frame': ('metal', (.15, .155, .17), 1), 'mirror': ('metal', (.05, .05, .06), 1.1), 'gold': ('metal', (1.25, .78, .3), 1.2), 'dgold': ('metal', (.80, .50, .19), 1.1),
    'tread': ('bronze', (.9, .92, .98), 1), 'bronze': ('bronze', (1.15, 1.15, 1.15), 1), 'brass': ('metal', (.86, .52, .24), 1),
    'cwhite': ('bone', (1.0, 1.0, 1.02), 0), 'pearl': ('bone', (.98, .94, .95), 0), 'bwhite': ('bone', (.80, .78, .74), 0), 'ice': ('bone', (.86, .97, 1.08), 0),
    'carbon': ('patina', (.075, .08, .092), 1), 'black': ('patina', (.035, .036, .04), 1), 'orange': ('patina', (1.25, .30, .03), .6), 'yellow': ('patina', (1.2, .72, .04), .6), 'emer': ('metal', (.03, .92, .50), .8), 'crim': ('patina', (.78, .035, .04), .6), 'dred': ('patina', (.30, .025, .025), .7),
    'night': ('patina', (.05, .10, .30), 1.4), 'sea': ('patina', (.03, .22, .42), 1), 'tgrey': ('patina', (.36, .41, .45), 1), 'violet': ('metal', (.36, .10, .78), .75), 'olive': ('patina', (.42, .44, .38), .6), 'igrey': ('patina', (.17, .18, .20), 1), 'fred': ('patina', (.95, .07, .03), .7), 'rubber': ('sand', (.05, .05, .055), 0), 'hose': ('sand', (.05, .085, .09), 0), 'hosefit': ('metal', (.86, .88, .92), 1)}
SKIN.update({k: v for k, v in LIV.items() if v[0] != 'sand'}); MATS.update({k: (tuple(min(1, x * .7) for x in v[1]), .9 if v[0] == 'metal' else .2, .4, None) for k, v in LIV.items()}); MATS.update({'glow': ((1, .6, .2), 0, .5, (1, .42, .08)), 'ember': ((1, .3, .05), 0, .5, (1, .22, .03)), 'fire': ((1, .45, .1), 0, .5, (1, .3, .05)), 'plasma': ((.35, .8, 1), 0, .5, (.3, .75, 1)), 'hose': ((.03, .05, .055), 0, .7, None), 'rubber': ((.03, .03, .033), 0, .8, None), 'lamp': ((1, .7, .35), 0, .5, (1, .55, .2))})
STY = {}      # filled in by hero2.py
class Hero(M2):
    def warp(s, W):
        """reshape the whole body: move every vertex, joint, collider and marker through W(x, y, z)"""
        old = {k: v[0].copy() for k, v in s.parts.items()}
        for g in s.geo.values(): g[0][:] = [V3(W(*v)) for v in g[0]]
        for k, (pv, par) in list(s.parts.items()): s.parts[k] = (V3(W(*pv)), par)
        for c in s.col + s.pts:
            o = old[c['p']]; x, y, z = c['c']; q = o + V3((x, -z, y)); w = V3(W(*q)) - s.parts[c['p']][0]; c['c'] = [round(i, 3) for i in (w.x, w.z, -w.y)]
            if 'h' in c: k = [abs((V3(W(*(q + d))) - V3(W(*q))).length) for d in (X, Z, Y)]; c['h'] = [round(a * b, 3) for a, b in zip(c['h'], k)]
import dress as _d; _d.setup(globals())
sym = lambda P: P + [(-a, b) for a, b in reversed(P) if abs(a) > 1e-6]

# ---------- chassis, everything for the left side. A fight is seen from the side, so every part is drawn as a side view first:
# lean thigh, shin that flares to the ankle, knee and elbow drawn out to a point, chest thrown forward over a thin waist
def ridge(m, p, mt, secs, cx=0, bv=.22, s=-1, col=False):
    """armour with a keel down the middle. secs: (z, y of the keel, y of the corners, half width, y of the back[, how far the keel runs ahead in z])"""
    L = []
    for z, yf, ys, w, yb, *k in secs: L.append([V3((cx, yf, z + (k[0] if k else 0))), V3((cx + w, ys, z)), V3((cx + w * .82, yb, z)), V3((cx - w * .82, yb, z)), V3((cx - w, ys, z))])
    m.rings(p, mt, L, bv=bv)
    if col: A = [q for t in secs for q in (t[1], t[4])]; z0, z1 = secs[0][0], secs[-1][0]; W = max(t[3] for t in secs); m._obb(p, (cx, (min(A) + max(A)) / 2, (z0 + z1) / 2), (W * .85, (max(A) - min(A)) / 2 * .85, abs(z1 - z0) / 2), Matrix.Identity(3))
def flank(m, p, mt, x, P, th=.8, lean=0, bv=.3, under='', bolts=0, groove=0, inner=False, fill=None):
    """plate on the outer side of a limb, outline drawn in the side view (y, z)"""
    c = V3((x, 0, 0)); cy = sum(a for a, b in P) / len(P); cz = sum(b for a, b in P) / len(P)
    if inner: return m.plate(p, mt, (x, cy, cz), -Y, (-lean, 0, 1), [(cy - a, b - cz) for a, b in P], th, bv, .5, under=under, bolts=bolts, groove=groove, fill=fill)
    return m.plate(p, mt, (x, cy, cz), Y, (lean, 0, 1), [(a - cy, b - cz) for a, b in P], th, bv, .5, under=under, bolts=bolts, groove=groove, fill=fill)
# side outlines (y back, z up): what makes twelve shapes out of one skeleton
CALF = dict(
    sun=[(-2.8, 11), (1.2, 6), (9, 4.6), (12.4, 9.6), (10.6, 20), (6.6, 29), (.8, 32.4), (-2, 25)], bone=[(-3.6, 9), (-2.8, 5.8), (8, 5.8), (10, 8.4), (10, 21), (7.4, 24.6), (6.2, 31.4), (-1.8, 31.4), (-3.6, 25)],
    dragon=[(-2, 13), (2, 6.4), (6.6, 6), (8.4, 14), (14.6, 32), (6, 26), (.8, 31), (-1.8, 24)], king=[(-2.4, 9), (2, 4.6), (8, 5.4), (9, 18), (13.4, 41), (5.4, 31), (-.2, 33), (-2.2, 24)],
    flame=[(-4.4, 8.4), (-2.6, 5), (11, 4.8), (14, 9), (9, 16), (6.4, 28), (0, 31), (-2.8, 20)], lion=[(-2.8, 11), (1, 6), (7, 5.4), (8.6, 11), (15.6, 18.4), (8.6, 21), (13.6, 32), (5.4, 28), (0, 31.6), (-2.2, 24)],
    moth=[(-1.4, 10), (1, 4.4), (4.4, 4.8), (6, 16), (9.4, 39), (2.4, 29), (-1.2, 24)], mount=[(-5, 9.4), (-3.6, 6.6), (9, 6.6), (10.6, 9.4), (10.6, 25), (8, 28.6), (-3, 28.6), (-5, 25)],
    sakura=[(-3.4, 9.6), (-1.6, 4), (12.6, 2.6), (13.4, 5), (7, 19), (3.4, 31.6), (-.8, 31.6), (-2.2, 21)], phoenix=[(-1.8, 14), (2, 7.4), (11.6, 1.6), (13, 5), (7.6, 14.6), (15, 27), (5, 25), (0, 32)],
    asura=[(-3.2, 14), (0, 6.6), (7, 6.6), (10.6, 14), (8.2, 23), (3.6, 32), (-1.8, 29.6)], abyss=[(-4.4, 14), (-3, 8), (1, 5.4), (6.4, 5.6), (10, 9.4), (11, 15), (9.6, 22), (5.6, 28), (.6, 29.4), (-3, 25)])
FORE = dict(
    sun=[(-3.4, 52), (2, 49.6), (5.4, 55), (7.6, 65), (11.4, 77), (4.4, 73), (-1.4, 68.4), (-4.6, 61)], bone=[(-4.8, 52), (-3.6, 49.6), (4.8, 49.6), (6.8, 52.6), (6.8, 68), (4.4, 71.6), (-3, 71), (-5, 67)],
    dragon=[(-2.4, 52), (1.6, 49.4), (4, 57), (9.6, 72), (18, 84), (6, 75), (-1, 67.6), (-3.8, 60)], king=[(-3, 51), (1.8, 49), (5, 56), (8.6, 70), (12, 88), (4.4, 75), (-1.6, 70), (-4.2, 61)],
    flame=[(-5.2, 51), (-4, 48.6), (5, 48.6), (7.4, 53), (6, 66), (9, 74), (2, 73), (-4, 69)], lion=[(-3.4, 51), (2, 49), (5.6, 54), (12.6, 60), (7, 63), (13.6, 73.6), (5.6, 71), (-1.4, 69.4), (-4.8, 60)],
    moth=[(-1.8, 51), (1.4, 48.6), (3.2, 57), (6.4, 72), (14.6, 92), (3.4, 74), (-1.4, 67), (-3, 59)], mount=[(-6, 52), (-4.6, 49), (5.6, 49), (7.6, 52), (7.6, 67), (5, 71), (-4, 71), (-6, 67)],
    sakura=[(-3, 53), (-1, 50.6), (6.6, 48), (12.4, 52.4), (9.6, 63), (5.4, 72.4), (-1.4, 69), (-3.8, 61)], phoenix=[(-2.6, 52), (1.6, 49.6), (4.4, 57), (12, 66), (6.8, 67.4), (15, 80), (3.6, 73), (-1.6, 68), (-3.8, 60)],
    asura=[(-3.6, 55), (0, 49.6), (4.4, 55), (7, 63), (5.8, 73.6), (.4, 70.6), (-4.4, 65)], abyss=[(-5.2, 57), (-4, 51.6), (0, 49), (4.6, 50.4), (7, 55), (7.4, 62), (5, 68.6), (.4, 71), (-4, 67)])
SKIRT = dict(
    sun=[(-5, 62.6), (2, 65.4), (7.4, 62), (10.4, 51.6), (5, 48.6), (.2, 53.6), (-3.8, 55.4)], bone=[(-5, 64), (5, 64), (6.4, 60), (5, 52), (-3.6, 52), (-5.4, 56)], dragon=[(-3.4, 62.4), (2.4, 64.6), (6, 61), (14, 48), (5.6, 51), (.6, 54.6), (-2.6, 57)], king=[(-4.6, 63), (3, 66), (8, 61), (11, 43), (6, 46), (1, 51), (-4, 54)],
    flame=[(-6, 63), (6, 64), (7.6, 59), (6.4, 50.6), (-4, 50.6), (-6.4, 55)], lion=[(-4.4, 63), (3, 65), (7, 61), (12.4, 55), (7, 54.6), (8.6, 47.4), (1, 51.4), (-3.4, 55)], moth=[(-2.6, 62), (2, 64.6), (5, 60), (9.6, 41), (2.6, 49), (-1.6, 55)], mount=[(-7, 64), (7, 64), (8, 60), (8, 51.4), (6, 49.4), (-6, 49.4), (-8, 53)],
    sakura=[(-5, 63.4), (4.4, 65), (8.6, 58), (13, 45.6), (-1, 47), (-5.6, 53)], phoenix=[(-3.4, 62.6), (2.6, 65), (7.6, 62), (17, 50.6), (7, 53), (.8, 51.6), (-3, 56)], asura=[(-5, 62), (0, 65.6), (5.6, 62), (7.6, 54), (1.4, 46.6), (-5, 53.4)], abyss=[(-5.4, 61), (-2, 64.6), (4, 64.6), (7.4, 61), (7.6, 54), (4, 49.6), (-3, 49.6), (-6, 54)])
def signal(m, p, at, P, kind, A, B):
    """the light or fitting let into a side plate, laid along the plate's own long axis"""
    n = len(P); cy = sum(a for a, b in P) / n; cz = sum(b for a, b in P) / n; Q = [(a - cy, b - cz) for a, b in P]; xx = sum(a * a for a, b in Q); zz = sum(b * b for a, b in Q); xz = sum(a * b for a, b in Q); t = math.atan2(2 * xz, xx - zz) / 2; e = (math.cos(t), math.sin(t)); e = e if e[1] > 0 else (-e[0], -e[1]); k = (-e[1], e[0]); L = math.sqrt(max(xx, zz) / n) * 1.05; g = lambda u, v, h=0: at(e[0] * u + k[0] * v, e[1] * u + k[1] * v, h)
    if kind == 'slit': m.lamp(p, [g(-L * .75, .2), g(L * .85, 0)], X, [.9, .3], .4)
    elif kind == 'bars': [m.lamp(p, [g(-L * .5 + i * L * .42, -1.5 - i * .1), g(-L * .2 + i * L * .42, 1.5 - i * .3)], X, .6, .4, e=.35) for i in range(3)]
    elif kind == 'chev': [m.sweep(p, 'glow', [g(-L * .55 + i * L * .4, -1.5), g(-L * .25 + i * L * .4, 0), g(-L * .55 + i * L * .4, 1.5)], X, .75, .5) for i in range(3)]
    elif kind == 'port': c = g(-L * .1, 0); m.cyl(p, 'steel', c - X * .3, c + X * .6, 2.1, 1.9, 20, bv=.1); m.cyl(p, 'glow', c + X * .4, c + X * .75, 1.25, seg=16, bv=0); m.bolt(p, [c + V3((.5, math.cos(a) * 1.62, math.sin(a) * 1.62)) for a in [i * 1.047 for i in range(6)]], X, .2)
    elif kind == 'vent': c = g(0, 0, .1); m.louvre(p, c, Y, V3((0, *e)) if abs(e[1]) > .5 else Z, 3, L * 1.1, 4)
    elif kind == 'gem': m.plate(p, 'glow', g(0, 0), Y, Z, [(-1, 0), (0, -2.6), (1, 0), (0, 2.6)], .5, .2, .3, under=B if B != A else 'frame')
    elif kind == 'edge': m.sweep(p, 'glow', [g(-L * .95, -1.2, .05), g(0, -1.5, .05), g(L * 1.2, -.5, .05)], X, [.5, .7, .1], .3)
def trim(m, p, at, P, q, A, B):
    """heavy plates carry a frame of rivets, hazard paint or a painted field so no big face stays blank"""
    n = len(P); cy = sum(a for a, b in P) / n; cz = sum(b for a, b in P) / n; k = q['sig']; N = q['name']
    ring = lambda d, per: [at((a + (a2 - a) * j / per) - cy, (b + (b2 - b) * j / per) - cz) for (a, b), (a2, b2) in zip(inset(P, d), inset(P, d)[1:] + inset(P, d)[:1]) for j in range(per)]
    if k == 'port': m.bolt(p, ring(1, 2), X, .32); q2 = ring(2.1, 1); m.tube(p, B, q2 + q2[:1], .42, 6, 1)
    elif k == 'vent': m.bolt(p, ring(.95, 1), X, .36); a, b = min(P, key=lambda v: v[1]); m.hazard(p, at(.3, (b - cz) * .66, .02), Y, Z, 7, 2.2, 4, 'yellow' if N == 'mount' else B, 'black' if N == 'mount' else A); m.plate(p, B, at(.2, max(v[1] for v in P) * .62 - cz * .62, .0), Y, Z, [(-3.6, -1.1), (3.6, -1.1), (2.8, 1.1), (-2.8, 1.1)], .4, .15, .2, under=None)
    elif k == 'bars': m.bolt(p, ring(1, 1), X, .3)
def boot(m, q, A, B, T):
    F, c = 'footL', 7.6; k = q.get('leg', 1)
    m.keel(F, 'rubber', [(-10.8, 0, 2.4), (-10.8, .9, 2.5), (6.6, .9, 2.7), (6.6, 0, 2.6)], c, 0); [m.box(F, 'rubber', (c, -9.6 + i * 2.6, .5), (5.9, 1.2, 1), bv=0) for i in range(7)]
    if q['name'] in ('mount', 'bone', 'abyss', 'flame'):      # square safety boots for the heavies
        m.keel(F, A, [(-11, 1, 2.3), (-11.4, 3.2, 2.4), (-9, 5, 2.4), (-4.2, 6, 2.3), (-3.6, 1, 2.6)], c, .35, col=True); m.keel(F, 'steel', [(-12, .9, 2), (-12.3, 3, 2.1), (-11, 4, 2.15), (-9.4, 4.4, 2.2), (-9.6, .9, 2.5)], c, .3); m.plate(F, B, (c, -6.4, 5.6), X, (0, .94, .34), sym([(1.7, -1.6), (1.7, 1.8)]), .45, .2, .4, bolts=1)
    else:
      for e in (-1, 1): m.keel(F, A, [(-13, 1, .45), (-12.4, 2, .6), (-8.6, 3.9, 1.15), (-4.4, 5, 1.3), (-3.8, 1, 1.35)], c + e * 1.42, .2, col=e < 0); m.keel(F, 'steel', [(-13.5, .9, .3), (-12.9, 1.7, .45), (-11, 2.3, .8), (-11, .9, .9)], c + e * 1.42, .1)      # two toes, drawn out to a wedge
    m.keel(F, 'gunm', [(-4.6, 1, 2.3), (-4.4, 5, 2.1), (-1.6, 7, 1.7), (3, 7, 1.7), (6, 4, 2), (6.6, 1, 2.2)], c, .25, col=True)
    m.keel(F, B, [(3.4, 1, 2.1), (3.2, 5.6, 1.9), (5.6, 6.8, 1.4), (9.4, 5, .6), (8.6, 2.6, .9), (7, 1, 1.7)], c, .25)      # heel spur
    ridge(m, F, B, [(4.2, -7, -5.2, 2.6, -4, -1), (6.4, -5.2, -3, 2.5, -2.2), (9.6, -3.9, -1.9, 1.7, -1.4, 1.2)], c, .18)      # instep guard
    for e in (-1, 1): m.plate(F, A, (c + e * 2.55, 1.6, 3), (0, e, 0), (e * -.12, 0, 1), [(a * e, b) for a, b in ((-5.6, -1.9), (4.2, -1.9), (3, 1.6), (.4, 3.6), (-2.6, 1.8))], .55, .2, .3); m.ram(F, (c + e * 2.2, -2.6, 3.4), (c + e * 1.9, .4, 8), .5)
    m.drum(F, (c, 1.4, 7), X, 1.9, 5.2)
def shank(m, q, A, B, T):
    S, c = 'shinL', 7.6; k = q.get('leg', 1)
    m.cyl(S, 'frame', (c, 1.2, 8), (c, .2, 35), 1.7, 2.1, 12, bv=0); m._obb(S, (c, .8, 21), (2.2, 2.4, 14), Matrix.Identity(3))
    m.shell(S, 'gunm', [(8.6, c, .8, 3.3 * k, 3.9, 1.3), (16, c, .6, 3.1 * k, 3.7, 1.3), (27, c, .3, 2.7 * k, 3.1, 1.1), (32.4, c, 0, 2.3, 2.5, .9)], bv=.2, col=True)
    ridge(m, S, A, [(7.8, -8.6, -3.2, 5.3 * k, -1, -2.6), (10.4, -8.8, -3.4, 5.4 * k, -.8, -1.6), (20, -6.8, -3.2, 4.1 * k, -1), (27.4, -5.8, -3, 3.1 * k, -1.2, 1.2), (31, -4.7, -2.6, 2.1 * k, -1.4, 2.4)], c, .3)      # greave, one long wedge
    ridge(m, S, B, [(12.4, -8.9, -7, 1.15, -6.2, -1.6), (20.4, -7.5, -5.8, 1.3, -5), (27.6, -6.4, -4.8, 1, -4, 1.8)], c, .14)
    P = CALF[q['name']]; at = flank(m, S, A, c + 4.2 * k, P, 1.1, -.075, .38); inn = inset(P, 1.9 if q['sig'] in ('slit', 'chev', 'bars') else 1.3)
    if q['sig'] in ('slit', 'chev', 'bars'): at = flank(m, S, B if q['sig'] == 'chev' else 'gunm', c + 5.1 * k, inn, .45, -.075, .2, under=None)
    signal(m, S, at, P, q['sig'], A, B); trim(m, S, at, P, q, A, B)
    if q['name'] == 'mount':        # crawler track running round the shin
        P = CALF['mount']; H = [(a * 1.03 + .1, b) for a, b in P]; m.rings(S, 'frame', [[V3((c + x, *p)) for p in inset(H, .1)] for x in (4.1, 7.6)])
        for (a, b), (a2, b2) in zip(H, H[1:] + H[:1]):
            L = math.hypot(a2 - a, b2 - b); n = max(1, round(L / 2.1)); t = math.degrees(math.atan2(b2 - b, a2 - a))
            for i in range(n): g = (i + .5) / n; m.box(S, 'tread', (c + 5.9, a + (a2 - a) * g, b + (b2 - b) * g), (4, L / n * .74, 1.1), (t, 0, 0), bv=.12)
        for y, z, R in ((-1.6, 13, 3), (6.6, 13, 3), (2.6, 22.6, 3.6)): m.drum(S, (c + 5.4, y, z), X, R, 4.8, 'gunm', B)
    flank(m, S, A, c - 3.7 * k, [(-2.6, 11), (1.4, 7.4), (6.4, 6.6), (7.6, 12), (6, 23), (1, 29), (-1.8, 24)], .7, -.06, .3, inner=True)
    for e in (-1, 1): m.ram(S, (c + e * 1.5, 5, 30.6), (c + e * 1.5, 5.4, 17), 1.05, .6)
    m.nozzle(S, (c, 6, 13.4), (0, .34, -1), 2.1, 4.6)
    m.drum(S, (c, -.4, 36), X, 2.7, 6.6)
    ridge(m, S, T, [(30.4, -6.4, -4.2, 1.9, -2.6, -2.4), (35, -8, -4.8, 2.9, -3, -.6), (38.6, -7.8, -4.4, 2.5, -2.8, 1.4), (41.4, -5.8, -3.6, 1.2, -2.6, 3)], c, .25, col=True)      # knee, drawn up to a point
    m.plate(S, 'steel', (c + 3.4, -1.2, 36.2), Y, Z, [(-3.4, -1.6), (.4, -2.6), (2.6, 0), (.4, 2.6), (-3, 2.4)], .5, .2, .3, under=None)
    m.tube(S, 'rubber', [(c - 2.4, 3.4, 33), (c - 3.4, 4.6, 27), (c - 2.6, 4.8, 19)], .45, 6, 4, .9, 'steel')
def thigh(m, q, A, B, T):
    H, h = 'thighL', 7.0; k = q.get('leg', 1); m._obb(H, (h, -.2, 47), (2.4, 2.6, 11), Matrix.Identity(3))
    m.drum(H, (6.7, 0, 58), X, 3.2, 6.6); m.cyl(H, 'frame', (6.6, 0, 57), (7.4, -.3, 37), 2.3, 1.9, 12, bv=0)
    m.shell(H, 'gunm', [(41, h + .2, 0, 2.5 * k, 2.7, 1), (47, h, .1, 2.9 * k, 3.3, 1.2), (54, h - .1, .2, 2.7 * k, 3.1, 1.1)], bv=.2, col=True)
    ridge(m, H, A, [(41, -5.2, -2.7, 2.7 * k, 0, 1.8), (44, -5.8, -3, 3.2 * k, .4, 1), (51, -6.2, -3.2, 3.6 * k, 1), (55.6, -5, -2.8, 2.9 * k, .8, -1.2)], h, .3)
    flank(m, H, B, h + 3.3 * k, [(-3.2, 43.6), (1.6, 41), (4.2, 45), (4.6, 53.6), (1.4, 56.2), (-1.8, 53)], .85, 0, .3); flank(m, H, A, h + 4.1 * k, [(-1.6, 45.4), (1.4, 43.8), (2.8, 46.4), (3, 51), (.6, 50.4)], .4, 0, .16, under=None)
    flank(m, H, A, h - 3 * k, [(-2.4, 44), (1.6, 42.6), (3.4, 46), (3.4, 52), (-1.4, 53)], .5, 0, .2, inner=True)
    m.ram(H, (h, 4.4, 54.4), (h + .3, 3.6, 38.6), 1.15); m.ram(H, (h + 1.8, 3.6, 52), (h + 1.8, 3.2, 39.6), .6)
def hips(m, q, A, B, T):
    P = 'pelvis'
    m.shell(P, 'gunm', [(55.4, 0, 0, 2.8, 3, 1), (58, 0, 0, 3.8, 4.2, 1.4), (62, 0, 0, 6.2, 4.6, 1.7), (64, 0, 0, 4.6, 3.8, 1.3)], col=True)
    ridge(m, P, A, [(52.6, -5.2, -4.4, .7, -2, -1.4), (57, -7.2, -4.8, 2.3, -2.4, -.8), (61.4, -7.8, -4.6, 3.1, -2.6), (64.2, -6, -4, 2.6, -2.6, .8)], 0, .28, col=True); m.lamp(P, [(0, -7.7, 57.4), (0, -7.9, 61)], (0, -1, 0), .5, .5)
    m.plate(P, A, (0, 4.8, 60), -X, (0, .12, 1), sym([(.8, -7.4), (2.8, -1.6), (3.4, 2.4), (1.6, 3.8)]), 1, .35, .5); m.louvre(P, (0, 6.1, 61), -X, Z, 3, 2.4, 3)
    for x in (-1, 1):
        with m.side(x):
            m.plate(P, B, (6, -5.2, 60), (1, .34, 0), (0, -.16, 1), [(-2, 3.4), (3.4, 2.4), (4, -1.6), (1.4, -8.8), (-.9, -6.6), (-2.6, -1)], .95, .35, .45); m.plate(P, T, (6.4, -6.2, 60.4), (1, .34, 0), (0, -.16, 1), [(-1.3, 2.2), (2.4, 1.3), (2.6, -.6), (-1.2, .2)], .35, .14, .2, under=None)
            K = SKIRT[q['name']]; flank(m, P, A, 10.4, K, 1.2, -.26, .4, bolts=2 if q['sig'] in ('vent', 'port') else 0); flank(m, P, B, 11.5, inset(K, 1.7), .4, -.26, .18, under=None)      # side skirt swept back
            m._obb(P, (10.4, 1, 57.4), (.8, 4.6, 5.4), Matrix.Identity(3)); m.plate(P, B, (5.4, 5, 60.4), (-1, .3, 0), (0, .16, 1), [(-3.4, 2), (1.8, 3), (2.6, -1.6), (.2, -8.6), (-2.4, -5.6)], .8, .3, .4)
            m.ram(P, (7.6, 2.8, 63.6), (8.8, 2.4, 55), .5)
def waist(m, q, A, B, T):
    C = 'torso'
    for i in range(5): z = 63 + i * 2.5; w = 3.3 + i * .22; m.shell(C, ('rubber', 'gunm')[i % 2], [(z, 0, .6, w, 2.9, 1.2), (z + .5, 0, .6, w + .4, 3.2, 1.3), (z + 1.8, 0, .6, w + .4, 3.2, 1.3), (z + 2.4, 0, .6, w, 2.9, 1.2)], bv=0)
    m._obb(C, (0, .6, 70), (3.6, 3.2, 7), Matrix.Identity(3))
    for i, (z, w) in enumerate(((66.2, 2), (69.8, 2.5), (73.4, 3.1))): ridge(m, C, (B, A, B)[i], [(z - 1.6, -4.3 - i * .5, -3.2 - i * .4, w * .8, -2, -1.2), (z, -4.9 - i * .5, -3.4 - i * .4, w, -2, -.9), (z + 1.6, -4.5 - i * .5, -3.2 - i * .4, w * .9, -2, -.6)], 0, .2)
    for x in (-1, 1):
        with m.side(x): m.ram(C, (6.2, -3.6, 77.6), (4.6, -2.4, 63.6), .8, .5); m.ram(C, (7, 2.8, 77.6), (5.2, 2.8, 63.4), .9, .5); m.tube(C, 'rubber', [(5, 5.4, 79), (5.4, 5.6, 73), (4, 4.8, 67), (3.2, 4.2, 63)], .55, 6, 4, 1, 'steel')
def chest(m, q, A, B, T):
    """a prow over a thin waist: two hard facets that meet on the centre line, an air intake under each"""
    C = 'torso'; k = q.get('chest', 'boxer'); r = k == 'race'
    m.shell(C, 'gunm', [(75, 0, .6, 5, 3.6, 1.5), (80, 0, .4, 7.6, 5, 2), (87, 0, .4, 11.2, 6, 2.5), (93.6, 0, .8, 10.4, 5.6, 2.3), (96.4, 0, 1, 6.6, 4.2, 1.7)], col=True)
    for x in (-1, 1):
        with m.side(x):
            m.cyl(C, 'gunm', (10, .4, 91), (15.6, .4, 91), 3, seg=18, bv=.2, col=True); m.cyl(C, 'chrome', (12.6, .4, 91), (13.6, .4, 91), 3.3, seg=20, bv=0)
            if k == 'none': continue
            f, g = V3, (lambda P, mt, bv=.3: m.rings(C, mt, [[V3(a) for a in P[0]], [V3(a) for a in P[1]]], bv=bv))
            # the breast facet: a slab between an outer and an inner outline
            o = [(.5, -13, 79.6), (7, -9.4, 82), (13.4, -4.4, 87.6), (14, -3, 93), (7.6, -7, 95.4), (.5, -10.2, 91.6)] if not r else [(.5, -13.8, 80.6), (3.6, -11.4, 75.6), (11.4, -5.4, 85.6), (13.8, -2.8, 94), (6.8, -7, 93.6), (.5, -10.4, 88.6)]
            n = (V3(o[1]) - V3(o[0])).cross(V3(o[4]) - V3(o[0])).normalized(); c = sum((V3(a) for a in o), V3()) / 6; b = [V3(a) + (c - V3(a)) * .05 + V3((-.6, 5, .3)) for a in o]; t = [V3(a) + (c - V3(a)) * .07 for a in o]; e = [V3(a) + V3((0, .55, 0)) for a in o]; m.rings(C, A, [b, e, t]); m._obb(C, c + Y * 2.4, (5.6, 2.6, 5.6), Matrix.Identity(3))
            w = [V3(a) + (c - V3(a)) * u + n * h for a, u, h in zip(o, (.3, .3, .3, .3, .3, .3), (.02,) * 6)]
            m.plate(C, B, (8.2, -7.2, 88.6), (1, .78, 0), (.12, .22, 1), [(-1.2, -5), (.2, -5.6), (3.4, 1.8), (2.6, 3.6), (1, 3.4)], .4, .14, .8, under=None)      # one slash of colour, the rest stays calm
            # collar wedge, standing up beside the neck
            m.plate(C, B, (6.6, -5, 95.2), (1, .3, .06), (0, .8, 1), [(-4.2, -2.4), (5.4, -2.6), (7, .4), (3, 2.6), (-3.6, 3.4)], 1, .35, .6); m.plate(C, T, (4.4, .6, 97.6), (.24, 1, 0), (.5, 0, 1), [(-4.6, -1.4), (4.6, -1.4), (5.6, 2.6), (1, 3.4), (-3, 1.4)], .7, .25, .4)
            # intake under the breast, ribs below it
            m.louvre(C, (8.4, -6.8, 80), (1, .55, .3), (0, -.3, 1), 6, 3, 4, 'black', 'steel', 1); m.plate(C, B, (6.2, -5.6, 76.4), (1, .36, .25), (0, -.4, 1), [(-4, 1.6), (4.8, 2), (2.6, -2.2), (-2, -3.8), (-4, -2.4)], .9, .3, .5)
            flank(m, C, B, 11.2, [(-5.4, 82.6), (2.4, 78.4), (6, 83), (5.4, 89.6), (-3.4, 88.6)], .9, .26, .35); m.lamp(C, [(12.9, -2.6, 83.6), (13.6, 2.4, 86)], (1, 0, -.2), .5, .4)
            m.plate(C, A, (6.4, 6.6, 89.4), (-1, -.26, 0), (0, -.12, 1), [(-6, 3), (3.4, 5), (4.8, -2), (1, -9), (-3, -6)], 1, .35, .6)        # shoulder blade
    if k != 'none':
        w = q.get('core', 'bar'); ridge(m, C, 'frame', [(75.6, -8.2, -7, 1, -4, -1.6), (80, -13, -10.6, 1.7, -5), (92, -11, -9, 2.2, -5), (95.4, -7.8, -6.4, 1.8, -4, .6)], 0, .2)
        if w == 'bar': [m.sweep(C, 'glow', [(-1.7, -12 + i * .42, 84.6 + i * 2.5), (0, -13.3 + i * .42, 83.5 + i * 2.5), (1.7, -12 + i * .42, 84.6 + i * 2.5)], (0, -1, .1), .85, .6) for i in range(4)]
        elif w == 'disc': m.cyl(C, 'steel', (0, -11, 87), (0, -13, 86.8), 3, 2.7, 24, bv=.15); m.cyl(C, 'glow', (0, -12.8, 87), (0, -13.3, 86.9), 2, 1.8, 24, bv=0); [m.box(C, 'frame', (0, -13.3, 86.9), (.5, .4, 4.2), (0, i * 60, 0), bv=0) for i in range(3)]
        elif w == 'slit': m.sweep(C, 'glow', [(0, -11, 79.6), (0, -13.4, 83), (0, -11.3, 92)], X, [.3, 1.1, .5], [1.1, 1.1, .8])
    m.shell(C, 'gunm', [(77, 0, 7, 3.6, 1.8, .8), (79, 0, 7.2, 4.6, 2.2, 1), (92, 0, 7.4, 5, 2.4, 1.1), (94, 0, 7, 3.8, 1.8, .8)], col=True)        # power pack, narrow enough to stay out of the wings
    for x in (-1, 1):
        with m.side(x): m.louvre(C, (2.4, 9.8, 88.4), -X, Z, 3.2, 5.6, 4); m.nozzle(C, (2.3, 8.8, 81.4), (0, .8, -1), 1.5, 3, hot='glow')
def arm(m, q, A, B, T):
    U, F, D = 'uarmL', 'farmL', 'handL'; a, e, w = 17, 19.6, 20; k = q.get('arm', 1)
    m.ball(U, 'gunm', (a, .4, 91), 3.7, 2, col=True); m.cyl(U, 'frame', (a + .2, .4, 90), (e, .8, 71), 2.2, 1.8, 12, bv=0); m._obb(U, ((a + e) / 2, .6, 79), (2, 2.2, 9), Matrix.Identity(3))
    m.shell(U, 'gunm', [(74.4, e - .3, .7, 2.3, 2.5, .9), (80, e - 1, .6, 2.6, 3, 1.1), (86, e - 1.8, .5, 2.4, 2.8, 1)], bv=.2, col=True)
    ridge(m, U, A, [(74.8, -3.9, -2.4, 2.4, 1, 1.4), (77.4, -4.7, -2.6, 2.9, 1.4, .8), (85, -4.6, -2.4, 2.8, 1.4)], e - 1.1, .25); flank(m, U, B, e + 1.5, [(-2.6, 76.6), (1.2, 74), (3.8, 77.6), (3.4, 85), (-2, 85)], .8, -.1, .28)
    m.ram(U, (a + 1.2, 4.4, 86), (e - .4, 3.8, 72.4), .95)
    m.drum(F, (e, .8, 70), X, 2.7, 6.2)
    m.shell(F, 'gunm', [(48.4, w, 0, 2.3, 2.6, .9), (50, w, 0, 2.8, 3, 1), (58, w, .1, 3 * k, 3.4 * k, 1.2), (66.6, w - .2, .4, 2.8 * k, 3.2 * k, 1.1)], bv=.2, col=True)
    ridge(m, F, A, [(50.2, -5.4, -2.8, 3.7 * k, .2, -2), (53, -5.8, -3, 3.8 * k, .4, -1), (62, -7.4, -3.4, 4.4 * k, .8, .8), (67.6, -5.6, -3, 3.3 * k, .6, 2.6)], w, .3)      # gauntlet
    P = FORE[q['name']]; at = flank(m, F, A, w + 3.6 * k, P, 1.3, .05, .42); m._obb(F, (w + 3.8 * k, 1, 60), (.8, 4, 9), Matrix.Identity(3)); flank(m, F, B, w + 4.95 * k, [(a * .9 + .2, b * .86 + 8) for a, b in inset(P, 1.6)], .5, .05, .2, under=None) if q['sig'] in ('chev', 'edge', 'gem') else None; signal(m, F, (lambda u, v, h=0: at(u, v, h + .55)) if q['sig'] in ('chev', 'edge', 'gem') else at, P, q['sig'], A, B); trim(m, F, at, P, q, A, B)       # forearm guard, its tail runs past the elbow
    flank(m, F, A, w - 3 * k, [(-2.4, 52), (2, 51.4), (3.8, 57), (3.4, 65), (-2.6, 65)], .6, 0, .22, inner=True)
    m.ram(F, (w, 4.6 * k, 54.6), (e, 3.6, 69), 1.1); m.nozzle(F, (w, 5.4 * k, 64.6), (0, .55, 1), 1.3, 3)
    # five-fingered steel fist closed round a grip that runs along Y
    m.shell(D, 'gunm', [(43.6, w + .5, -.6, 1.3, 2.2, .5), (45.4, w + .4, -.6, 1.9, 2.8, .7), (48.6, w, -.3, 1.9, 2.4, .8)], col=True); m.plate(D, A, (w + 2.1, -.6, 46.4), Y, Z, [(-2.9, -1.4), (0, -2.6), (2.7, -1.6), (2.2, 2.6), (-2, 2.6)], .8, .28, .4)
    for i in range(4):
        y = -2.75 + i * 1.36; m.box(D, 'gunm', (w + 1.6, y, 43.3), (1.6, 1.22, 2.2), (0, -10, 0), bv=.24); m.box(D, B, (w + 2.35, y, 44), (.8, 1.05, 1.5), (0, -10, 0), bv=.22); m.box(D, 'gunm', (w - .1, y, 41.6), (3, 1.14, 1.35), bv=.2); m.box(D, 'gunm', (w - 2, y, 42.7), (1.2, 1.16, 2.3), (0, 8, 0), bv=.2)
    m.box(D, 'gunm', (w - 1.5, -3.4, 45), (1.6, 1.5, 3.4), (24, 0, 0), bv=.26)
GEM = dict(     # front outline (x out, z up) and the side sections (y, scale)
    sun=([(-3.4, -2.4), (5.4, -4), (8.6, .6), (7.4, 5.4), (1.4, 8), (-3.4, 5.6)], ((-9.4, .34), (-5.4, 1), (5.6, 1), (10.6, .4))), bone=([(-3.6, -3.4), (5.6, -4.4), (7.6, -1), (7, 4), (3, 7), (-3.4, 5.6)], ((-8.4, .66), (-6.4, 1), (6.4, 1), (8.4, .66))),
    dragon=([(-3, -1.6), (4, -4.4), (11.4, 4.6), (3, 6), (-3, 4.6)], ((-9.6, .2), (-3.6, 1), (4, 1), (12, .16))), king=([(-3.4, -2.6), (4.6, -4.6), (7.6, 1), (11.4, 12.4), (2.4, 7.4), (-3.2, 5.4)], ((-8.6, .3), (-4.4, 1), (4.4, 1), (9, .3))),
    flame=([(-3.6, -3.6), (6.4, -4.6), (9, -1.6), (9, 4), (6, 6), (-3.4, 6)], ((-9, .8), (-7.8, 1), (7.8, 1), (9, .8))), lion=([(-3.4, -2.4), (5, -4.6), (9, -1), (7.4, 5.6), (1, 7), (-3.2, 5.4)], ((-10.4, .24), (-4.6, 1), (5, 1), (9, .5))),
    moth=([(-2.8, -1), (3, -4.6), (10.6, 1), (3, 5), (-3, 4)], ((-10, .14), (-3, 1), (3, 1), (13, .12))), mount=([(-4.4, -3.6), (7.4, -4), (9.6, -1), (9, 5), (5, 7.4), (-4, 6.6)], ((-9.6, .74), (-7.8, 1), (7.8, 1), (9.6, .74))),
    sakura=([(-3.4, -1.6), (6, -6), (9.6, -3.6), (6, 4.6), (1, 6.6), (-3.2, 5)], ((-9.4, .4), (-6, 1), (6.6, 1), (10, .5))), phoenix=([(-3, -2), (4.6, -4), (8.6, 3), (9.6, 9.4), (1.6, 6.4), (-3, 5)], ((-9.6, .2), (-3.4, 1), (5, 1), (14, .16))),
    asura=([(-3.4, -3), (2, -5.4), (8, -1.4), (8, 4), (2.4, 8), (-3.2, 5.6)], ((-9.6, .3), (-4, 1), (4, 1), (9.6, .3))), abyss=([(-3, -2), (4, -3), (6, 0), (5, 4), (1, 6), (-3, 5)], ((-8, .5), (-5, 1), (5, 1), (8, .5))))
def pad(m, q, A, B, T, w=1, r=15, layers=1, num=None):
    """cut-gem shoulder: one hard block that rises outwards, a lamella under it, a blade swept back"""
    U = 'uarmL'; o = V3((18.4, .4, 92.6)); M = Euler((0, math.radians(r), 0)).to_matrix(); f = lambda x, y, z: o + M @ V3((x, y, z)); d = lambda x, y, z: M @ V3((x, y, z))
    def gem(mt, P, ys, bv):
        cx = sum(a for a, b in P) / len(P); cz = sum(b for a, b in P) / len(P); m.rings(U, mt, [[f((cx + (a - cx) * s) * 1, y * w, cz + (b - cz) * s) for a, b in P] for y, s in ys], bv=bv)
    gem(B, [(-2.6 * w, -2), (4.4 * w, -3), (4.4 * w, -5.4), (2.4 * w, -8.4), (-1.6 * w, -7)], ((-6.4, .55), (-5, 1), (5, 1), (6.6, .55)), .25)
    GP, GY = GEM[q['name']]; gem(A, [(a * w, b) for a, b in GP], GY, .4); ex = max(a for a, b in GP); zx = next(b for a, b in GP if a == ex); m._obb(U, f(1.4 * w, 0, 1.4), (4.6 * w, 7 * w, 4.4), M)
    m.plate(U, T, f(3.4 * w, .6, 5.6), Y, d(-1.4, 0, 1), [(-4.2 * w, -1.7), (4.4 * w, -1.7), (6.8 * w, 0), (3.4 * w, 1.6), (-3 * w, 1.6)], .5, .2, .6)
    lo = next(p for p in GP if p[1] == min(b for a, b in GP)); u = (ex - lo[0], zx - lo[1]); mx, mz = (ex + lo[0]) / 2 * w, (zx + lo[1]) / 2; L = math.hypot(u[0] * w, u[1]) / 2; m.plate(U, B, f(mx + .1, .2, mz), Y, d(u[0] * w, 0, u[1]), [(-4 * w, -L * .7), (4.4 * w, -L * .7), (5.2 * w, 0), (3 * w, L * .7), (-3 * w, L * .7), (-4.8 * w, 0)], .6, .24, .5, under=None)
    m.lamp(U, [f(mx + .2, -5.6 * w, mz + .4), f(1 * w, -7.4 * w, 1.6)], d(.3, -1, 0), .55, .45)
    if num and L > 1.7: m.number(U, f(mx + .1, 0, mz) + d(u[1], 0, -u[0] * w).normalized() * .72, Y, d(u[0] * w, 0, u[1]), min(2.7, L * 1.15), num, q.get('ink', 'cwhite'))
    return f, d
def neck(m, q):
    H = 'head'; m.cyl(H, 'frame', (0, .4, 95), (0, 0, 102.6), 2, 1.7, 14, bv=0); m.cyl(H, 'rubber', (0, .3, 97.4), (0, .2, 99.6), 2.4, seg=14, bv=.3)
    for x in (-1, 1):
        with m.side(x): m.ram(H, (2.6, -1.4, 96.4), (1.7, -2, 102), .5); m.ram(H, (2.4, 2.4, 96.4), (1.6, 2.4, 102.4), .5)
def helmet(m, A, w=1, jaw=1, top=1, bv=.28):
    """streamlined shell, chin to crown"""
    m.hull('head', A, [(101.2, [(0, -2.6 * jaw), (1.2 * w, -2.4 * jaw), (2 * w, -.8), (2 * w, 1.6), (1.1 * w, 2.7), (0, 2.8)]), (103, [(0, -4.1 * jaw), (1.6 * w, -3.6 * jaw), (2.9 * w, -1.3), (2.9 * w, 1.9), (1.8 * w, 3.5), (0, 3.7)]), (105.6, [(0, -4.4), (1.9 * w, -3.8), (3.2 * w, -1.3), (3.3 * w, 2), (2 * w, 4), (0, 4.2)]), (108.4, [(0, -4), (1.8 * w, -3.4), (3.1 * w, -1.1), (3.1 * w, 2), (1.9 * w, 3.9), (0, 4.1)]), (110.6 * top + 0 * w, [(0, -2.2), (1.2 * w, -1.8), (1.9 * w, -.4), (1.9 * w, 1.5), (1.1 * w, 2.6), (0, 2.7)])], bv, ((0, -.1, 105.6), (2.8 * w, 3.8, 4.4)))
def visor(m, z=105.5, h=1.2, d=.35, w=1, drop=0, mt='glow', rim=.5):
    """wrap-round light band in a black frame"""
    P = [(-3.5 * w, -1 + d, z + drop), (-2.2 * w, -4.1 - d, z + drop * .4), (0, -5 - d, z), (2.2 * w, -4.1 - d, z + drop * .4), (3.5 * w, -1 + d, z + drop)]; L = lambda A, B: [V3(A).lerp(V3(B), t / 2) for t in range(2)]; Q = [q for a, b in zip(P, P[1:]) for q in L(a, b)] + [V3(P[-1])]
    if rim: m.sweep('head', 'black', [q + Y * .3 for q in Q], Z, .9, h + rim * 2)
    m.sweep('head', mt, Q, Z, .7, h)
def wpn(m, x=-1): return ('handR' if x < 0 else 'handL'), m.W(19.1 * x, -.9, 43.4)
def shaft(m, D, g, a, b, r=.8, mt='gunm', T='steel'):
    """hydraulic pole: grip in rubber, collars, chrome in the middle"""
    m.cyl(D, mt, g + Y * a, g - Y * b, r, seg=12, bv=0, col=True); m.cyl(D, 'rubber', g + Y * 5, g - Y * 5, r * 1.2, seg=12, bv=.1); [m.cyl(D, T, g - Y * q, g - Y * (q + 1.6), r * 1.6, seg=12, bv=.12) for q in (-a, -a * .5, b * .4, b - 2)]; m.cyl(D, 'chrome', g - Y * b * .45, g - Y * b * .8, r * 1.1, seg=12, bv=0)

def marks(m):
    for p, c in (('shinR', (-7.6, 7, 20)), ('thighL', (7, 5.2, 48)), ('pelvis', (0, 7.4, 64.4)), ('torso', (-6.4, 9.6, 93)), ('uarmL', (19, 4.6, 78)), ('farmR', (-19.6, 5.4, 70))): m.mark('lock', p, m.W(*c))
    m.mark('arena', 'torso', (0, 12, 90.5), w=15, d=8); m.mark('hatch', 'head', (0, 3.6, 108.6)); m.mark('chest', 'torso', (0, -9, 85)); m.mark('eye', 'head', (0, -4.4, 105.8))

def build(name):
    q = STY[name]; q['name'] = name; A, B, T = q['a'], q['b'], q['t']; MATS['glow'] = MATS['plasma'] = (q['glow'], 0, .5, q['glow'])
    m = Hero(name, 17, 5); m.edge = q.get('edge', 'frame'); mk = m.part
    mk('pelvis', (0, 0, 60)); mk('torso', (0, .5, 68), 'pelvis'); mk('head', (0, -.6, 99), 'torso')
    for s, x in (('L', 1), ('R', -1)):
        mk('thigh' + s, (x * 6.5, 0, 58), 'pelvis'); mk('shin' + s, (x * 7.4, -.6, 36), 'thigh' + s); mk('foot' + s, (x * 7.6, 1.4, 7), 'shin' + s)
        mk('uarm' + s, (x * 17, .4, 91), 'torso'); mk('farm' + s, (x * 19.6, .8, 70), 'uarm' + s); mk('hand' + s, (x * 20, 0, 49), 'farm' + s)
    for x in (1, -1):
        with m.side(x): boot(m, q, A, B, T); shank(m, q, A, B, T); thigh(m, q, A, B, T); arm(m, q, A, B, T)
    hips(m, q, A, B, T); waist(m, q, A, B, T); chest(m, q, A, B, T)
    if q.get('neck', 1): neck(m, q)
    for s, x in (('L', 1), ('R', -1)): m.mark('fist' + s, 'hand' + s, (19.1 * x, -.9, 43.4))
    if 'body' in q: q['body'](m, A, B, T)       # what belongs to the body and takes on its proportions
    W = q.get('warp') or (lambda x, y, z: (x, y, z)); m.warp(W); m.W = lambda *p: V3(W(*p)); own = snapshot(m); globals()['x_' + name](m, A, B, T); marks(m); reshape(m, name, own); m.shift('head', (0, -.5, -2.4)); m.rescale('head', 1.1); [m.rescale('foot' + s, 1.42) for s in 'LR']; return m

from hero2 import setup; setup(globals())

if __name__ == '__main__':
    n = sys.argv[2]; m = build(n); ao = '--ao' in sys.argv
    print('TRIS', n, sum(len(f) - 2 for g in m.geo.values() for f in g[1]), 'corners', sum(len(g[0]) for g in m.geo.values()), flush=True); m.build(ao=ao, samples=14, dist=7)
    if ao or '--glb' in sys.argv: m.export(sys.argv[1])
    if len(sys.argv) > 3 and sys.argv[3].endswith('.blend'): bpy.ops.wm.save_as_mainfile(filepath=sys.argv[3])
