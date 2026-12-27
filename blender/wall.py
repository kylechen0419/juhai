"""The ring they fight in: old dressed stone bound with bronze. python wall.py <outdir>
w0 w1 whole, w2 after a body has been driven into it, w3 what is left when it gives way, post the pillar between every third length.
One length is 39.6 across (x), the fight is on the -y side."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero import *
W, T = 39.6, 7.5
def course(m, p, R, z, h, n, hurt=None, keep=1.0):
    """one row of blocks, none the same width, depth or level; hurt: (x, reach) where they have been driven in"""
    cut = sorted([0, 1] + [min(.95, max(.05, (i + R.uniform(-.24, .24)) / n)) for i in range(1, n)])
    for a, b in zip(cut, cut[1:]):
        if R.random() > keep: continue
        x, w = ((a + b) / 2 - .5) * W, (b - a) * W; d = R.uniform(-.45, .45); k = 0; r = [R.gauss(0, .5), R.gauss(0, .5), R.gauss(0, .7)]
        if hurt: k = max(0, 1 - abs(x - hurt[0]) / hurt[1]); r = [r[0] + k * R.uniform(-9, 15), r[1] + k * R.uniform(-9, 9), r[2] + k * R.uniform(-12, 12)]
        m.box(p, R.choice(['stone', 'stone', 'stone', 'concrete']), (x, d + k * 2.6, z + h / 2 + R.uniform(-.12, .12)), (w - R.uniform(.16, .5), T + R.uniform(-.5, .5), h - R.uniform(.1, .32)), r, bv=R.uniform(.22, .5))
def band(m, p, R, z, a, b, sag=0, mt='bronze'):
    """a bronze strap let into the face, held by bosses"""
    n = max(2, int((b - a) / 6)); y = -T / 2 - .55
    P = [(a + (b - a) * i / n, y - (sag * math.sin(i / n * 3.14) if sag else 0), z - (abs(sag) * .7 * math.sin(i / n * 3.14))) for i in range(n + 1)]
    for q, w in zip(P, P[1:]):
        c = [(i + j) / 2 for i, j in zip(q, w)]; L = math.dist(q, w); m.box(p, mt, c, (L + .15, .55, 2.5), (0, -math.degrees(math.atan2(w[2] - q[2], w[0] - q[0])), math.degrees(math.atan2(w[1] - q[1], w[0] - q[0]))), bv=.12)
    for q in P[::1]: m.ball(p, 'gold', (q[0], q[1] - .32, q[2]), .52, 1, (1, .6, 1))
def seam(m, p, R, z, a, b):
    """the line of writing under the strap: still lit here and there"""
    x = a; y = -T / 2 - .42
    while x < b:
        w = R.choice([.5, .9, 1.4]); k = 'glow' if R.random() < .45 else 'ink'; m.box(p, k, (x, y, z + R.uniform(-.2, .2)), (w, .3, R.choice([.35, 1.5, 1.9])), bv=0)
        if R.random() < .5: m.box(p, k, (x, y, z + R.choice([-.8, .8])), (R.uniform(.9, 1.6), .3, .3), bv=0)
        x += w + R.uniform(.9, 1.7)
def caps(m, p, R, z, gaps=()):
    x = -W / 2
    while x < W / 2 - 1:
        w = min(R.uniform(5, 8.4), W / 2 - x)
        if not any(abs(x + w / 2 - g) < 5 for g in gaps) and w > 1.6: m.box(p, 'stone', (x + w / 2, R.uniform(-.3, .3), z + 1.2), (w - .3, T + 2.6, 2.4), (R.gauss(0, .8), R.gauss(0, .8), R.gauss(0, 1)), bv=.4)
        x += w
def heap(m, p, R, n, sx, y, top):
    for _ in range(n): s = R.uniform(1.2, 5.4); m.box(p, R.choice(['stone', 'stone', 'concrete']), (R.gauss(0, sx), y + R.gauss(0, 3), R.uniform(0, top)), (s * R.uniform(.8, 1.5), s, s * R.uniform(.5, .9)), [R.uniform(-40, 40) for _ in range(3)], bv=.25)
def wall():
    m = Hero('wall', 23, 10); R = m.r
    for p, H in (('w0', (8, 7.4, 7, 6.6)), ('w1', (8.4, 7, 7.6, 6))):
        m.part(p); m.box(p, 'concrete', (0, 0, .7), (W + .4, T + 5, 3.4), bv=.4); z = 2.2
        for i, h in enumerate(H): course(m, p, R, z, h, 5 - (i == 0)); z += h
        band(m, p, R, 2.2 + H[0] + H[1] + 1.4, -W / 2, W / 2); seam(m, p, R, 2.2 + H[0] + 2.6, -W / 2 + 1.5, W / 2 - 1); caps(m, p, R, z, (R.uniform(-14, 14),) if p == 'w1' else ()); heap(m, p, R, 5, 13, -6.4, .6)
        for x in (-W * .3, W * .24): m.pipe(p, 'verd', [(x, -T / 2 - .3, z), (x + R.uniform(-1, 1), -T / 2 - .5, z - 6), (x + R.uniform(-2, 2), -T / 2 - .45, z - 12)], .22, 4)
    p = 'w2'; m.part(p); m.box(p, 'concrete', (0, 0, .7), (W + .4, T + 5, 3.4), bv=.4); z = 2.2
    for i, h in enumerate((8, 7.4, 7, 6.6)): course(m, p, R, z, h, 6, (0, 15), 1 if i < 2 else .9); z += h
    band(m, p, R, 19, -W / 2, W / 2, -3.4); seam(m, p, R, 12.4, -W / 2 + 1.5, W / 2 - 1); caps(m, p, R, z, (-6, 0, 6)); heap(m, p, R, 16, 8, -8, 2)
    p = 'w3'; m.part(p); m.box(p, 'concrete', (0, 0, .7), (W + .4, T + 5, 3.4), bv=.4); course(m, p, R, 2.2, 7.6, 6, (0, 22)); course(m, p, R, 9.8, 7, 7, (0, 24), .5); heap(m, p, R, 40, 10, -4, 6)
    for a, b, s in ((-W / 2, -7, 3), (8, W / 2, -4)): band(m, p, R, 14, a, b, s, 'rust')
    p = 'post'; m.part(p)      # a square pillar with a bronze collar and an eye that watches the fight
    m.box(p, 'concrete', (0, 0, 2.4), (15, 16, 4.8), bv=.5); m.box(p, 'stone', (0, 0, 6.2), (12.4, 13.2, 3.4), bv=.4); z = 7.8
    for i, h in enumerate((11, 9.6, 10.4, 9)): f = 1 - i * .035; m.box(p, 'stone', (R.uniform(-.2, .2), R.uniform(-.2, .2), z + h / 2), (10.4 * f, 11 * f, h - .25), (0, 0, R.gauss(0, 1.1)), bv=.5); z += h
    for q in (16.5, 38): m.box(p, 'bronze', (0, 0, q), (11.4, 12, 1.9), bv=.25); [m.ball(p, 'gold', (x, -6.1, q), .6, 1, (1, .6, 1)) for x in (-3.6, 0, 3.6)]
    m.box(p, 'ink', (0, -5.5, 28), (4.6, .8, 13), bv=.1); m.runes(p, (0, -5.95, 23), (0, -5.95, 33.4), Y * -1, 7, 1.5)
    m.box(p, 'stone', (0, 0, z + 1.5), (13.6, 14.2, 3), bv=.4); m.loft(p, 'verd', [(z + 3, 0, 0, 7.2, 7.6, 5), (z + 4.2, 0, 0, 6.8, 7.2, 5), (z + 8.6, 0, 0, 2.4, 2.6, 4)], 20); m.ball(p, 'gold', (0, 0, z + 10), 1.7, 2)
    for s in (-1, 1): m.blade(p, [(s * 6.4, 0, z + 3.4), (s * 8.6, 0, z + 4.4), (s * 9.8, 0, z + 8)], Y, [1.6, 1.1, .1], 'gold', None, .5)
    m.cyl(p, 'bronze', (0, -5.2, 45), (0, -8.6, 45), .5, .5, 6); m.box(p, 'lamp', (0, -9, 41.4), (2.6, 2.6, 4), bv=.1); m.box(p, 'bronze', (0, -9, 44), (3.6, 3.6, .7), bv=.12); m.box(p, 'bronze', (0, -9, 39), (3.4, 3.4, .6), bv=.12)
    return m
if __name__ == '__main__': m = wall(); m.build(samples=20, dist=6); m.export(sys.argv[1])
