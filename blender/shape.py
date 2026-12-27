"""Twelve bodies from one skeleton: every part is scaled about its own joint and the joints below move with it,
so plates never tear and nothing shears. Rings, wings and trees keep their true circles: they only follow the size."""
from mathutils import Vector
# (width, depth, height) per part; L and R may differ
BODY = {
    'sun':     dict(thigh=(1, 1, 1.05), shin=(1, 1, 1.08), torso=(1.02, 1, 1)),
    'bone':    dict(pelvis=(1.12, 1.1, 1), torso=(1.18, 1.14, .98), head=(.9, .9, .9), thigh=(1.18, 1.16, .88), shin=(1.24, 1.2, .88), foot=(1.12, 1.08, 1.08), uarm=(1.18, 1.18, 1.1), farm=(1.34, 1.3, 1.16), hand=(1.12, 1.12, 1.12)),
    'king':    dict(torso=(1.03, 1, 1.08), pelvis=(.96, 1, 1), head=(.94, .94, 1.02), thigh=(.96, .96, 1.14), shin=(.95, .97, 1.18), uarm=(.96, .96, 1.06), farm=(.98, .98, 1.06)),
    'dragon':  dict(pelvis=(.9, .92, 1), torso=(.9, .92, 1.04), thigh=(.9, .98, 1.06), shin=(.84, .9, 1.02), foot=(.86, 1.02, .92), uarm=(.86, .88, 1.08), farm=(.9, .9, 1.1)),
    'flame':   dict(torso=(1.08, 1.12, .92), pelvis=(1.08, 1.06, .95), head=(.94, .94, .94), thigh=(1.14, 1.14, .84), shin=(1.12, 1.14, .84), foot=(1.12, 1, 1.04), uarmR=(1.34, 1.3, 1.08), farmR=(1.42, 1.38, 1.1), handR=(1.2, 1.2, 1.2), uarmL=(1.04, 1.04, .98), farmL=(1.08, 1.06, .98)),
    'lion':    dict(torso=(1.12, 1.2, .92), pelvis=(.94, 1, .95), head=(1.08, 1.08, 1.08), thigh=(1.16, 1.24, .96), shin=(.9, .98, .9), foot=(1.12, 1.06, 1), uarm=(1.12, 1.14, 1.06), farm=(1.28, 1.24, 1.12), hand=(1.18, 1.18, 1.18)),
    'moth':    dict(pelvis=(.86, .86, 1), torso=(.88, .86, 1.02), head=(.92, .92, .96), thigh=(.8, .82, 1.18), shin=(.74, .8, 1.2), foot=(.72, .92, .86), uarm=(.76, .78, 1.12), farm=(.76, .8, 1.16)),
    'mount':   dict(pelvis=(1.22, 1.16, .94), torso=(1.06, 1.12, .92), head=(.96, .96, .92), thigh=(1.3, 1.3, .7), shin=(1.42, 1.36, .7), foot=(1.34, 1.1, 1.14), uarm=(1.18, 1.18, 1.02), farm=(1.36, 1.34, 1.08), hand=(1.2, 1.2, 1.2)),
    'sakura':  dict(pelvis=(1.06, 1, 1), torso=(.95, .93, 1.02), thigh=(1, 1, 1.05), shin=(.92, .95, 1.06), uarm=(.92, .92, 1.03), farm=(.94, .94, 1.04)),
    'phoenix': dict(pelvis=(.94, 1, 1), torso=(.96, 1.1, .96), head=(.94, 1, .96), thigh=(1.12, 1.22, .92), shin=(.72, .8, 1.16), foot=(.88, 1, .9), uarm=(.84, .86, 1.02), farm=(.88, .9, 1.05)),
    'asura':   dict(torso=(1.06, 1, 1.12), pelvis=(.98, 1, 1.02), thigh=(1.02, 1.02, .98), shin=(1, 1, .98), uarm=(.9, .92, 1.1), farm=(.94, .94, 1.14)),
    'abyss':   dict(pelvis=(1.1, 1.14, .98), torso=(1.14, 1.26, .96), head=(1.12, 1.12, 1.1), thigh=(1.02, 1.04, .9), shin=(1.3, 1.24, .92), foot=(1.24, 1.02, 1.1), uarm=(1, 1.02, 1.14), farm=(1.24, 1.22, 1.2), hand=(1.12, 1.12, 1.12)),
}
# heavyweight: the plates grow round the bones (width, depth), the joints stay exactly where they were
BULK = {'thigh': (1.12, 1.12), 'shin': (1.1, 1.08), 'foot': (1.04, 1.0), 'uarm': (1.12, 1.1), 'farm': (1.14, 1.12), 'hand': (1.2, 1.14), 'torso': (1.1, 1.08), 'pelvis': (1.06, 1.06)}
SLIM = {'moth': .35, 'dragon': .8, 'sakura': .85, 'phoenix': .9}      # how much of that a light machine takes on
RIGID = ('hand',)      # what a hand holds keeps its own proportions
def snapshot(m): return {k: len(g[0]) for k, g in m.geo.items()}
def reshape(m, name, own):
    S = BODY[name]; k = lambda p: Vector(S.get(p) or S.get(p[:-1] if p[-1] in 'LR' else p) or (1, 1, 1))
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
