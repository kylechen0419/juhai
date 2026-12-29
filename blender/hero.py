"""Heavy boxing robots: wide shoulders, thick forearms, square hydraulic boots, exposed joints. One chassis, twelve liveries.
python hero.py <outdir> <sun|bone|dragon|...> [out.blend] [--ao]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit2 import *
from shape import snapshot, reshape
X, Y, Z = V3((1, 0, 0)), V3((0, 1, 0)), V3((0, 0, 1))
# preview colour, metal, rough, light | what the game paints it with: texture layer, tint, metal factor
LIV = {
    'paintI': ('bone', (0.66, 0.61, 0.52), 0), 'paintE': ('bone', (0.06, 0.31, 0.21), 0), 'paintJ': ('bone', (0.07, 0.26, 0.29), 0), 'paintU': ('bone', (0.35, 0.1, 0.06), 0), 'paintV': ('bone', (0.21, 0.1, 0.37), 0), 'paintM': ('bone', (0.1, 0.11, 0.24), 0), 'paintC': ('bone', (0.52, 0.63, 0.71), 0), 'paintF': ('bone', (0.61, 0.11, 0.06), 0), 'paintP': ('bone', (0.68, 0.31, 0.37), 0), 'paintH': ('bone', (0.75, 0.5, 0.07), 0), 'paintZ': ('bone', (0.59, 0.61, 0.64), 1), 'paintD': ('bone', (0.52, 0.36, 0.18), 1), 'paintL': ('bone', (0.16, 0.17, 0.19), 0), 'paintO': ('metal', (.07, .07, .08), 1), 'paintX': ('metal', (.34, .02, .02), 1), 'paintT': ('metal', (.7, .46, .18), 1), 'paintQ': ('bone', (0.07, 0.17, 0.35), 0),
    'paintS': ('metal', (.5, .53, .58), 1), 'paintW': ('bone', (.75, .76, .78), 0), 'paintN': ('patina', (.03, .05, .12), 0), 'paintY': ('bone', (.8, .5, .1), .5), 'paintR': ('bone', (.6, .05, .02), 0), 'blade': ('metal', (.62, .64, .66), 1), 'paintG': ('patina', (.05, .055, .065), 0), 'paintA': ('bone', (.8, .16, .02), 0), 'paintB': ('bone', (.62, .59, .53), 0), 'paintK': ('bone', (.03, .03, .03), 0), 'cast': ('metal', (.52, .53, .55), 1), 'hosered': ('sand', (.3, .02, .015), 0),   # race paint and bare metals. keep in step with PAINT in js/core.js
    'steel': ('metal', (.86, .88, .92), 1), 'gunm': ('metal', (.30, .32, .36), 1), 'chrome': ('metal', (1.25, 1.27, 1.32), 1.1), 'frame': ('metal', (.15, .155, .17), 1), 'mirror': ('metal', (.05, .05, .06), 1.1), 'gold': ('metal', (1.25, .78, .3), 1.2), 'dgold': ('metal', (.80, .50, .19), 1.1),
    'tread': ('bronze', (.9, .92, .98), 1), 'bronze': ('bronze', (1.15, 1.15, 1.15), 1), 'brass': ('metal', (.86, .52, .24), 1),
    'cwhite': ('bone', (1.0, 1.0, 1.02), 0), 'pearl': ('bone', (.98, .94, .95), 0), 'bwhite': ('bone', (.80, .78, .74), 0), 'ice': ('bone', (.86, .97, 1.08), 0),
    'carbon': ('patina', (.075, .08, .092), 1), 'black': ('patina', (.035, .036, .04), 1), 'orange': ('patina', (1.25, .30, .03), .6), 'pink': ('bone', (1.06, .42, .56), 0), 'lgrey': ('bone', (.46, .5, .56), 0), 'dteal': ('patina', (.03, .11, .15), .8), 'yellow': ('patina', (1.2, .72, .04), .6), 'emer': ('metal', (.03, .92, .50), .8), 'crim': ('patina', (.78, .035, .04), .6), 'dred': ('patina', (.30, .025, .025), .7),
    'night': ('patina', (.05, .10, .30), 1.4), 'sea': ('patina', (.03, .22, .42), 1), 'tgrey': ('patina', (.36, .41, .45), 1), 'violet': ('metal', (.36, .10, .78), .75), 'olive': ('patina', (.42, .44, .38), .6), 'igrey': ('patina', (.17, .18, .20), 1), 'fred': ('patina', (.95, .07, .03), .7), 'rubber': ('sand', (.05, .05, .055), 0), 'hose': ('sand', (.05, .085, .09), 0), 'hosefit': ('metal', (.86, .88, .92), 1)}
SKIN.update({k: v for k, v in LIV.items() if v[0] != 'sand'}); MATS.update({k: (tuple(min(1, x * .7) for x in v[1]), .9 if v[0] == 'metal' else .2, .4, None) for k, v in LIV.items()}); MATS.update({'cape': ((.3, .02, .02), 0, .8, None), 'glow': ((1, .6, .2), 0, .5, (1, .42, .08)), 'ember': ((1, .3, .05), 0, .5, (1, .22, .03)), 'fire': ((1, .45, .1), 0, .5, (1, .3, .05)), 'plasma': ((.35, .8, 1), 0, .5, (.3, .75, 1)), 'hose': ((.03, .05, .055), 0, .7, None), 'rubber': ((.03, .03, .033), 0, .8, None), 'lamp': ((1, .7, .35), 0, .5, (1, .55, .2))})
STY = {}      # filled in by suits.py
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
def wpn(m, x=-1): return ('handR' if x < 0 else 'handL'), m.W(19.1 * x, -.9, 43.4)
def shaft(m, D, g, a, b, r=.8, mt='gunm', T='steel'):
    """hydraulic pole: grip in rubber, collars, chrome in the middle"""
    m.cyl(D, mt, g + Y * a, g - Y * b, r, seg=12, bv=0, col=True); m.cyl(D, 'rubber', g + Y * 5, g - Y * 5, r * 1.2, seg=12, bv=.1); [m.cyl(D, T, g - Y * q, g - Y * (q + 1.6), r * 1.6, seg=12, bv=.12) for q in (-a, -a * .5, b * .4, b - 2)]; m.cyl(D, 'chrome', g - Y * b * .45, g - Y * b * .8, r * 1.1, seg=12, bv=0)

def marks(m):
    for p, c in (('shinR', (-7.6, 7, 20)), ('thighL', (7, 5.2, 48)), ('pelvis', (0, 7.4, 64.4)), ('torso', (-6.4, 9.6, 93)), ('uarmL', (19, 4.6, 78)), ('farmR', (-19.6, 5.4, 70))): m.mark('lock', p, m.W(*c))
    m.mark('arena', 'torso', (0, 12, 90.5), w=15, d=8); m.mark('hatch', 'head', (0, 3.6, 108.6)); m.mark('chest', 'torso', (0, -9, 85)); m.mark('eye', 'head', (0, -4.4, 105.8))

def build(name):
    q = STY[name]; q['name'] = name; q.setdefault('l', q['a']); A, B, T = q['a'], q['b'], q['t']; MATS['glow'] = MATS['plasma'] = (q['glow'], 0, .5, q['glow'])
    m = Hero(name, 17, 5); m.edge = 'frame'; mk = m.part
    mk('pelvis', (0, 0, 60)); mk('torso', (0, .5, 68), 'pelvis'); mk('head', (0, .4, 97), 'torso')
    for s, x in (('L', 1), ('R', -1)):
        mk('thigh' + s, (x * 6.5, 0, 58), 'pelvis'); mk('shin' + s, (x * 7.7, -.2, 36), 'thigh' + s); mk('foot' + s, (x * 7.8, 1.2, 8), 'shin' + s)
        mk('uarm' + s, (x * 17, .4, 91), 'torso'); mk('farm' + s, (x * 19.6, .8, 70), 'uarm' + s); mk('hand' + s, (x * 20, 0, 49), 'farm' + s)
    m.worn = 0; king_body(m) if name == 'king' else suit(m, q)
    m.rescale('head', 1.46 if name == 'king' else q.get('face', 1.14)); m.shift('head', (0, -1.6, 4.2 if name == 'king' else 0)) if name == 'king' else 0
    for s, x in (('L', 1), ('R', -1)): m.mark('fist' + s, 'hand' + s, (19.1 * x, -.9, 43.4))
    m.W = lambda *p: V3(p); own = snapshot(m); m.alias = {'steel': 'paintS', 'gold': 'paintY', 'dgold': 'paintY', 'crim': 'paintR', 'dred': 'paintR', 'violet': 'paintV', 'orange': 'paintA', 'olive': 'paintL'}; globals()['x_' + name](m, A, B, T); m.alias = {}; marks(m); reshape(m, name, own); return m

from hero2 import setup; setup(globals())
import iron, forge, gala, clan, king; STY = {}
def pair(m, fn):
    for x in (1, -1):
        with m.side(x): fn()
for q in (iron, forge, gala, clan, king): q.setup(globals())
WEAR = .26

if __name__ == '__main__':
    n = sys.argv[2]; m = build(n); ao = '--ao' in sys.argv
    print('TRIS', n, sum(len(f) - 2 for g in m.geo.values() for f in g[1]), 'corners', sum(len(g[0]) for g in m.geo.values()), flush=True); (lambda c: [c.__setitem__(k[0], c.get(k[0], 0) + sum(len(f) - 2 for f in g[1])) for k, g in m.geo.items()] and print(sorted(c.items(), key=lambda q: -q[1])))({}) if '--parts' in sys.argv else 0; m.build(ao=ao, samples=14, dist=7)
    if ao or '--glb' in sys.argv: m.export(sys.argv[1])
    if len(sys.argv) > 3 and sys.argv[3].endswith('.blend'): bpy.ops.wm.save_as_mainfile(filepath=sys.argv[3])
