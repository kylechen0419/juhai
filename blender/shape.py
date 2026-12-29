"""Twelve bodies from one skeleton: every part is scaled about its own joint and the joints below move with it,
so plates never tear and nothing shears. Rings, wings and trees keep their true circles: they only follow the size."""
from mathutils import Vector
# (width, depth, height) per part; L and R may differ
BODY = {
    'sun':     dict(pelvis=(1.2, 1, 1), thigh=(1, 1, 1.1), shin=(1, 1, 1.12), foot=(1.04, 1.04, 1.04), head=(1, 1, 1)),
    'bone':    dict(pelvis=(1.08, 1.08, 1), torso=(1.1, 1.08, 1), thigh=(1.12, 1.1, 1), shin=(1.12, 1.08, 1.02), foot=(1.2, 1.08, 1.04), uarm=(1.1, 1.1, 1.02), farm=(1.16, 1.14, 1.04), hand=(1.08, 1.08, 1.08)),
    'king':    dict(torso=(1.03, 1, 1.05), thigh=(1, 1, 1.14), shin=(1, 1, 1.18), foot=(1.12, 1.12, 1), uarm=(.98, .98, 1.04), farm=(1, 1, 1.04)),
    'dragon':  dict(pelvis=(.94, .94, 1), torso=(.95, .95, 1.02), thigh=(.96, 1, 1.1), shin=(.92, .94, 1.14), foot=(1.06, 1.1, .96), uarm=(.92, .92, 1.03), farm=(.94, .94, 1.04)),
    'flame':   dict(torso=(1.1, 1.08, .98), pelvis=(1.08, 1.06, 1), thigh=(1.06, 1.08, .96), shin=(1.06, 1.04, .96), foot=(1.16, 1.06, 1.04), uarmR=(1.2, 1.18, 1.04), farmR=(1.22, 1.2, 1.05), handR=(1.12, 1.12, 1.12), uarmL=(1.06, 1.06, 1), farmL=(1.08, 1.06, 1)),
    'lion':    dict(torso=(1.07, 1.08, .99), pelvis=(1, 1, 1), thigh=(1.1, 1.12, 1.03), shin=(1, 1, 1.06), foot=(1.2, 1.1, 1), uarm=(1.06, 1.06, 1.02), farm=(1.12, 1.1, 1.04), hand=(1.1, 1.1, 1.1)),
    'moth':    dict(pelvis=(.88, .9, 1), torso=(.9, .9, 1.02), thigh=(.86, .9, 1.16), shin=(.84, .88, 1.2), foot=(.98, 1.06, .94), uarm=(.84, .86, 1.05), farm=(.86, .88, 1.08)),
    'mount':   dict(pelvis=(1.16, 1.12, .98), torso=(1.12, 1.12, .97), thigh=(1.2, 1.18, .9), shin=(1.22, 1.16, .92), foot=(1.34, 1.12, 1.1), uarm=(1.12, 1.12, 1), farm=(1.2, 1.18, 1.02), hand=(1.14, 1.14, 1.14)),
    'sakura':  dict(pelvis=(1, 1, 1), torso=(.94, .94, 1.01), thigh=(.96, .98, 1.12), shin=(.94, .96, 1.16), foot=(1.04, 1.1, .97), uarm=(.92, .92, 1.02), farm=(.94, .94, 1.03)),
    'phoenix': dict(pelvis=(.96, 1, 1), torso=(.98, 1.02, 1), thigh=(1, 1.04, 1.08), shin=(.94, .96, 1.16), foot=(1.08, 1.1, .98), uarm=(.94, .94, 1.02), farm=(.96, .96, 1.04)),
    'asura':   dict(torso=(1.04, 1, 1.04), thigh=(1.04, 1.04, 1.05), shin=(1.04, 1.02, 1.08), foot=(1.16, 1.1, 1), uarm=(1, 1, 1.04), farm=(1.02, 1.02, 1.05)),
    'abyss':   dict(pelvis=(1.06, 1.08, 1), torso=(1.08, 1.1, 1), thigh=(1.06, 1.06, 1), shin=(1.12, 1.08, 1.02), foot=(1.22, 1.08, 1.04), uarm=(1.04, 1.04, 1.03), farm=(1.12, 1.1, 1.05), hand=(1.08, 1.08, 1.08)),
}
# heavyweight: the plates grow round the bones (width, depth), the joints stay exactly where they were
BULK = {'uarm': (1.05, 1.05), 'farm': (1.05, 1.04), 'hand': (1.12, 1.08), 'torso': (1.04, 1.04), 'pelvis': (1.04, 1.04), 'thigh': (1.05, 1.05)}
SLIM = {'sun': 0, 'moth': .35, 'dragon': .8, 'sakura': .85, 'phoenix': .9}      # how much of that a light machine takes on
# how big the whole machine stands (1 = the champion). king and asura carry a wheel whose centre the game knows, so theirs is in BODY
SIZE = dict(mount=1.1, bone=1.06, flame=1.03, abyss=1.05, lion=.98, dragon=.96, phoenix=.97, moth=.94, sakura=.95)
RIGID = ('hand',)      # what a hand holds keeps its own proportions
def snapshot(m): return {k: len(g[0]) for k, g in m.geo.items()}
def reshape(m, name, own):
    S = BODY[name]; k = lambda p: Vector(S.get(p) or S.get(p[:-1] if p[-1] in 'LR' else p) or (1, 1, 1)) * SIZE.get(name, 1)
    old = {p: v[0].copy() for p, v in m.parts.items()}; new = {}
    for p, (pv, par) in m.parts.items():      # parents are always listed first
        if par is None: new[p] = pv.copy(); continue
        d = pv - old[par]; s = k(par); new[p] = new[par] + Vector((d.x * s.x, d.y * s.y, d.z * s.z))
    lift = max(old[f][2] * k(f).z - new[f].z for f in ('footL', 'footR'))      # soles back on the ground
    for p in new: new[p].z += lift
    f = SLIM.get(name, 1); bulk = lambda p: [1 + (a - 1) * f for a in BULK.get(p[:-1] if p[-1] in 'LR' else p, (1, 1))]
    for (p, mt), g in m.geo.items():
        s = k(p); bx, by = bulk(p); n = own.get((p, mt), 0); o, q = old[p], new[p]; u = (s.x * s.y * s.z) ** (1 / 3); up = Vector((0, 0, (s.z - u) * 28 if p == 'torso' else 0)); one = p[:-1] in RIGID
        g[0][:] = [q + (Vector(((v.x - o.x) * s.x * bx, (v.y - o.y) * s.y * by, (v.z - o.z) * s.z)) if i < n and not one else Vector(((v.x - o.x) * u * bx, (v.y - o.y) * u * by, (v.z - o.z) * u)) if i < n else (v - o) * (1 if one else u) + up) for i, v in enumerate(g[0])]
    for c in m.col + m.pts:
        s = k(c['p']); bx, by = bulk(c['p']) if 'h' in c else (1, 1); s = (s.x * bx, s.z, s.y * by); c['c'] = [round(a * b, 3) for a, b in zip(c['c'], s)]
        if 'h' in c: c['h'] = [round(a * b, 3) for a, b in zip(c['h'], s)]
    for p, (pv, par) in list(m.parts.items()): m.parts[p] = (new[p], par)
