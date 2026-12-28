"""Check every packed machine: python audit.py [old parts json]   bones, pivots, colliders, marks, NaN, vertex budget, living extras, portrait."""
import json, base64, sys, os, math
import numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); OLD = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else None
BONES = 'pelvis torso head thighL thighR shinL shinR footL footR uarmL uarmR farmL farmR handL handR'.split(); N = 'sun bone dragon king flame lion moth mount abyss sakura phoenix asura'.split()
h = np.hypot
def rules(n, p, m, x, y, z):       # the same areas as EXTRA in js/core.js
    a = abs(x); T, P = p == 'torso', p == 'pelvis'; F = np.zeros(len(x), bool)
    if n == 'sun': return {'背環': (h(x, y - 101.5) > 21) & (z < -9) if T else F}
    if n == 'king': return {'奇點環': (h(x, y - 109.7) > 24.5) & (z < -9) if T else F}
    if n == 'moth': return {k: (z < -8.5) & (a > 7) & (x * s > 0) if T else F for k, s in (('左翼', 1), ('右翼', -1))}
    if n == 'phoenix': return {**{k: (z < -9) & (a > 11.5) & (x * s > 0) if T else F for k, s in (('左翼', 1), ('右翼', -1))}, '尾翼': z < -10 if P else F}
    if n == 'asura': r = h(x, y - 98); o = (z <= -4.5) & (r >= 14) & (y >= 84) & ~((r < 21.8) & (m in ('glow', 'night', 'gold'))) if T else F; return {'左副臂': o & (x > 0), '右副臂': o & (x < 0)}
    if n == 'dragon': u = a - (104 - y) * .32; o = (z < -10.5) & (u > 14) if T else F; return {**{f'浮刃{i + 1}': o & (((u > 21.5) & (y < 112)) == (i > 1)) & (x * (1 - 2 * (i % 2)) > 0) for i in range(4)}, '尾': z < -9 if P else F}
    if n == 'lion': return {'尾': z < -11 if P else F}
    if n == 'abyss': return {'軟管': (z < -9) & (y < 90) if T and m in ('hose', 'hosefit', 'plasma') else F}
    return {}
bad = 0
for n in N:
    f = f'{A}/{n}.json'; D = json.load(open(f)); b = lambda k, t: np.frombuffer(base64.b64decode(D[k]), t); pos = b('pos', np.int16).reshape(-1, 3) * D['s']; idx = b('idx', np.uint16); nor = b('nor', np.int8).reshape(-1, 3); E = []
    if sorted(p[0] for p in D['parts']) != sorted(BONES): E.append('bones')
    if OLD:
        o = {p[0]: p for p in OLD[n]}; d = max(max(abs(x - y) for x, y in zip(p[2], o[p[0]][2])) for p in D['parts']); d < .01 or E.append(f'pivot {d:.3f}'); all(p[1] == o[p[0]][1] for p in D['parts']) or E.append('parents')
    fin = lambda v: all(math.isfinite(q) for q in v)
    if not D['col'] or not all(c['p'] in BONES and fin(c['c']) and fin(c['h']) and min(c['h']) > 0 for c in D['col']): E.append('col')
    miss = {'lock', 'arena', 'hatch', 'chest', 'eye'} - {p['k'] for p in D['pts']}; miss and E.append(f'pts {miss}'); fin([q for p in D['pts'] for q in p['c']]) or E.append('pts nan')
    nv = sum(s[2] for s in D['sets']); ni = sum(s[3] for s in D['sets']); nv < 65536 or E.append('verts'); (nv == len(pos) and ni == len(idx) and np.isfinite(pos).all() and (np.abs(nor).sum(1) > 0).all()) or E.append('buffers'); fin([D['s'], D['u']]) or E.append('scale')
    v = r = 0; X = {}
    for p, m, a, c in D['sets']:
        q = pos[v:v + a]; c == 0 or idx[r:r + c].max() < a or E.append('index')
        for k, o in rules(n, p, m, *q.T).items(): X[k] = X.get(k, 0) + int(o.sum())
        v += a; r += c
    all(X.values()) or E.append('extra')
    w = f'{A}/face_{n}.webp'; has = os.path.exists(w); on = np.zeros(1); has or E.append('no face')
    if has: im = Image.open(w); q = np.asarray(im.convert('RGBA')).astype(float); on = q[..., 3] > 128; lit = q[on][:, :3].max(1).mean() if on.any() else 0; im.size == (640, 720) and im.mode == 'RGBA' and .15 < on.mean() < .95 and lit > 25 and q[on][:, :3].std() > 20 or E.append('face')
    bad += len(E); print(f'{n:8} tris {ni // 3:6} verts {nv:6} json {os.path.getsize(f) / 1e6:.2f}MB face {on.mean():.0%} {os.path.getsize(w) // 1024 if has else 0}KB extra {X or "-"} {"OK" if not E else "BAD " + ", ".join(E)}')
sys.exit(bool(bad))
